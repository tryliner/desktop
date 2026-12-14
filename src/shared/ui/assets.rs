use std::borrow::Cow;

use gpui::{AssetSource, Result, SharedString};

pub struct Assets;

const EMBEDDED_ASSETS: &[(&str, &[u8])] = &[
  (
    "brand/liner-mark.svg",
    include_bytes!("../../../assets/brand/liner-mark.svg"),
  ),
  (
    "navigation/home.svg",
    include_bytes!("../../../assets/navigation/home.svg"),
  ),
  (
    "navigation/loading.svg",
    include_bytes!("../../../assets/navigation/loading.svg"),
  ),
  (
    "navigation/search.svg",
    include_bytes!("../../../assets/navigation/search.svg"),
  ),
  (
    "navigation/search-line.svg",
    include_bytes!("../../../assets/navigation/search-line.svg"),
  ),
  (
    "navigation/clear.svg",
    include_bytes!("../../../assets/navigation/clear.svg"),
  ),
  (
    "navigation/remove.svg",
    include_bytes!("../../../assets/navigation/remove.svg"),
  ),
  (
    "navigation/all.svg",
    include_bytes!("../../../assets/navigation/all.svg"),
  ),
  (
    "navigation/songs.svg",
    include_bytes!("../../../assets/navigation/songs.svg"),
  ),
  (
    "navigation/artists.svg",
    include_bytes!("../../../assets/navigation/artists.svg"),
  ),
  (
    "navigation/albums.svg",
    include_bytes!("../../../assets/navigation/albums.svg"),
  ),
  (
    "navigation/playlists.svg",
    include_bytes!("../../../assets/navigation/playlists.svg"),
  ),
  (
    "navigation/users.svg",
    include_bytes!("../../../assets/navigation/users.svg"),
  ),
  (
    "navigation/library.svg",
    include_bytes!("../../../assets/navigation/library.svg"),
  ),
  (
    "navigation/settings.svg",
    include_bytes!("../../../assets/navigation/settings.svg"),
  ),
  (
    "navigation/back.svg",
    include_bytes!("../../../assets/navigation/back.svg"),
  ),
  (
    "navigation/forward.svg",
    include_bytes!("../../../assets/navigation/forward.svg"),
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
  (
    "library/likes-cover.png",
    include_bytes!("../../../assets/library/likes-cover.png"),
  ),
  (
    "library/cached-songs-cover.png",
    include_bytes!("../../../assets/library/cached-songs-cover.png"),
  ),
  (
    "library/local-files-cover.png",
    include_bytes!("../../../assets/library/local-files-cover.png"),
  ),
  (
    "library/likes-cover-soft.png",
    include_bytes!("../../../assets/library/likes-cover-soft.png"),
  ),
  (
    "library/cached-songs-cover-soft.png",
    include_bytes!("../../../assets/library/cached-songs-cover-soft.png"),
  ),
  (
    "library/local-files-cover-soft.png",
    include_bytes!("../../../assets/library/local-files-cover-soft.png"),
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
