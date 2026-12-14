//! CPU-side preparation of Main's five-pixel Bayer mix art. The caller
//! supplies already-decoded artwork; this does not read files or fetch URLs.
use std::sync::Arc;

use gpui::RenderImage;
use image::{DynamicImage, Frame, Rgba, RgbaImage, imageops::FilterType};

const WIDTH: u32 = 175;
const SCALE: u32 = 2;
const CELL: u32 = 5;
const BAYER: [[u8; 4]; 4] = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

/// Prepare a cached GPUI texture off the render path.
#[allow(
  dead_code,
  reason = "a connected Home provider is not part of this port"
)]
pub(super) fn dither(art: &DynamicImage) -> Option<Arc<RenderImage>> {
  if art.width() == 0 || art.height() == 0 {
    return None;
  }
  let cover = art
    .resize_to_fill(WIDTH, WIDTH, FilterType::Triangle)
    .into_rgba8();
  Some(Arc::new(RenderImage::new([Frame::new(dots(&cover))])))
}

fn dots(cover: &RgbaImage) -> RgbaImage {
  let mut result = RgbaImage::from_pixel(WIDTH * SCALE, WIDTH * SCALE, Rgba([11, 11, 11, 255]));
  for row in 0..WIDTH / CELL {
    for column in 0..WIDTH / CELL {
      let x = column * CELL + CELL / 2;
      let y = row * CELL + CELL / 2;
      let [r, g, b, a] = cover.get_pixel(x, y).0;
      if a == 0 {
        continue;
      }
      let lum = (0.299 * r as f32 + 0.587 * g as f32 + 0.114 * b as f32) / 255.;
      let threshold = (BAYER[(row & 3) as usize][(column & 3) as usize] as f32 + 0.5) / 16.;
      if lum < 0.08 && lum <= threshold * 0.25 {
        continue;
      }
      let boost = if lum > threshold * 0.65 { 1. } else { 0.72 };
      let radius = (0.85 + lum * 1.4) * boost;
      let scale = SCALE as f32;
      let (cx, cy) = ((x as f32 + 0.5) * scale, (y as f32 + 0.5) * scale);
      let physical = radius * scale;
      let left = ((cx - physical - 1.).floor() as u32).min(result.width());
      let right = ((cx + physical + 1.).ceil() as u32).min(result.width());
      let top = ((cy - physical - 1.).floor() as u32).min(result.height());
      let bottom = ((cy + physical + 1.).ceil() as u32).min(result.height());
      for py in top..bottom {
        for px in left..right {
          let distance = (px as f32 + 0.5 - cx).hypot(py as f32 + 0.5 - cy);
          let amount = (physical + 0.5 - distance).clamp(0., 1.);
          let mix = |c: u8| (11. + (c as f32 - 11.) * amount).round() as u8;
          // RenderImage stores native BGRA bytes.
          result.put_pixel(px, py, Rgba([mix(b), mix(g), mix(r), 255]));
        }
      }
    }
  }
  result
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn dither_has_color_and_true_five_pixel_spacing() {
    let source = RgbaImage::from_pixel(WIDTH, WIDTH, Rgba([250, 35, 20, 255]));
    let out = dots(&source);
    assert_eq!(out.dimensions(), (350, 350));
    assert_eq!(out.get_pixel(4, 4).0, [20, 35, 250, 255]);
    assert_eq!(out.get_pixel(14, 4).0, [20, 35, 250, 255]);
    assert_eq!(out.get_pixel(10, 4).0, [11, 11, 11, 255]);
    assert!(dither(&DynamicImage::new_rgba8(0, 0)).is_none());
  }
}
