mod assets;
mod spinner;
mod thumbnail;

pub use assets::Assets;
pub use spinner::spinner;
pub use thumbnail::thumbnail;

use std::borrow::Cow;

use gpui::{App, Rgba, WindowAppearance, rgb, rgba};

pub const FRAME_INSET: f32 = 6.;
pub const SIDEBAR_WIDTH: f32 = 56.;
pub const WAVE_FONT_FAMILY: &str = "Roboto Flex Wave";

pub fn register_fonts(cx: &mut App) {
  let _ = cx.text_system().add_fonts(vec![
    Cow::Borrowed(assets::WAVE_FONT_BYTES),
    Cow::Borrowed(include_bytes!(
      "../../../assets/fonts/RobotoFlex-HomeLead.ttf"
    )),
    Cow::Borrowed(include_bytes!(
      "../../../assets/fonts/RobotoFlex-HomeAccent.ttf"
    )),
    Cow::Borrowed(include_bytes!(
      "../../../assets/fonts/RobotoFlex-MixLabel.ttf"
    )),
    Cow::Borrowed(include_bytes!(
      "../../../assets/fonts/RobotoFlex-MixNumber.ttf"
    )),
  ]);
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct AccentTones {
  pub fill: Rgba,
  pub text: Rgba,
  pub ink: Rgba,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct PageContext {
  pub show_cached: bool,
  pub appearance: WindowAppearance,
  pub accent: AccentTones,
}

impl PageContext {
  pub fn dark(self) -> bool {
    matches!(
      self.appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    )
  }
}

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
  pub foreground: Rgba,
  pub hover: Rgba,
  pub selected: Rgba,
  pub line: Rgba,
}

pub fn window_colors(appearance: WindowAppearance) -> WindowColors {
  match appearance {
    WindowAppearance::Dark | WindowAppearance::VibrantDark => WindowColors {
      canvas: rgb(0x000000),
      panel: rgb(0x0a0a0a),
      foreground: rgb(0xffffff),
      hover: rgba(0xffffff10),
      selected: rgba(0xffffff1a),
      line: rgba(0xffffff24),
    },
    _ => WindowColors {
      canvas: rgb(0xe4e4e7),
      panel: rgb(0xf5f5f7),
      foreground: rgb(0x18181b),
      hover: rgba(0x0000000f),
      selected: rgba(0x0000001a),
      line: rgba(0x00000024),
    },
  }
}
