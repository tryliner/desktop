mod renderer;

use std::{
  sync::Arc,
  time::{Duration, Instant},
};

use gpui::{Context, ObjectFit, RenderImage, Window, div, img, prelude::*, rgb};
use image::{Frame, RgbaImage};
use renderer::Kawarp;

const FRAME: Duration = Duration::from_nanos(1_000_000_000 / 30);
const FADE: Duration = Duration::from_millis(500);
const SETTLE: Duration = Duration::from_millis(300);

type Extent = (u32, u32);

// Electron sizes the canvas in CSS pixels, even on Retina displays.
fn extent(width: f32, height: f32) -> Option<Extent> {
  let half = |n: f32| (n * 0.5).round().max(1.) as u32;
  (width > 0. && height > 0.).then(|| (half(width), half(height)))
}

#[derive(Default)]
struct Viewport {
  current: Option<Extent>,
  pending: Option<(Extent, Instant)>,
}

impl Viewport {
  fn sample(&mut self, size: Extent, now: Instant) -> Extent {
    let current = self.current.get_or_insert(size);
    if *current == size {
      self.pending = None;
    } else if let Some((_, since)) = self.pending.filter(|(target, _)| *target == size) {
      if now.duration_since(since) >= SETTLE {
        *current = size;
        self.pending = None;
      }
    } else {
      self.pending = Some((size, now));
    }
    *current
  }
}

fn frame(bgra: RgbaImage) -> Arc<RenderImage> {
  Arc::new(RenderImage::new([Frame::new(bgra)]))
}

fn placeholder(cover: &RgbaImage) -> Arc<RenderImage> {
  use image::imageops::{blur, thumbnail};
  if cover.is_empty() {
    return frame(RgbaImage::new(1, 1));
  }
  let mut pixels = blur(&thumbnail(cover, 48, 48), 6.);
  for p in pixels.pixels_mut() {
    let [r, g, b, _] = p.0;
    let luma = 0.213 * r as f32 + 0.715 * g as f32 + 0.072 * b as f32;
    let saturate = |v: u8| (luma + (v as f32 - luma) * 1.3) as u8;
    p.0 = [saturate(b), saturate(g), saturate(r), 255];
  }
  frame(pixels)
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum CoverUpdate {
  Blend,
  Cut,
}

struct Activity {
  active: bool,
  visible: bool,
  pending: Option<CoverUpdate>,
}

impl Activity {
  fn new(visible: bool) -> Self {
    Self {
      active: true,
      visible,
      pending: Some(CoverUpdate::Cut),
    }
  }

  fn running(&self) -> bool {
    self.active && self.visible
  }

  fn change_cover(&mut self) {
    // Don't crossfade from a cover that was skipped while we were away.
    if !self.running() || self.pending == Some(CoverUpdate::Cut) {
      self.pending = Some(CoverUpdate::Cut);
    } else {
      self.pending = Some(CoverUpdate::Blend);
    }
  }

  fn suspend(&mut self) {
    if self.pending.is_some() {
      self.pending = Some(CoverUpdate::Cut);
    }
  }

  fn should_render(&self, still: bool, frozen_at: Option<Extent>, size: Extent) -> bool {
    self.running() && (!still || self.pending.is_some() || frozen_at != Some(size))
  }
}

fn needs_preview(changed: bool, fading: bool, failed: bool) -> bool {
  (changed && fading) || failed
}

/// Full-viewport artwork layer. Own this entity only while the player is mounted.
pub struct KawarpBackground {
  cover: Arc<RgbaImage>,
  renderer: Option<Kawarp>,
  viewport: Viewport,
  loading: bool,
  failed: bool,
  activity: Activity,
  settle: Option<gpui::Task<()>>,
  frozen_at: Option<Extent>,
  elapsed: Duration,
  last: Option<Instant>,
  fade_start: Option<Instant>,
  preview: Option<Arc<RenderImage>>,
  image: Option<Arc<RenderImage>>,
}

impl KawarpBackground {
  pub fn new(cover: Arc<RgbaImage>, window: &mut Window, cx: &mut Context<Self>) -> Self {
    cx.observe_window_visibility(window, |this, visibility, _, cx| {
      this.activity.visible = visibility.is_visible();
      this.update_activity(cx);
    })
    .detach();
    cx.on_release_in(window, |this, window, _| {
      for image in [this.preview.take(), this.image.take()]
        .into_iter()
        .flatten()
      {
        let _ = window.drop_image(image);
      }
    })
    .detach();
    Self {
      cover,
      renderer: None,
      viewport: Viewport::default(),
      loading: false,
      failed: false,
      activity: Activity::new(window.is_visible()),
      settle: None,
      frozen_at: None,
      elapsed: Duration::ZERO,
      last: None,
      fade_start: None,
      preview: None,
      image: None,
    }
  }

  /// Keep the entity mounted behind another page without ticking its renderer.
  pub fn set_active(&mut self, active: bool, cx: &mut Context<Self>) {
    if self.activity.active != active {
      self.activity.active = active;
      self.update_activity(cx);
    }
  }

  fn update_activity(&mut self, cx: &mut Context<Self>) {
    if self.activity.running() {
      cx.notify();
    } else {
      self.suspend();
    }
  }

  fn suspend(&mut self) {
    self.activity.suspend();
    self.last = None;
    self.settle = None;
    self.viewport = Viewport::default();
  }

  pub fn set_cover(&mut self, cover: Arc<RgbaImage>, cx: &mut Context<Self>) {
    if !Arc::ptr_eq(&cover, &self.cover) {
      self.cover = cover;
      self.activity.change_cover();
      self.failed = false;
      if self.activity.running() {
        cx.notify();
      }
    }
  }

  fn target(&self, window: &Window) -> Option<Extent> {
    let bounds = window.viewport_size();
    extent(bounds.width.into(), bounds.height.into())
      .filter(|_| self.activity.running() && window.is_visible())
  }

  fn schedule(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    let Some(target) = self.target(window) else {
      self.suspend();
      return;
    };
    let now = Instant::now();
    let size = self.viewport.sample(target, now);
    if self.loading || self.failed {
      return;
    }
    let still = cx.reduce_motion();
    let update = self.activity.pending;
    if !self.activity.should_render(still, self.frozen_at, size) {
      self.last = None;
      if let Some((_, since)) = self.viewport.pending {
        if self.settle.is_none() {
          let timer = cx
            .background_executor()
            .timer(SETTLE.saturating_sub(now - since));
          self.settle = Some(cx.spawn(async move |view, cx| {
            timer.await;
            let _ = view.update(cx, |this, cx| {
              this.settle = None;
              if this.activity.running() {
                cx.notify();
              }
            });
          }));
        }
      } else {
        self.settle = None;
      }
      return;
    }
    self.settle = None;
    if let Some(last) = self.last.replace(now) {
      self.elapsed += now.duration_since(last);
    }
    if still && (self.frozen_at.is_none() || update.is_some()) {
      self.elapsed += Duration::from_secs(1);
    }
    let time = self.elapsed.as_secs_f32();
    let cover = self.cover.clone();
    let renderer = self.renderer.take();
    self.loading = true;
    let fading = !still && self.fade_start.is_none_or(|start| start.elapsed() < FADE);
    let requested = cover.clone();

    // GPUI's portable image path consumes BGRA, not a foreign wgpu texture.
    // Move the renderer into one job at a time; don't queue work behind a slow GPU.
    let job = cx.background_spawn(async move {
      let render = || {
        let mut gpu = match renderer {
          Some(gpu) => gpu,
          None => Kawarp::new()?,
        };
        if let Some(update) = update {
          let cut = still || update == CoverUpdate::Cut;
          gpu.set_cover(&cover, if cut { time - 1. } else { time })?;
        }
        let pixels = gpu.render(size.0, size.1, time)?;
        Ok::<_, String>((gpu, frame(pixels)))
      };
      let result = render();
      // The thumbnail is only visible during the first fade or as a fallback.
      let preview =
        needs_preview(update.is_some(), fading, result.is_err()).then(|| placeholder(&cover));
      (preview, result)
    });
    cx.spawn_in(window, async move |view, cx| {
      let (preview, result) = job.await;
      let wait = FRAME.saturating_sub(now.elapsed());
      if !wait.is_zero() && update.is_none() && !still {
        cx.background_executor().timer(wait).await;
      }
      let _ = cx.update(|window, cx| {
        let _ = view.update(cx, |this, cx| {
          this.loading = false;
          let target = this.target(window);
          let current = target.map(|target| this.viewport.sample(target, Instant::now()));
          if current != Some(size)
            || this.activity.pending != update
            || !Arc::ptr_eq(&requested, &this.cover)
            || still != cx.reduce_motion()
          {
            this.renderer = result.ok().map(|(gpu, _)| gpu);
            // The renderer may already contain an album that was never published.
            if this.renderer.is_none() || update.is_some() {
              this.activity.pending = Some(CoverUpdate::Cut);
            }
            if target.is_some() {
              this.schedule(window, cx);
            } else {
              this.suspend();
            }
            return;
          }
          this.activity.pending = None;
          this.frozen_at = still.then_some(size);
          cx.notify();
          if let Some(preview) = preview
            && let Some(old) = this.preview.replace(preview)
          {
            let _ = window.drop_image(old);
          }
          let next = match result {
            Ok((renderer, image)) => {
              this.renderer = Some(renderer);
              this.fade_start.get_or_insert_with(|| {
                let now = Instant::now();
                if still {
                  now.checked_sub(FADE).unwrap_or(now)
                } else {
                  now
                }
              });
              Some(image)
            }
            Err(reason) => {
              eprintln!("Kawarp: {reason}");
              this.failed = true;
              this.fade_start = None;
              None
            }
          };
          if let Some(old) = std::mem::replace(&mut this.image, next) {
            let _ = window.drop_image(old);
          }
        });
      });
    })
    .detach();
  }
}

impl Render for KawarpBackground {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    self.schedule(window, cx);
    let opacity = match self.fade_start {
      Some(start) if !cx.reduce_motion() => {
        (start.elapsed().as_secs_f32() / FADE.as_secs_f32()).min(1.)
      }
      _ => 1.,
    };
    let show = self.activity.running() && self.activity.pending != Some(CoverUpdate::Cut);
    let layer = || div().absolute().inset_0().size_full();
    div()
      .relative()
      .size_full()
      .overflow_hidden()
      .bg(rgb(0x101010))
      .when(show && (opacity < 1. || self.image.is_none()), |root| {
        root.when_some(self.preview.clone(), |root, preview| {
          root.child(layer().child(img(preview).size_full().object_fit(ObjectFit::Cover)))
        })
      })
      .when_some(self.image.clone().filter(|_| show), |root, image| {
        root.child(
          layer()
            .opacity(opacity)
            .child(img(image).size_full().object_fit(ObjectFit::Fill)),
        )
      })
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn only_the_first_fade_and_failures_need_a_thumbnail() {
    assert!(needs_preview(true, true, false));
    assert!(!needs_preview(false, true, false));
    assert!(!needs_preview(true, false, false));
    assert!(needs_preview(false, false, true));
  }

  #[test]
  fn cover_changes_while_obscured_collapse_to_a_cut() {
    let mut activity = Activity::new(true);
    activity.pending = None;
    activity.change_cover();
    assert_eq!(activity.pending, Some(CoverUpdate::Blend));
    activity.active = false;
    activity.suspend();
    assert_eq!(activity.pending, Some(CoverUpdate::Cut));
    for _ in 0..100 {
      activity.change_cover();
      assert!(!activity.should_render(false, None, (600, 390)));
    }
    activity.visible = false;
    activity.active = true;
    assert!(!activity.running());
    activity.visible = true;
    activity.change_cover();
    assert_eq!(activity.pending, Some(CoverUpdate::Cut));
    assert!(activity.should_render(false, None, (600, 390)));
  }

  #[test]
  fn frozen_art_only_refreshes_for_cover_or_settled_size() {
    let size = (600, 390);
    let mut activity = Activity::new(true);
    assert!(activity.should_render(true, None, size));
    activity.pending = None;
    assert!(!activity.should_render(true, Some(size), size));
    assert!(activity.should_render(false, Some(size), size));
    assert!(activity.should_render(true, Some(size), (370, 320)));
    activity.visible = false;
    activity.suspend();
    activity.change_cover();
    assert!(!activity.should_render(true, Some(size), size));
    activity.visible = true;
    assert!(activity.should_render(true, Some(size), size));
    activity.pending = None;
    assert!(!activity.should_render(true, Some(size), size));
  }

  #[test]
  fn logical_size_and_settle() {
    assert_eq!(extent(741., 641.), Some((371, 321)));
    assert_eq!(extent(0., 900.), None);
    let mut viewport = Viewport::default();
    let t = Instant::now();
    let a = (600, 390);
    let b = (370, 320);
    let c = (500, 300);
    assert_eq!(viewport.sample(a, t), a);
    assert_eq!(viewport.sample(b, t), a);
    assert_eq!(viewport.sample(c, t + SETTLE), a);
    assert_eq!(viewport.sample(c, t + 2 * SETTLE), c);
    assert!(viewport.pending.is_none());
  }
}
