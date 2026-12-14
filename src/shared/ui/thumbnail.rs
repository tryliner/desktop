use std::{future::Future, sync::Arc};

use gpui::{App, Asset, ImageSource, Img, Pixels, RenderImage, img};
use image::{Frame, ImageFormat, imageops::FilterType};

/// Resize the cover once at its physical display size so the renderer does not
/// have to minify the full cover every time it draws the sidebar.
pub fn thumbnail(path: &'static str, size: Pixels) -> Img {
  img(ImageSource::Custom(Arc::new(move |window, cx| {
    let edge = (f32::from(size) * window.scale_factor())
      .round()
      .clamp(1., 160.) as u32;
    window
      .use_asset::<Thumbnail>(&ThumbnailKey { path, edge }, cx)
      .flatten()
      .map(Ok)
  })))
}

struct Thumbnail;

#[derive(Clone, Hash, PartialEq, Eq)]
struct ThumbnailKey {
  path: &'static str,
  edge: u32,
}

impl Asset for Thumbnail {
  type Source = ThumbnailKey;
  type Output = Option<Arc<RenderImage>>;

  fn load(key: Self::Source, cx: &mut App) -> impl Future<Output = Self::Output> + Send + 'static {
    let assets = cx.asset_source().clone();
    async move {
      let bytes = assets.load(key.path).ok()??;
      let cover = image::load_from_memory_with_format(bytes.as_ref(), ImageFormat::Png).ok()?;
      let mut pixels = cover
        .resize_exact(key.edge, key.edge, FilterType::Lanczos3)
        .into_rgba8();
      // GPUI's RenderImage stores BGRA pixels.
      for pixel in pixels.pixels_mut() {
        pixel.0.swap(0, 2);
      }
      Some(Arc::new(RenderImage::new([Frame::new(pixels)])))
    }
  }
}
