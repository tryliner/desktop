//! match the timing in main under features/lyrics/canvas
//! highlights follow playback. glides and fades use a separate clock so they
//! can finish while paused
use super::{Demand, Line, Song, Token};

#[derive(Debug, Clone, Copy, Default)]
pub struct Bounds {
  pub top: f32,
  pub height: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct Highlight {
  pub solid: f32,
  pub clear: f32,
  pub opacity: f32,
  pub glow_rem: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct Instrumental {
  pub opacity: f32,
  pub height: f32,
  pub shift: f32,
  pub phase_ms: f32,
}

fn curve(x: f64, x1: f64, y1: f64, x2: f64, y2: f64) -> f32 {
  if x <= 0.0 {
    return 0.0;
  }
  if x >= 1.0 {
    return 1.0;
  }
  let sample = |t: f64, a: f64, b: f64| {
    ((1.0 + 3.0 * (a - b)) * t + 3.0 * (b - 2.0 * a)) * t * t + 3.0 * a * t
  };
  let (mut lo, mut hi, mut t) = (0.0, 1.0, x);
  for _ in 0..18 {
    let error = sample(t, x1, x2) - x;
    if error.abs() < 1e-6 {
      break;
    }
    if error > 0.0 {
      hi = t
    } else {
      lo = t
    }
    let slope = 3.0 * ((1.0 + 3.0 * (x1 - x2)) * t * t + 2.0 * (x2 - 2.0 * x1) * t + x1);
    let candidate = t - error / slope;
    t = if candidate > lo && candidate < hi {
      candidate
    } else {
      (lo + hi) * 0.5
    };
  }
  sample(t, y1, y2) as f32
}

fn ease(t: f64) -> f32 {
  curve(t, 0.25, 0.1, 0.25, 1.0)
}

#[derive(Default)]
struct Fog {
  from: f32,
  to: f32,
  start: f64,
}

impl Fog {
  const DURATION_MS: f64 = 450.0;

  fn value(&self, now: f64) -> f32 {
    let progress = (now - self.start) / Self::DURATION_MS;
    self.from + (self.to - self.from) * curve(progress, 0.22, 1.0, 0.36, 1.0)
  }

  fn retarget(&mut self, to: f32, now: f64) {
    if self.to != to {
      self.from = self.value(now);
      self.start = now;
      self.to = to;
    }
  }

  fn moving(&self, now: f64) -> bool {
    self.to != self.from && now - self.start < Self::DURATION_MS
  }
}

struct Glide {
  delta: f32,
  anchor: usize,
  start: f64,
}
impl Glide {
  fn offset(&self, i: usize, now: f64) -> f32 {
    let d = i.abs_diff(self.anchor) as f64;
    let above = if self.delta >= 0.0 {
      i < self.anchor
    } else {
      i > self.anchor
    };
    let duration = 750.0
      + if above {
        d.min(6.0) * 20.0
      } else {
        (d + 2.0).ln() * 80.0 + (d + 1.0) * 20.0
      };
    self.delta * (1.0 - curve((now - self.start) / duration, 0.86, 0.0, 0.2, 1.0))
  }
}

#[derive(Default)]
struct Clock {
  exit: f64,
  seen: Option<f64>,
  // a running maximum keeps overlapping voices in range during binary search
  through: f64,
}

#[derive(Default)]
pub struct Motion {
  time: f64,
  now: f64,
  clocks: Vec<Clock>,
  timed: bool,
  live: bool,
  fading: bool,
  top: Fog,
  bottom: Fog,
  position: f32,
  max: f32,
  wheel_target: Option<f32>,
  glides: Vec<Glide>,
  active: Vec<usize>,
  committed: Vec<usize>,
  pinned: Option<usize>,
  force: bool,
  top_pin: bool,
  no_fog: bool,
  footer: f32,
  reduced_motion: bool,
}

impl Motion {
  pub fn reset(&mut self) {
    *self = Self {
      top_pin: self.top_pin,
      no_fog: self.no_fog,
      footer: self.footer,
      reduced_motion: self.reduced_motion,
      ..Self::default()
    };
  }
  pub fn set_top_pin(&mut self, pinned: bool) {
    if pinned != self.top_pin {
      self.top_pin = pinned;
      self.force = true;
    }
  }
  pub fn set_fog(&mut self, enabled: bool) {
    self.no_fog = !enabled;
  }
  pub fn set_footer(&mut self, extra_room: f32) {
    self.footer = if extra_room.is_finite() {
      extra_room.max(0.0)
    } else {
      0.0
    };
  }
  pub fn set_reduced_motion(&mut self, reduced: bool) {
    self.reduced_motion = reduced;
    if reduced {
      self.glides.clear();
    }
  }
  pub fn edges(&self) -> (bool, bool) {
    (self.position <= 4.0, self.max - self.position <= 4.0)
  }
  pub fn follow(&mut self) {
    self.wheel_target = None;
    self.force = true
  }
  pub fn wheel(&mut self, delta: f32) {
    self.wheel_target =
      Some((self.wheel_target.unwrap_or(self.position) + delta).clamp(0.0, self.max));
  }
  pub fn moving(&self) -> bool {
    !self.glides.is_empty()
      || self.wheel_target.is_some_and(|y| y != self.position)
      || (!self.no_fog
        && !self.reduced_motion
        && (self.top.moving(self.now) || self.bottom.moving(self.now)))
  }
  pub fn demand(&self, playing: bool) -> Demand {
    if self.moving() || self.fading || (playing && self.live) {
      Demand::Animate
    } else if playing && self.timed && !self.clocks.is_empty() {
      Demand::Poll
    } else {
      Demand::Idle
    }
  }
  pub fn fog(&self, height: f32, now: f64) -> (f32, f32) {
    if self.no_fog {
      return (0., 0.);
    }
    if self.reduced_motion {
      return (self.top.to * height, self.bottom.to * height);
    }
    (
      self.top.value(now) * height,
      self.bottom.value(now) * height,
    )
  }
  pub fn offset(&self, i: usize, now: f64) -> f32 {
    self
      .glides
      .iter()
      .fold(-self.position, |sum, g| sum + g.offset(i, now))
  }
  pub fn visible(&self, bounds: &[Bounds], height: f32, _now: f64) -> std::ops::Range<usize> {
    let (mut lo, mut hi) = (self.position - 32.0, self.position + height + 32.0);
    for g in &self.glides {
      lo -= g.delta.max(0.0);
      hi -= g.delta.min(0.0);
    }
    bounds.partition_point(|b| b.top + b.height < lo)..bounds.partition_point(|b| b.top <= hi)
  }

  pub fn update(
    &mut self,
    song: &Song,
    bounds: &[Bounds],
    time_ms: f64,
    now_ms: f64,
    viewport: f32,
    snap: bool,
  ) {
    let lines = &song.lines;
    if lines.is_empty() || bounds.len() != lines.len() {
      self.reset();
      return;
    }
    let rebuild = self.clocks.len() != lines.len();
    if rebuild {
      self.reset();
      self.bottom.from = 0.26;
      self.bottom.to = 0.26;
      let mut through = f64::NEG_INFINITY;
      self.clocks.extend(lines.iter().map(|l| {
        through = through.max(l.next_start_ms).max(l.end_ms);
        Clock {
          through,
          exit: l.next_start_ms.max(l.end_ms + 50.0),
          seen: None,
        }
      }));
    }
    let dt = (now_ms - self.now).clamp(0.0, 100.0);
    let jumped = (time_ms - self.time).abs() > 500.0;
    if snap || time_ms < self.time - 200.0 {
      for c in &mut self.clocks {
        c.seen = None;
      }
    }
    self.time = time_ms;
    self.now = now_ms;
    self.timed = song.timed;
    let last = bounds.last().unwrap();
    let content = last.top + last.height;
    self.max = (content
      + (viewport * 0.63 - last.height * 0.5)
        .max(viewport - content)
        .max(0.0)
        .ceil()
      - viewport)
      .max(0.0)
      .max(content + self.footer - viewport);
    self.position = self.position.min(self.max);
    if snap {
      self.glides.clear()
    }
    self.glides.retain(|g| now_ms - g.start < 1900.0);
    if let Some(y) = &mut self.wheel_target {
      *y = y.min(self.max);
      let d = *y - self.position;
      self.position = if d.abs() < 0.5 || snap || self.reduced_motion {
        *y
      } else {
        self.position + d * (1.0 - (-dt / 70.0).exp() as f32)
      };
    } else if self.timed {
      self.scroll(lines, bounds, viewport, snap || rebuild, jumped);
    }
    self
      .top
      .retarget(if self.position <= 4.0 { 0.0 } else { 0.22 }, now_ms);
    self.bottom.retarget(
      if self.max - self.position <= 4.0 {
        0.0
      } else {
        0.26
      },
      now_ms,
    );
    self.live = false;
    self.fading = false;
    if !self.timed {
      return;
    }
    for i in self.visible(bounds, viewport, now_ms) {
      let c = &mut self.clocks[i];
      if time_ms >= c.exit {
        let elapsed = time_ms - c.exit;
        let start = *c.seen.get_or_insert(now_ms - elapsed);
        self.fading |= elapsed.max(now_ms - start) < 500.0;
      } else {
        if time_ms < c.exit - 200.0 {
          c.seen = None
        }
        let l = &lines[i];
        self.live |= time_ms + 2000.0 >= l.start_ms
          && (l.instrumental
            || l.tokens.iter().any(|t| {
              let d = if t.duration_ms > 0.0 {
                t.duration_ms * 1.6
              } else {
                330.0
              };
              !t.space && (t.start_ms - 50.0..=t.start_ms + d + 50.0).contains(&time_ms)
            }));
      }
    }
  }
  fn scroll(&mut self, lines: &[Line], bounds: &[Bounds], height: f32, snap: bool, jumped: bool) {
    let t = self.time + 500.0;
    let first = self.clocks.partition_point(|c| c.through <= t);
    let past = lines.partition_point(|l| l.start_ms <= t + 540.0);
    self.active.clear();
    self
      .active
      .extend((first..past).filter(|&i| t < lines[i].next_start_ms.max(lines[i].end_ms)));
    if self.active.is_empty() {
      self.active.push(0)
    }
    let entered = self
      .active
      .iter()
      .any(|&i| lines[i].start_ms <= t && !self.committed.contains(&i));
    if !(snap || jumped || entered || self.force || self.pinned.is_some()) {
      return;
    }
    let last = *self.active.last().unwrap();
    let mut first = last;
    let (mut running, mut started) = (None, None);
    let (mut sum, mut count) = (0.0, 0);
    for &i in &self.active {
      let l = &lines[i];
      if i != last && t >= l.end_ms - 500.0 {
        continue;
      }
      first = first.min(i);
      if l.start_ms <= t {
        started = Some(i);
        if t < l.end_ms {
          running = Some(i)
        }
      }
      sum += bounds[i].top + bounds[i].height * 0.5;
      count += 1;
    }
    let index = running.or(started).unwrap_or(first);
    let released = self
      .pinned
      .is_some_and(|p| p != index && (!self.active.contains(&p) || t >= lines[p].end_ms));
    if !(snap || jumped || entered || self.force || released) {
      return;
    }
    self.force = false;
    self.committed.clone_from(&self.active);
    let (a, b, anchor) = (bounds[first], bounds[last], bounds[index]);
    self.pinned = (b.top + b.height - a.top > height).then_some(index);
    let target = (sum / count as f32 - height * 0.37)
      .max(b.top + b.height - height)
      .min(b.top)
      .min(a.top)
      .max(anchor.top + anchor.height - height)
      .min(anchor.top)
      .clamp(0.0, self.max);
    let target = if self.top_pin { 0.0 } else { target };
    let delta = target - self.position;
    if !snap && !self.reduced_motion && delta.abs() > 2.0 {
      self.glides.push(Glide {
        delta,
        anchor: last,
        start: self.now,
      });
    }
    self.position = target;
  }
  fn fade(&self, index: usize) -> f32 {
    let c = &self.clocks[index];
    let media = self.time - c.exit;
    let elapsed = c.seen.map_or(media, |start| media.max(self.now - start));
    1.0 - ease(elapsed / 500.0)
  }
  pub fn highlight(&self, index: usize, t: &Token) -> Option<Highlight> {
    let exit = self.clocks.get(index)?.exit;
    if !self.timed || t.space || self.time < t.start_ms || t.start_ms > exit {
      return None;
    }
    let elapsed = self.time - t.start_ms;
    if self.time >= exit || t.duration_ms <= 0.0 {
      let opacity = if self.time >= exit {
        self.fade(index)
      } else {
        ease(elapsed / 330.0)
      };
      return (opacity > 0.0).then_some(Highlight {
        solid: 1.4,
        clear: 1.4,
        opacity,
        glow_rem: 0.0,
      });
    }
    let solid = (elapsed / t.duration_ms - 0.1).min(1.4) as f32;
    let glow_rem = if t.duration_ms > 1500.0 {
      0.8 * (1.0 - ease(elapsed / (t.duration_ms * 1.2)))
    } else {
      0.0
    };
    Some(Highlight {
      solid,
      clear: solid + 0.1,
      opacity: 1.0,
      glow_rem,
    })
  }
  pub fn instrumental(&self, index: usize, l: &Line) -> Option<Instrumental> {
    let exit = self.clocks.get(index)?.exit;
    let elapsed = self.time - l.start_ms;
    if !self.timed || elapsed < -2000.0 {
      return None;
    }
    if self.time >= exit {
      let opacity = self.fade(index);
      return (opacity > 0.0).then_some(Instrumental {
        opacity,
        shift: 0.0,
        height: 1.2,
        phase_ms: 0.0,
      });
    }
    let progress = (elapsed / l.duration_ms.max(1.0)).clamp(0.0, 1.0);
    Some(Instrumental {
      opacity: if elapsed < 0.0 {
        1.0
      } else {
        ease(elapsed / 150.0)
      },
      shift: 0.78 - 0.82 * progress as f32,
      height: 1.2 - 1.1999 * curve(progress, 0.42, 0.0, 1.0, 1.0),
      phase_ms: elapsed as f32,
    })
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  fn fixture() -> (Song, [Bounds; 3]) {
    use super::super::Part;
    let lines = [1000., 3000., 5000.]
      .into_iter()
      .map(|t| Line::new(t, 1000., "Silver").parts(vec![Part::new(t, 1000., "Silver")]))
      .collect();
    (
      Song::new(lines),
      [32., 132., 232.].map(|top| Bounds { top, height: 60. }),
    )
  }

  #[test]
  fn fade_survives_clock_jitter_and_replays_after_seek() {
    let (song, b) = fixture();
    let mut m = Motion::default();
    let token = &song.lines[0].tokens[0];
    m.update(&song, &b, 1500., 0., 300., true);
    let h = m.highlight(0, token).unwrap();
    assert!((h.solid - 0.4).abs() < 1e-5 && (h.clear - 0.5).abs() < 1e-5);
    m.update(&song, &b, 3000., 10000., 300., false);
    assert_eq!(m.highlight(0, token).unwrap().opacity, 1.);
    m.update(&song, &b, 2950., 10300., 300., false);
    m.update(&song, &b, 3010., 10300., 300., false);
    assert!(m.highlight(0, token).unwrap().opacity < 0.5);
    m.update(&song, &b, 3010., 10600., 300., false);
    assert!(m.highlight(0, token).is_none());
    m.update(&song, &b, 1500., 20000., 300., true);
    m.update(&song, &b, 3000., 21500., 300., false);
    assert_eq!(m.highlight(0, token).unwrap().opacity, 1.);
  }
  #[test]
  fn lookahead_glides_and_a_paused_scene_settles() {
    let (song, b) = fixture();
    let mut m = Motion::default();
    m.update(&song, &b, 1950., 0., 200., true);
    m.update(&song, &b, 2450., 5., 200., false);
    assert_eq!(m.offset(1, 0.), 0.);
    m.update(&song, &b, 2500., 10., 200., false);
    assert_eq!(m.offset(1, 10.), 0.);
    assert!(m.offset(1, 410.) < 0. && m.offset(1, 410.) > -88.);
    assert!(matches!(m.demand(false), Demand::Animate));
    m.update(&song, &b, 2500., 2000., 200., false);
    assert_eq!(m.offset(1, 2000.), -88.);
    assert!(matches!(m.demand(false), Demand::Idle));
    m.wheel(500.);
    m.update(&song, &b, 2500., 2100., 200., false);
    assert!(m.offset(1, 2100.) < -88.);
    m.follow();
    m.update(&song, &b, 2500., 2200., 200., true);
    assert_eq!(m.offset(1, 2200.), -88.);
  }
  #[test]
  fn host_options_preserve_manual_footer_and_suppress_geometry_motion() {
    let (song, b) = fixture();
    let mut m = Motion::default();
    m.set_top_pin(true);
    m.set_fog(false);
    m.set_reduced_motion(true);
    m.set_footer(160.);
    m.update(&song, &b, 5000., 1000., 200., true);
    assert_eq!(m.edges(), (true, false));
    assert_eq!(m.fog(200., 1000.), (0., 0.));
    m.wheel(500.);
    m.update(&song, &b, 5000., 1020., 200., false);
    assert_eq!(m.offset(2, 1020.), -252.);
    assert_eq!(m.edges(), (false, true));
    assert!(!m.moving());
    m.follow();
    m.update(&song, &b, 5000., 1040., 200., false);
    assert_eq!(m.offset(2, 1040.), 0.);
    m.set_top_pin(false);
    m.update(&song, &b, 5000., 1060., 200., false);
    assert_eq!(m.offset(2, 1060.), -188.);
    assert!(!m.moving());
  }
  #[test]
  fn untimed_text_does_not_poll_or_highlight() {
    let (mut song, b) = fixture();
    song.timed = false;
    let mut m = Motion::default();
    m.update(&song, &b, 1300., 0., 200., true);
    assert!(matches!(m.demand(true), Demand::Idle));
    assert!(m.highlight(0, &song.lines[0].tokens[0]).is_none());
  }
}
