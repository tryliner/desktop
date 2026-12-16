//! Native version of Liner's Canvas lyrics renderer, derived from Braccato (boidu/BetterLyrics).
mod model;
mod motion;
mod render;

use gpui::{Bounds, MouseButton, Pixels, Task, Window, canvas, div, prelude::*, px};
use std::time::{Duration, Instant};

use model::Token;
pub use model::{Align, Line, Part, Song};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Demand {
  Idle,
  Poll,
  Animate,
}

// Use static instances: some backends resolve a variable 600 to bold.
pub fn register_fonts(cx: &mut gpui::App) {
  use std::borrow::Cow;
  cx.text_system()
    .add_fonts(vec![
      Cow::Borrowed(include_bytes!(
        "../../../../assets/fonts/montserrat/Montserrat-Medium.ttf"
      )),
      Cow::Borrowed(include_bytes!(
        "../../../../assets/fonts/montserrat/Montserrat-SemiBold.ttf"
      )),
    ])
    .expect("bundled Montserrat");
}
/// A user request to seek, in unshifted media milliseconds.
#[derive(Clone, Copy)]
pub struct Seek(pub f64);
impl gpui::EventEmitter<Seek> for Lyrics {}

/// Only emitted on an edge change or while a visible footer is moving.
/// Coordinates are local to the lyrics viewport.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Viewport {
  pub at_top: bool,
  pub at_bottom: bool,
  pub footer: Option<gpui::Point<Pixels>>,
}
impl gpui::EventEmitter<Viewport> for Lyrics {}

pub struct Lyrics {
  viewport: Option<Viewport>,
  footer: bool,
  rate: f64,
  song: Song,
  renderer: render::Renderer,
  motion: motion::Motion,
  bounds: Bounds<Pixels>,
  epoch: Instant,
  sample: Instant,
  position: f64,
  playing: bool,
  active: bool,
  watching: bool,
  snap: bool,
  poll: Option<Task<()>>,
  resume_follow: Option<Task<()>>,
  hits: Vec<(f32, f32, f64)>,
}

impl Lyrics {
  pub fn new(song: Song) -> Self {
    let now = Instant::now();
    Self {
      viewport: None,
      footer: false,
      rate: 1.,
      song,
      renderer: Default::default(),
      motion: Default::default(),
      bounds: Default::default(),
      epoch: now,
      sample: now,
      position: 0.,
      playing: false,
      active: true,
      watching: false,
      snap: true,
      poll: None,
      resume_follow: None,
      hits: Vec::new(),
    }
  }

  pub fn set_song(&mut self, song: Song, cx: &mut Context<Self>) {
    self.resume_follow = None;
    self.song = song;
    self.renderer = Default::default();
    self.motion.reset();
    self.hits.clear();
    self.snap = true;
    self.set_playback(0., false, cx);
  }

  pub fn is_playing(&self) -> bool {
    self.playing
  }

  pub fn position_ms(&self) -> f64 {
    if self.playing {
      self.position + self.sample.elapsed().as_secs_f64() * 1000. * self.rate
    } else {
      self.position
    }
  }

  /// Synchronize with a media clock. Ordinary decoder reports must not interrupt a glide.
  pub fn set_playback(&mut self, time_ms: f64, playing: bool, cx: &mut Context<Self>) {
    if !time_ms.is_finite() || (!playing && !self.playing && !self.snap && self.position == time_ms)
    {
      return;
    }
    self.sample = Instant::now();
    self.position = time_ms.max(0.);
    self.playing = playing;
    if self.active {
      cx.notify();
    }
  }

  /// Gate drawing when a different surface covers the lyrics.
  pub fn set_active(&mut self, active: bool, cx: &mut Context<Self>) {
    if self.active != active {
      self.active = active;
      self.snap = true;
      self.poll = None;
      cx.notify();
    }
  }

  pub fn set_rate(&mut self, rate: f64, cx: &mut Context<Self>) {
    if rate.is_finite() && rate > 0. && self.rate != rate {
      self.position = self.position_ms();
      self.sample = Instant::now();
      self.rate = rate;
      if self.active && self.playing {
        cx.notify();
      }
    }
  }

  pub fn set_fog(&mut self, enabled: bool, cx: &mut Context<Self>) {
    self.motion.set_fog(enabled);
    cx.notify();
  }

  pub fn set_pinned_top(&mut self, enabled: bool, cx: &mut Context<Self>) {
    self.motion.set_top_pin(enabled);
    cx.notify();
  }

  pub fn set_footer(&mut self, enabled: bool, cx: &mut Context<Self>) {
    self.footer = enabled;
    // Gap, credits row and trailing space from the fullscreen player.
    self
      .motion
      .set_footer(if enabled { 40. + 34. + 24. } else { 0. });
    cx.notify();
  }

  pub fn follow(&mut self, cx: &mut Context<Self>) {
    self.resume_follow = None;
    self.motion.follow();
    cx.notify();
  }

  fn draw(&mut self, bounds: Bounds<Pixels>, window: &mut Window, cx: &mut Context<Self>) {
    let width = f32::from(bounds.size.width);
    let height = f32::from(bounds.size.height);
    if !self.active || !window.is_visible() || width <= 0. || height <= 0. {
      self.poll = None;
      self.snap = true;
      return;
    }
    let now = self.epoch.elapsed().as_secs_f64() * 1000.;
    let time = self.position_ms() + self.song.shift_ms;
    let layout = self.renderer.layout(&self.song, width, height, window, cx);
    let snap = self.snap || self.bounds.size != bounds.size;
    self.bounds = bounds;
    self.snap = false;
    self.motion.set_reduced_motion(cx.reduce_motion());
    self
      .motion
      .update(&self.song, layout, time, now, height, snap);
    let (at_top, at_bottom) = self.motion.edges();
    let footer = layout.last().and_then(|row| {
      let y = row.top + row.height + 40. + self.motion.offset(layout.len() - 1, now);
      (self.footer && y > -80. && y < height + 40.).then(|| gpui::point(px(32.), px(y)))
    });
    let viewport = Viewport {
      at_top,
      at_bottom,
      footer,
    };
    if self.viewport != Some(viewport) {
      self.viewport = Some(viewport);
      cx.emit(viewport);
    }
    self.hits.clear();
    for index in self.motion.visible(layout, height, now) {
      let row = layout[index];
      let top = row.top + self.motion.offset(index, now);
      self
        .hits
        .push((top, top + row.height, self.song.lines[index].start_ms));
    }
    self
      .renderer
      .paint(bounds, &self.song, &self.motion, time, now, window, cx);
    let demand = self.motion.demand(self.playing);
    if demand != Demand::Poll {
      self.poll = None;
    }
    match demand {
      Demand::Animate => window.request_animation_frame(),
      Demand::Poll if self.poll.is_none() => {
        self.poll = Some(cx.spawn(async move |view, cx| {
          cx.background_executor()
            .timer(Duration::from_millis(50))
            .await;
          let _ = view.update(cx, |view, cx| {
            view.poll = None;
            cx.notify();
          });
        }));
      }
      _ => {}
    }
  }
}

impl Render for Lyrics {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    if !self.watching {
      cx.observe_window_visibility(window, |this, visibility, _, cx| {
        this.poll = None;
        this.snap = true;
        if this.active && visibility.is_visible() {
          cx.notify();
        }
      })
      .detach();
      self.watching = true;
    }
    let view = cx.entity().downgrade();
    div().size_full().overflow_hidden().when(self.active, |d| {
      d.on_scroll(cx.listener(|this, e: &gpui::ScrollEvent, _, cx| {
        this
          .motion
          .wheel(-f32::from(e.delta.pixel_delta(px(40.)).y));
        if this.song.timed {
          this.resume_follow = Some(cx.spawn(async move |view, cx| {
            cx.background_executor().timer(Duration::from_secs(6)).await;
            let _ = view.update(cx, |v, cx| v.follow(cx));
          }));
        }
        cx.stop_propagation();
        cx.notify();
      }))
      .on_mouse_down(
        MouseButton::Left,
        cx.listener(|this, e: &gpui::MouseDownEvent, _, cx| {
          let y = f32::from(e.position.y - this.bounds.origin.y);
          if let Some(&(_, _, ms)) = this.hits.iter().rev().find(|&&(a, b, _)| a <= y && y < b)
            && this.song.timed
          {
            this.follow(cx);
            cx.emit(Seek(ms));
          }
        }),
      )
      .child(
        canvas(
          |_, _, _| (),
          move |bounds, _, window, cx| {
            let _ = view.update(cx, |this, cx| this.draw(bounds, window, cx));
          },
        )
        .size_full(),
      )
    })
  }
}
