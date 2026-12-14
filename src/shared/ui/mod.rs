mod assets;

pub use assets::Assets;

use gpui::{Rgba, WindowAppearance, rgb};

pub struct WindowColors {
  pub canvas: Rgba,
  pub panel: Rgba,
  pub foreground: Rgba,
}

pub fn window_colors(appearance: WindowAppearance) -> WindowColors {
  match appearance {
    WindowAppearance::Dark | WindowAppearance::VibrantDark => WindowColors {
      canvas: rgb(0x000000),
      panel: rgb(0x0a0a0a),
      foreground: rgb(0xffffff),
    },
    _ => WindowColors {
      canvas: rgb(0xe4e4e7),
      panel: rgb(0xf5f5f7),
      foreground: rgb(0x18181b),
    },
  }
}
