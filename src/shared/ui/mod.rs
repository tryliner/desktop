mod assets;

pub use assets::Assets;

use gpui::{WindowAppearance, rgb};

pub fn window_colors(appearance: WindowAppearance) -> (gpui::Rgba, gpui::Rgba) {
  match appearance {
    WindowAppearance::Dark | WindowAppearance::VibrantDark => (rgb(0x18181b), rgb(0xffffff)),
    _ => (rgb(0xf5f5f7), rgb(0x18181b)),
  }
}
