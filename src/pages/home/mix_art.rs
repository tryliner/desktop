//! CPU-side preparation of Main's five-pixel Bayer mix art. The caller
//! supplies already-decoded artwork; this does not read files or fetch URLs.
use std::sync::Arc;

use gpui::{RenderImage, Rgba as Tint};
use image::{DynamicImage, Frame, Rgba, RgbaImage, imageops::FilterType};

const WIDTH: u32 = 175;
const CELL: u32 = 5;
const BAYER: [[u8; 4]; 4] = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

#[derive(Clone)]
pub(crate) struct Cover {
  standard: Arc<RenderImage>,
  scaled: [(f32, Arc<RenderImage>); 4],
}

impl Cover {
  pub(super) fn at_scale(&self, scale: f32) -> Arc<RenderImage> {
    self
      .scaled
      .iter()
      .find(|(dpr, _)| (scale - dpr).abs() < 0.001)
      .map(|(_, image)| image)
      .unwrap_or(if scale <= 1. {
        &self.standard
      } else {
        &self.scaled[3].1
      })
      .clone()
  }
}

/// Prepare cached GPUI textures off the render path.
#[allow(
  dead_code,
  reason = "a connected Home provider is not part of this port"
)]
pub(super) fn dither(art: &DynamicImage, tint: Tint) -> Option<Cover> {
  if art.width() == 0 || art.height() == 0 {
    return None;
  }
  let cover = art
    .resize_to_fill(WIDTH, WIDTH, FilterType::Triangle)
    .into_rgba8();
  let raster = |scale| {
    let mut image = dots(&cover, scale);
    shade(&mut image, tint);
    Arc::new(RenderImage::new([Frame::new(image)]))
  };
  Some(Cover {
    standard: raster(1.),
    scaled: [1.25, 1.5, 1.75, 2.].map(|dpr| (dpr, raster(dpr))),
  })
}

fn shade(image: &mut RgbaImage, tint: Tint) {
  let width = image.width() as f32;
  // CSS uses premultiplied sRGB for these legacy rgb()/rgba() stops.
  // Opaque decoded art lets us composite this once, without the GPU
  // layer's linear-light blending changing the colors or adding noise.
  for (x, y, pixel) in image.enumerate_pixels_mut() {
    let t = (width + x as f32 - y as f32) / (2. * width);
    let from = (1. - t) * tint.a;
    let to = 0.2 * t;
    for (dst, src) in pixel.0[..3].iter_mut().zip([tint.b, tint.g, tint.r]) {
      *dst = (255. * src * from + f32::from(*dst) * (1. - from - to)).round() as u8;
    }
  }
}

fn dots(cover: &RgbaImage, scale: f32) -> RgbaImage {
  let dim = (WIDTH as f32 * scale).round() as u32;
  let mut result = RgbaImage::from_pixel(dim, dim, Rgba([11, 11, 11, 255]));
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
      let (cx, cy) = ((x as f32 + 0.5) * scale, (y as f32 + 0.5) * scale);
      let physical = radius * scale;
      let left = ((cx - physical - 1.).floor() as u32).min(result.width());
      let right = ((cx + physical + 1.).ceil() as u32).min(result.width());
      let top = ((cy - physical - 1.).floor() as u32).min(result.height());
      let bottom = ((cy + physical + 1.).ceil() as u32).min(result.height());
      for py in top..bottom {
        for px in left..right {
          // Integrate the area of the circle inside the pixel, rather
          // than feathering its centre with a linear distance ramp.
          const SAMPLES: u32 = 8;
          let dx = px as f32 + 0.5 - cx;
          let dy = py as f32 + 0.5 - cy;
          let distance = dx.hypot(dy);
          let amount = if distance <= physical - std::f32::consts::FRAC_1_SQRT_2 {
            1.
          } else if distance >= physical + std::f32::consts::FRAC_1_SQRT_2 {
            continue;
          } else {
            let mut inside = 0;
            for sy in 0..SAMPLES {
              let y = dy + (sy as f32 + 0.5) / SAMPLES as f32 - 0.5;
              for sx in 0..SAMPLES {
                let x = dx + (sx as f32 + 0.5) / SAMPLES as f32 - 0.5;
                inside += u32::from(x * x + y * y <= physical * physical);
              }
            }
            inside as f32 / (SAMPLES * SAMPLES) as f32
          };
          let [db, dg, dr, _] = result.get_pixel(px, py).0;
          let mix =
            |src: u8, dst: u8| (dst as f32 + (src as f32 - dst as f32) * amount).round() as u8;
          // RenderImage stores native BGRA bytes.
          result.put_pixel(px, py, Rgba([mix(b, db), mix(g, dg), mix(r, dr), 255]));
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
  fn shade_runs_from_bottom_left_to_top_right_in_srgb() {
    let mut image = RgbaImage::from_pixel(175, 175, Rgba([11, 11, 11, 255]));
    shade(&mut image, gpui::rgb(0x2b2358));
    assert_eq!(image.get_pixel(85, 85).0, [48, 22, 26, 255]);
    assert!(image.get_pixel(5, 170).0[0] > image.get_pixel(170, 5).0[0]);
  }

  #[test]
  fn reference_gradient_matches_chromium_within_one_channel_step() {
    // Interior background samples from the Main fixture's art-only
    // screenshot after accounting for its fractional top edge.
    let mut image = RgbaImage::from_pixel(175, 175, Rgba([11, 11, 11, 255]));
    shade(&mut image, gpui::rgb(0x2b2358));
    for (x, y, expected) in [
      (15, 35, [52, 22, 27, 255]),
      (35, 15, [43, 19, 23, 255]),
      (35, 135, [70, 28, 35, 255]),
      (135, 35, [25, 13, 15, 255]),
      (115, 115, [48, 21, 25, 255]),
      (15, 145, [78, 31, 38, 255]),
    ] {
      for (actual, expected) in image.get_pixel(x, y).0.into_iter().zip(expected) {
        assert!(actual.abs_diff(expected) <= 1, "at ({x}, {y})");
      }
    }
  }

  #[test]
  fn dither_has_color_and_true_five_pixel_spacing() {
    let source = RgbaImage::from_pixel(WIDTH, WIDTH, Rgba([250, 35, 20, 255]));
    let out = dots(&source, 2.);
    assert_eq!(out.dimensions(), (350, 350));
    assert_eq!(out.get_pixel(4, 4).0, [20, 35, 250, 255]);
    assert_eq!(out.get_pixel(14, 4).0, [20, 35, 250, 255]);
    assert_eq!(out.get_pixel(10, 4).0, [11, 11, 11, 255]);
    let standard = dots(&source, 1.);
    assert_eq!(standard.dimensions(), (175, 175));
    assert_eq!(standard.get_pixel(2, 2), standard.get_pixel(7, 2));
    assert!(dither(&DynamicImage::new_rgba8(0, 0), gpui::rgb(0)).is_none());
  }
}
