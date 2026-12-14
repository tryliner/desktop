use std::borrow::Cow;

use gpui::{AssetSource, Result, SharedString};

pub struct Assets;

const EMBEDDED_ASSETS: [(&str, &[u8]); 5] = [
  (
    "brand/liner-mark.svg",
    include_bytes!("../../../assets/brand/liner-mark.svg"),
  ),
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
      EMBEDDED_ASSETS
        .iter()
        .find(|(name, _)| *name == path)
        .map(|(_, data)| Cow::Borrowed(*data)),
    )
  }

  fn list(&self, path: &str) -> Result<Vec<SharedString>> {
    Ok(
      EMBEDDED_ASSETS
        .iter()
        .filter(|(name, _)| name.starts_with(path))
        .map(|(name, _)| (*name).into())
        .collect(),
    )
  }
}
