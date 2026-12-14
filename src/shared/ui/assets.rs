use std::borrow::Cow;

use gpui::{AssetSource, Result, SharedString};

pub struct Assets;

const WINDOW_ICONS: [(&str, &[u8]); 4] = [
  (
    "window/minimize.svg",
    include_bytes!("../../../assets/window/minimize.svg"),
  ),
  (
    "window/maximize.svg",
    include_bytes!("../../../assets/window/maximize.svg"),
  ),
  (
    "window/restore.svg",
    include_bytes!("../../../assets/window/restore.svg"),
  ),
  (
    "window/close.svg",
    include_bytes!("../../../assets/window/close.svg"),
  ),
];

impl AssetSource for Assets {
  fn load(&self, path: &str) -> Result<Option<Cow<'static, [u8]>>> {
    Ok(
      WINDOW_ICONS
        .iter()
        .find(|(name, _)| *name == path)
        .map(|(_, data)| Cow::Borrowed(*data)),
    )
  }

  fn list(&self, path: &str) -> Result<Vec<SharedString>> {
    Ok(
      WINDOW_ICONS
        .iter()
        .filter(|(name, _)| name.starts_with(path))
        .map(|(name, _)| (*name).into())
        .collect(),
    )
  }
}
