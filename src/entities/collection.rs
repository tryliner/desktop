#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Artwork {
  pub asset: &'static str,
  pub soft: &'static str,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Collection {
  Liked,
  Cached,
  Local,
}

impl Collection {
  pub const ALL: [Self; 3] = [Self::Liked, Self::Cached, Self::Local];

  pub fn visible(show_cached: bool) -> impl Iterator<Item = Self> {
    Self::ALL
      .into_iter()
      .filter(move |kind| show_cached || *kind != Self::Cached)
  }

  pub fn title(self) -> &'static str {
    match self {
      Self::Liked => "Liked Songs",
      Self::Cached => "Cached songs",
      Self::Local => "On this device",
    }
  }

  pub fn cover(self) -> Artwork {
    self.themed_cover(true).0
  }

  // Stock cover colors are independent of the app accent.
  pub fn themed_cover(self, dark: bool) -> (Artwork, u32) {
    let (asset, soft, tint) = match (self, dark) {
      (Self::Liked, true) => (
        "library/likes-cover.png",
        "library/likes-cover-soft.png",
        0x423e80,
      ),
      (Self::Cached, true) => (
        "library/cached-songs-cover.png",
        "library/cached-songs-cover-soft.png",
        0x874732,
      ),
      (Self::Local, true) => (
        "library/local-files-cover.png",
        "library/local-files-cover-soft.png",
        0x355d64,
      ),
      (Self::Liked, false) => (
        "library/likes-cover-light.png",
        "library/likes-cover-light-soft.png",
        0x8274d2,
      ),
      (Self::Cached, false) => (
        "library/cached-songs-cover-light.png",
        "library/cached-songs-cover-light-soft.png",
        0xc47650,
      ),
      (Self::Local, false) => (
        "library/local-files-cover-light.png",
        "library/local-files-cover-light-soft.png",
        0x58a8ad,
      ),
    };
    (Artwork { asset, soft }, tint)
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::shared::ui::Assets;
  use gpui::AssetSource;

  #[test]
  fn hiding_cached_preserves_library_order() {
    assert!(Collection::visible(true).eq(Collection::ALL));
    assert!(Collection::visible(false).eq([Collection::Liked, Collection::Local]));
  }

  #[test]
  fn stock_covers_have_matching_embedded_transition_images() {
    for kind in Collection::ALL {
      for dark in [true, false] {
        let (art, _) = kind.themed_cover(dark);
        assert_eq!(art.soft, art.asset.replace(".png", "-soft.png"));
        for path in [art.asset, art.soft] {
          assert!(Assets.load(path).unwrap().is_some(), "{path}");
        }
      }
    }
  }
}
