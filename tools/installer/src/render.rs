use std::{io::Cursor, time::Duration};

type Color = [u8; 3];
const ACCENT: Color = [220, 244, 202];
const WHITE: Color = [244, 245, 242];
const MUTED: Color = [159, 163, 155];

// The 4x grayscale atlas holds the Liner mark, Montserrat SemiBold titles,
// Inter status lines and tabular digits. The bottom half is a soft copy.
// Keeping words shaped as a unit preserves kerning throughout the roll.
struct Atlas {
  data: Vec<u8>,
  width: usize,
  scale: f32,
}

impl Atlas {
  fn new(scale: f32) -> Self {
    let source = include_bytes!("../assets/labels.png");
    let mut reader = png::Decoder::new(Cursor::new(source))
      .read_info()
      .expect("label atlas");
    let mut data = vec![0; reader.output_buffer_size().expect("label size")];
    let info = reader.next_frame(&mut data).expect("label coverage");
    let mut width = info.width as usize;
    let mut density = 4.;
    while density >= scale * 2. && density > 1. {
      let mut dst = 0;
      for row in (0..data.len()).step_by(2 * width) {
        for x in (row..row + width).step_by(2) {
          let sum = data[x] as u16
            + data[x + 1] as u16
            + data[x + width] as u16
            + data[x + width + 1] as u16;
          data[dst] = ((sum + 2) / 4) as u8;
          dst += 1;
        }
      }
      width /= 2;
      density /= 2.;
      data.truncate(dst);
    }
    Self {
      data,
      width,
      scale: density,
    }
  }

  fn sample(&self, x: f32, y: f32) -> f32 {
    let x = (x * self.scale - 0.5).clamp(0., self.width as f32 - 1.001);
    let y = (y * self.scale - 0.5).clamp(0., (self.data.len() / self.width) as f32 - 1.001);
    let i = y as usize * self.width + x as usize;
    let row =
      |j: usize| self.data[j] as f32 * (1. - x.fract()) + self.data[j + 1] as f32 * x.fract();
    (row(i) * (1. - y.fract()) + row(i + self.width) * y.fract()) / 255.
  }
}

struct Canvas {
  pixels: Vec<u8>,
  width: usize,
  height: usize,
  scale: f32,
}

impl Canvas {
  fn paint(&mut self, rect: [f32; 4], color: Color, coverage: impl Fn(f32, f32) -> f32) {
    let [x, y, w, h] = rect;
    let s = self.scale;
    for py in (y * s) as usize..(((y + h) * s).ceil() as usize).min(self.height) {
      for px in (x * s) as usize..(((x + w) * s).ceil() as usize).min(self.width) {
        let a = coverage((px as f32 + 0.5) / s - x, (py as f32 + 0.5) / s - y).clamp(0., 1.);
        if a == 0. {
          continue;
        }
        let idx = (py * self.width + px) * 4;
        for (c, &value) in color.iter().rev().enumerate() {
          let old = self.pixels[idx + c] as f32;
          self.pixels[idx + c] = (old + (value as f32 - old) * a + 0.5) as u8;
        }
      }
    }
  }

  fn backdrop(&mut self) {
    let s = self.scale;
    let hw = self.width as f32 / 2.;
    let hh = self.height as f32 / 2.;
    for (n, pixel) in self.pixels.as_chunks_mut::<4>().0.iter_mut().enumerate() {
      let x = (n % self.width) as f32 + 0.5;
      let y = (n / self.width) as f32 + 0.5;
      let dx = ((x - hw).abs() - hw + 7. * s).max(0.);
      let dy = ((y - hh).abs() - hh + 7. * s).max(0.);
      let depth = 7. * s - dx.hypot(dy);
      let a = (depth + 0.5).clamp(0., 1.);
      let edge = (s + 0.5 - depth).clamp(0., 1.) * (0.155 - 0.07 * y / (2. * hh));
      for (c, base) in [24., 25., 24.].into_iter().enumerate() {
        pixel[c] = ((base + (242. - base) * edge) * a + 0.5) as u8;
      }
      pixel[3] = (255. * a + 0.5) as u8;
    }
  }

  fn wave(&mut self, p: f32, done: f32) {
    let s = self.scale;
    for y in (63..177).step_by(5) {
      for x in (17..237).step_by(5) {
        let x = x as f32;
        let y = y as f32;
        let dx = x - 132.;
        let mid = 114. + 19. * (dx / 39. + p * 1.6).sin() + 0.001 * dx * dx;
        let envelope = (-(dx / 99.).powi(4) - ((y - mid) / 24.).powi(2)).exp();
        let tracer = (-((x - 30. - 185. * p) / 38.).powi(2)).exp();
        let k = envelope * (0.23 + 0.46 * tracer) * (1. - 0.5 * done);
        if k < 0.035 {
          continue;
        }
        let r = 0.8 + 1.75 * k;
        self.paint([x - 3., y - 3., 6., 6.], ACCENT, |u, v| {
          ((r - (u - 3.).hypot(v - 3.)) * s + 0.5).clamp(0., 1.) * k * 0.49
        });
      }
    }
  }

  fn track(&mut self, p: f32, done: f32) {
    let s = self.scale;
    let mut bar = |width: f32, color| {
      self.paint([20., 240., width, 5.], color, |x, y| {
        let dx = (x - width / 2.).abs() - (width / 2. - 2.5);
        (2.5 - dx.max(0.).hypot(y - 2.5)) * s + 0.5
      });
    };
    bar(210., [53, 58, 50]);
    if p > 0. {
      let dim = [84., 92., 80.];
      let color =
        std::array::from_fn(|i| (ACCENT[i] as f32 * (1. - done) + dim[i] * done).round() as u8);
      bar((210. * p).max(5.), color);
    }
  }
}

fn smooth(t: f32) -> f32 {
  let x = t.clamp(0., 1.);
  x * x * (3. - 2. * x)
}

pub struct Renderer {
  canvas: Canvas,
  background: Vec<u8>,
  atlas: Atlas,
  previous: usize,
  phase: usize,
  changed: f32,
  progress: f32,
  target: f32,
  target_changed: f32,
  previous_time: Option<f32>,
}

impl Renderer {
  pub fn new(width: u32, height: u32) -> Self {
    let scale = width as f32 / 250.;
    let mut canvas = Canvas {
      pixels: vec![0; width as usize * height as usize * 4],
      width: width as usize,
      height: height as usize,
      scale,
    };
    let atlas = Atlas::new(scale);
    canvas.backdrop();
    canvas.paint([20., 20., 34., 26.], ACCENT, |x, y| atlas.sample(x, y));
    Self {
      background: canvas.pixels.clone(),
      canvas,
      atlas,
      previous: 0,
      phase: 0,
      changed: 0.,
      progress: 0.,
      target: 0.,
      target_changed: 0.,
      previous_time: None,
    }
  }

  fn line(&mut self, row: usize, time: f32, incoming: bool) {
    let title = row < 2;
    let color = if title { WHITE } else { MUTED };
    let width = [177., 158., 82., 106., 99., 112.][row];
    let atlas = &self.atlas;
    let h = if title { 30. } else { 22. };
    let top = if title { 187. } else { 215. };
    self.canvas.paint([16., top, width + 8., h], color, |x, y| {
      let delay = if title {
        0.
      } else {
        ((x - 4.) / width).clamp(0., 1.) * 0.067
      };
      let t = ((time - delay) / 0.287).clamp(0., 1.);
      let (shift, alpha) = if incoming {
        (-(1. - t).powf(2.4), (1. - (1. - t).powi(3)).powf(1.35))
      } else {
        (1. - (1. - t).powi(3), (1. - smooth(t)).powf(1.25))
      };
      if alpha == 0. {
        return 0.;
      }
      let source_y = y + if title { 0. } else { 6. } - shift * 6.2;
      if !(0.0..32.).contains(&source_y) {
        return 0.;
      }
      let yy = source_y + 32. * (row + 1) as f32;
      let ink = atlas.sample(x, yy);
      if shift == 0. {
        return ink;
      }
      let blur = shift.abs();
      (ink * (1. - blur) + atlas.sample(x, yy + 256.) * blur) * alpha
    });
  }

  fn percent(&mut self, value: u8, alpha: f32) {
    let mut right = 230.;
    for ch in format!("{value}%").bytes().rev() {
      let (i, width) = if ch == b'%' {
        (10, 14.)
      } else {
        ((ch - b'0') as usize, 9.5)
      };
      right -= width;
      self
        .canvas
        .paint([right + width / 2. - 8., 215., 16., 20.], ACCENT, |x, y| {
          self.atlas.sample(i as f32 * 16. + x, 230. + y) * alpha
        });
    }
  }

  fn check(&mut self, alpha: f32) {
    self
      .canvas
      .paint([210., 215., 20., 20.], [43, 55, 39], |x, y| {
        if (x - 10.).hypot(y - 10.) < 10. {
          alpha
        } else {
          0.
        }
      });
    self.canvas.paint([210., 215., 20., 20.], ACCENT, |x, y| {
      let u = (x - 8.).clamp(-3., 6.);
      let distance = (y - 13. + u.abs()).abs();
      if (4.5..14.5).contains(&x) {
        alpha * (2. - distance).clamp(0., 1.)
      } else {
        0.
      }
    });
  }

  pub fn frame(
    &mut self,
    progress: u8,
    complete: bool,
    elapsed: Duration,
    reduced_motion: bool,
  ) -> &[u8] {
    let t = elapsed.as_secs_f32();
    let target = if complete {
      1.
    } else {
      progress.min(99) as f32 / 100.
    };
    let dt = (t - self.previous_time.replace(t).unwrap_or(t)).clamp(0., 1. / 30.);
    if target != self.target {
      self.target = target;
      self.target_changed = t;
    }
    // land exactly before the host parks its frame timer, even after skipped frames
    if reduced_motion || t - self.target_changed >= 0.42 || (target - self.progress).abs() < 0.001 {
      self.progress = target;
    } else {
      self.progress += (target - self.progress) * (1. - (-dt * 24.).exp());
    }
    let phase = if complete {
      3
    } else if progress >= 90 {
      2
    } else if progress > 0 {
      1
    } else {
      0
    };
    if phase != self.phase {
      self.previous = self.phase;
      self.phase = phase;
      self.changed = t;
    }
    let age = if reduced_motion || self.phase == self.previous {
      1.
    } else {
      t - self.changed
    };
    let done = if complete { smooth(age / 0.28) } else { 0. };
    self.canvas.pixels.copy_from_slice(&self.background);
    self
      .canvas
      .wave(if reduced_motion { 0.5 } else { self.progress }, done);
    if complete {
      if age < 0.29 {
        self.line(0, age, false);
      }
      self.line(1, age - 0.047, true);
    } else {
      self.line(0, 1., true);
    }
    if age < 0.36 {
      self.line(2 + self.previous, age, false);
    }
    self.line(2 + self.phase, age - 0.047, true);
    let fade = if complete { smooth(age / 0.13) } else { 0. };
    if fade < 1. {
      self.percent((self.progress * 100.).round() as u8, 1. - fade);
    }
    if complete {
      self.check(smooth((age - 0.13) / 0.16));
    }
    self.canvas.track(self.progress, done);
    &self.canvas.pixels
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn status_roll_settles_without_a_font_swap() {
    let mut renderer = Renderer::new(250, 264);
    let mut elapsed = Duration::ZERO;
    for value in [0, 29, 92, 100] {
      let complete = value == 100;
      renderer.frame(value, complete, elapsed, false);
      for _ in 0..28 {
        elapsed += Duration::from_millis(16);
        renderer.frame(value, complete, elapsed, false);
      }
      let settled = renderer.frame(value, complete, elapsed, false).to_vec();
      elapsed += Duration::from_secs(1);
      assert_eq!(settled, renderer.frame(value, complete, elapsed, false));
      let mut still = Renderer::new(250, 264);
      let instant = still.frame(value, complete, Duration::ZERO, true);
      assert_eq!(&settled[186 * 250 * 4..], &instant[186 * 250 * 4..]);
    }
  }

  #[test]
  fn edges_stay_premultiplied_at_fractional_dpi() {
    for (width, height) in [(250, 264), (313, 330), (375, 396), (500, 528)] {
      let mut renderer = Renderer::new(width, height);
      let bytes = renderer.frame(45, false, Duration::ZERO, true);
      assert_eq!(bytes.len(), (width * height * 4) as usize);
      assert_eq!(&bytes[..4], &[0; 4]);
      assert!(
        bytes
          .as_chunks::<4>()
          .0
          .iter()
          .all(|&[b, g, r, a]| b.max(g).max(r) <= a)
      );
    }
  }
}
