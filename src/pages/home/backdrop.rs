use std::{
  collections::VecDeque,
  sync::{Arc, LazyLock, Mutex},
};

use gpui::{Div, RenderImage, Rgba, Window, div, img, prelude::*, px};
use image::{Frame, GrayImage, ImageFormat, Rgba as ImageRgba, RgbaImage};

use crate::shared::ui::{FRAME_INSET, SIDEBAR_WIDTH};

pub(super) const BACKDROP_HEIGHT: f32 = 520.;
const BACKDROP_ASPECT: f32 = 1220. / BACKDROP_HEIGHT;
const CACHE_CAPACITY: usize = 8;

const DARK_MASK_BYTES: &[u8] = include_bytes!("../../../assets/home/my-wave-backdrop-dark.png");
const LIGHT_MASK_BYTES: &[u8] = include_bytes!("../../../assets/home/my-wave-backdrop-light.png");

static DARK_MASK: LazyLock<GrayImage> = LazyLock::new(|| decode_mask(DARK_MASK_BYTES));
static LIGHT_MASK: LazyLock<GrayImage> = LazyLock::new(|| decode_mask(LIGHT_MASK_BYTES));

type CacheEntry = ((bool, u32), Arc<RenderImage>);

static TINTED_CACHE: LazyLock<Mutex<VecDeque<CacheEntry>>> =
  LazyLock::new(|| Mutex::new(VecDeque::with_capacity(CACHE_CAPACITY)));

fn decode_mask(bytes: &[u8]) -> GrayImage {
  image::load_from_memory_with_format(bytes, ImageFormat::Png)
    .expect("embedded my-wave backdrop PNG must decode")
    .into_luma8()
}

pub(super) fn rgb_key(color: Rgba) -> u32 {
  let r = (color.r.clamp(0., 1.) * 255.).round() as u32;
  let g = (color.g.clamp(0., 1.) * 255.).round() as u32;
  let b = (color.b.clamp(0., 1.) * 255.).round() as u32;
  (r << 16) | (g << 8) | b
}

/// Builds a straight-BGRA `RenderImage` tinted with `color` from the pre-blurred
/// and vertically-faded wave alpha mask.
pub(super) fn tint_mask(mask: &GrayImage, color: Rgba) -> RgbaImage {
  let r = (color.r.clamp(0., 1.) * 255.).round() as u8;
  let g = (color.g.clamp(0., 1.) * 255.).round() as u8;
  let b = (color.b.clamp(0., 1.) * 255.).round() as u8;
  // GPUI's RenderImage expects straight BGRA pixels.
  RgbaImage::from_fn(mask.width(), mask.height(), |x, y| {
    let a = mask.get_pixel(x, y).0[0];
    ImageRgba([b, g, r, a])
  })
}

fn backdrop_image(dark: bool, color: Rgba) -> Arc<RenderImage> {
  let key = (dark, rgb_key(color));
  if let Ok(cache) = TINTED_CACHE.lock()
    && let Some((_, existing)) = cache.iter().find(|(k, _)| *k == key)
  {
    return Arc::clone(existing);
  }
  let mask = if dark { &*DARK_MASK } else { &*LIGHT_MASK };
  let pixels = tint_mask(mask, color);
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
  let image = backdrop_image(dark, tint);
  div()
    .absolute()
    .left_0()
    .right_0()
    .top_0()
    .h(px(BACKDROP_HEIGHT))
    .overflow_hidden()
    .child(
      img(image)
        .absolute()
        .top_0()
        .left(px(left))
        .w(px(img_w))
        .h(px(img_h)),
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
    assert_eq!(DARK_MASK.get_pixel(305, 259).0[0], 0);
    assert_eq!(LIGHT_MASK.get_pixel(305, 259).0[0], 0);
    assert!(DARK_MASK.get_pixel(305, 65).0[0] > 40);
    assert!(LIGHT_MASK.get_pixel(305, 65).0[0] > 40);
  }

  #[test]
  fn tint_mask_swaps_rgb_to_bgra_and_preserves_alpha() {
    let mask = GrayImage::from_fn(2, 1, |x, _| image::Luma([if x == 0 { 0 } else { 77 }]));
    let tinted = tint_mask(&mask, rgb(0xdcf4ca));
    assert_eq!(tinted.get_pixel(0, 0).0, [0xca, 0xf4, 0xdc, 0]);
    assert_eq!(tinted.get_pixel(1, 0).0, [0xca, 0xf4, 0xdc, 77]);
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
