use std::{
  collections::VecDeque,
  sync::{Arc, LazyLock, Mutex},
};

use gpui::{Div, ObjectFit, RenderImage, Rgba, Window, div, img, prelude::*, px};
use image::{Frame, GrayImage, ImageFormat, Rgba as ImageRgba, RgbaImage};

use crate::shared::ui::{FRAME_INSET, SIDEBAR_WIDTH};

pub(super) const BACKDROP_HEIGHT: f32 = 520.;
const BACKDROP_ASPECT: f32 = 1220. / BACKDROP_HEIGHT;
const CACHE_CAPACITY: usize = 12;

const DARK_MASK_BYTES: &[u8] = include_bytes!("../../../assets/home/my-wave-backdrop-dark.png");
const LIGHT_MASK_BYTES: &[u8] = include_bytes!("../../../assets/home/my-wave-backdrop-light.png");

static DARK_MASK: LazyLock<GrayImage> = LazyLock::new(|| decode_mask(DARK_MASK_BYTES));
static LIGHT_MASK: LazyLock<GrayImage> = LazyLock::new(|| decode_mask(LIGHT_MASK_BYTES));

#[derive(Clone, Copy, PartialEq, Eq)]
struct CacheKey {
  dark: bool,
  rgb: u32,
  crop_bucket: u16,
}

type CacheEntry = (CacheKey, Arc<RenderImage>);

static TINTED_CACHE: LazyLock<Mutex<VecDeque<CacheEntry>>> =
  LazyLock::new(|| Mutex::new(VecDeque::with_capacity(CACHE_CAPACITY)));

fn decode_mask(bytes: &[u8]) -> GrayImage {
  image::load_from_memory_with_format(bytes, ImageFormat::Png)
    .expect("embedded my-wave backdrop PNG must decode")
    .into_luma8()
}

/// Vertical `BACKDROP_MASK` curve from `MyWaveHero.tsx` over the 520px container:
/// `0% -> 0.95`, `38% -> 0.68`, `70% -> 0.20`, `100% -> 0.0`.
pub(super) fn mask_curve(t: f32) -> f32 {
  let t = t.clamp(0., 1.);
  if t <= 0.38 {
    0.95 + (0.68 - 0.95) * (t / 0.38)
  } else if t <= 0.70 {
    0.68 + (0.20 - 0.68) * ((t - 0.38) / 0.32)
  } else {
    0.20 * (1. - (t - 0.70) / 0.30)
  }
}

pub(super) fn rgb_key(color: Rgba) -> u32 {
  let r = (color.r.clamp(0., 1.) * 255.).round() as u32;
  let g = (color.g.clamp(0., 1.) * 255.).round() as u32;
  let b = (color.b.clamp(0., 1.) * 255.).round() as u32;
  (r << 16) | (g << 8) | b
}

/// Builds a straight-BGRA `RenderImage` tinted with `color`, cropping the
/// `cover`-scaled wave mask to the visible `520px` height and applying
/// `BACKDROP_MASK` across that `520px` container so ultrawide windows fade
/// smoothly to transparent at `y = 520px`.
pub(super) fn tint_mask(mask: &GrayImage, color: Rgba, visible_frac: f32) -> RgbaImage {
  let r = (color.r.clamp(0., 1.) * 255.).round() as u8;
  let g = (color.g.clamp(0., 1.) * 255.).round() as u8;
  let b = (color.b.clamp(0., 1.) * 255.).round() as u8;
  let w = mask.width();
  let h = mask.height();
  let frac = visible_frac.clamp(0.01, 1.);
  let max_y = h.saturating_sub(1);
  // GPUI's RenderImage expects straight BGRA pixels.
  let mut out = RgbaImage::new(w, h);
  for y in 0..h {
    let t = (y as f32 + 0.5) / h as f32;
    let fade = mask_curve(t);
    let src_y = (t * frac * h as f32 - 0.5).clamp(0., max_y as f32);
    let y0 = src_y.floor() as u32;
    let y1 = (y0 + 1).min(max_y);
    let fy = src_y - y0 as f32;
    for x in 0..w {
      let a0 = f32::from(mask.get_pixel(x, y0).0[0]);
      let a1 = f32::from(mask.get_pixel(x, y1).0[0]);
      let a = ((a0 + (a1 - a0) * fy) * fade).round().clamp(0., 255.) as u8;
      out.put_pixel(x, y, ImageRgba([b, g, r, a]));
    }
  }
  out
}

fn backdrop_image(dark: bool, color: Rgba, visible_frac: f32) -> Arc<RenderImage> {
  let frac = visible_frac.clamp(0.01, 1.);
  let crop_bucket = (frac * 200.).round() as u16;
  let key = CacheKey {
    dark,
    rgb: rgb_key(color),
    crop_bucket,
  };
  if let Ok(cache) = TINTED_CACHE.lock()
    && let Some((_, existing)) = cache.iter().find(|(k, _)| *k == key)
  {
    return Arc::clone(existing);
  }
  let mask = if dark { &*DARK_MASK } else { &*LIGHT_MASK };
  let pixels = tint_mask(mask, color, f32::from(crop_bucket) / 200.);
  let image = Arc::new(RenderImage::new([Frame::new(pixels)]));
  if let Ok(mut cache) = TINTED_CACHE.lock()
    && !cache.iter().any(|(k, _)| *k == key)
  {
    if cache.len() >= CACHE_CAPACITY {
      cache.pop_front();
    }
    cache.push_back((key, Arc::clone(&image)));
  }
  image
}

/// Computes `maskSize: cover; maskPosition: top center` geometry inside the
/// 520px backdrop box so ultrawide viewports stay top-anchored like Chromium.
pub(super) fn cover_top_center(panel_width: f32) -> (f32, f32, f32) {
  let w = panel_width.max(1.);
  let img_w = w.max(BACKDROP_HEIGHT * BACKDROP_ASPECT);
  let img_h = (img_w / BACKDROP_ASPECT).max(BACKDROP_HEIGHT);
  let left = (w - img_w) * 0.5;
  (left, img_w, img_h)
}

pub(super) fn my_wave_backdrop(dark: bool, tint: Rgba, window: &Window) -> Div {
  let panel_w = f32::from(window.viewport_size().width) - 3. * FRAME_INSET - SIDEBAR_WIDTH;
  let (left, img_w, img_h) = cover_top_center(panel_w);
  let visible_frac = (BACKDROP_HEIGHT / img_h).clamp(0.01, 1.);
  let image = backdrop_image(dark, tint, visible_frac);
  div()
    .absolute()
    .left_0()
    .right_0()
    .top_0()
    .h(px(BACKDROP_HEIGHT))
    .overflow_hidden()
    .child(
      img(image)
        .object_fit(ObjectFit::Fill)
        .absolute()
        .top_0()
        .left(px(left))
        .w(px(img_w))
        .h(px(BACKDROP_HEIGHT)),
    )
}

#[cfg(test)]
mod tests {
  use gpui::rgb;

  use super::*;

  #[test]
  fn masks_decode_at_expected_half_resolution() {
    assert_eq!(DARK_MASK.dimensions(), (610, 260));
    assert_eq!(LIGHT_MASK.dimensions(), (610, 260));
    assert!(DARK_MASK.get_pixel(305, 65).0[0] > 40);
    assert!(LIGHT_MASK.get_pixel(305, 65).0[0] > 40);
  }

  #[test]
  fn tint_mask_swaps_rgb_to_bgra_and_fades_bottom_to_zero_even_on_ultrawide() {
    let mask = GrayImage::from_fn(2, 10, |x, _| image::Luma([if x == 0 { 0 } else { 128 }]));
    let tinted = tint_mask(&mask, rgb(0xdcf4ca), 0.5);
    assert_eq!(tinted.get_pixel(0, 0).0, [0xca, 0xf4, 0xdc, 0]);
    assert!(tinted.get_pixel(1, 0).0[3] > 100);
    // Bottom edge fades cleanly to 0 even when only the top half of the shape is visible.
    assert!(tinted.get_pixel(1, 9).0[3] <= 4);
  }

  #[test]
  fn cover_top_center_matches_narrow_and_ultrawide_panels() {
    let (left, w, h) = cover_top_center(1026.);
    assert!((w - 1220.).abs() < 0.01);
    assert!((h - 520.).abs() < 0.01);
    assert!((left - (-97.)).abs() < 0.01);

    let (left_wide, w_wide, h_wide) = cover_top_center(2440.);
    assert!((left_wide - 0.).abs() < 0.01);
    assert!((w_wide - 2440.).abs() < 0.01);
    assert!((h_wide - 1040.).abs() < 0.01);
  }
}
