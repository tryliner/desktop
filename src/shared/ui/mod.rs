mod assets;
mod thumbnail;

pub use assets::Assets;
pub use thumbnail::thumbnail;

use gpui::{Rgba, WindowAppearance, rgb, rgba};

pub const FRAME_INSET: f32 = 6.;
pub const SIDEBAR_WIDTH: f32 = 56.;

#[derive(Clone, Copy, PartialEq, Eq, Default)]
pub enum ThemePreference {
  #[default]
  System,
  Light,
  Dark,
}

impl ThemePreference {
  pub fn resolve(self, appearance: WindowAppearance) -> WindowAppearance {
    match self {
      Self::System => appearance,
      Self::Light => WindowAppearance::Light,
      Self::Dark => WindowAppearance::Dark,
    }
  }
}

pub struct WindowColors {
  pub canvas: Rgba,
  pub panel: Rgba,
  pub overlay: Rgba,
  pub foreground: Rgba,
  pub muted: Rgba,
  pub hover: Rgba,
  pub selected: Rgba,
  pub line: Rgba,
}

pub fn window_colors(appearance: WindowAppearance) -> WindowColors {
  match appearance {
    WindowAppearance::Dark | WindowAppearance::VibrantDark => WindowColors {
      canvas: rgb(0x000000),
      panel: rgb(0x0a0a0a),
      overlay: rgb(0x161618),
      foreground: rgb(0xffffff),
      muted: rgb(0x9b9ba0),
      hover: rgba(0xffffff10),
      selected: rgba(0xffffff1a),
      line: rgba(0xffffff24),
    },
    _ => WindowColors {
      canvas: rgb(0xe4e4e7),
      panel: rgb(0xf5f5f7),
      overlay: rgb(0xffffff),
      foreground: rgb(0x18181b),
      muted: rgb(0x68686e),
      hover: rgba(0x0000000f),
      selected: rgba(0x0000001a),
      line: rgba(0x00000024),
    },
  }
}

pub(crate) mod motion;
