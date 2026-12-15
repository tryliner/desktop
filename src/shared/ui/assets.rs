use std::borrow::Cow;

use gpui::{AssetSource, Result, SharedString};

pub struct Assets;

pub(crate) const WAVE_FONT_BYTES: &[u8] =
  include_bytes!("../../../assets/fonts/RobotoFlex-Wave.ttf");

macro_rules! embedded_assets {
  ($($path:literal),* $(,)?) => {
    &[$(($path, include_bytes!(concat!("../../../assets/", $path)))),*]
  };
}

const EMBEDDED_ASSETS: &[(&str, &[u8])] = embedded_assets![
  "library/shuffle.svg",
  // Solar player glyphs: assets/settings/LICENSE-Solar and LICENSE-THIRD-PARTY.
  "player/equalizer-active.svg",
  "player/equalizer.svg",
  "player/open.svg",
  "player/pause.svg",
  "player/play.svg",
  "player/queue.svg",
  "queue/shuffle.svg",
  "queue/repeat.svg",
  "queue/trash.svg",
  // Mingcute, see assets/navigation/LICENSE.
  "queue/more.svg",
  "player/repeat-one.svg",
  "player/repeat.svg",
  "player/shuffle.svg",
  "player/speed-active.svg",
  "player/speed.svg",
  "mini_player/volume-muted.svg",
  "mini_player/volume-low.svg",
  "mini_player/volume-high.svg",
  "home/my-wave-backdrop-dark.png",
  "home/my-wave-backdrop-light.png",
  // Profile glyph attribution: assets/profile/LICENSE-MODULE-ICONS.
  "profile/module-lock.svg",
  "profile/module-album.svg",
  "profile/module-check.svg",
  "profile/module-headphone.svg",
  "profile/module-hidden.svg",
  "profile/module-mic.svg",
  "profile/module-music.svg",
  "profile/module-pin.svg",
  "profile/module-playlist.svg",
  "profile/module-time.svg",
  // Monochrome paths adapted from @mingcute/react 1.4.1 (assets/navigation/LICENSE).
  "home/play.svg",
  "home/pause.svg",
  "home/settings.svg",
  "home/check.svg",
  "settings/search.svg",
  "settings/account.svg",
  // Monochrome paths adapted from @mingcute/react 1.4.1 (assets/navigation/LICENSE).
  "settings/account-mail.svg",
  "settings/account-lock.svg",
  "settings/account-google.svg",
  "settings/account-linux.svg",
  "settings/account-cellphone.svg",
  "settings/account-exit.svg",
  "settings/playback.svg",
  "settings/shortcuts.svg",
  "settings/appearance.svg",
  "settings/overlay.svg",
  "settings/youtube.svg",
  "settings/youtube-play-circle.svg",
  "settings/youtube-user-question.svg",
  "settings/youtube-playlist-2.svg",
  "settings/youtube-exit.svg",
  "settings/discord.svg",
  "settings/storage.svg",
  "settings/about.svg",
  "settings/docs.svg",
  "settings/support.svg",
  "settings/close.svg",
  "settings/folder.svg",
  "settings/heart.svg",
  "settings/local.svg",
  "settings/shortcuts/ExternalLinkLine.svg",
  "settings/shortcuts/FastForwardLine.svg",
  "settings/shortcuts/FastRewindLine.svg",
  "settings/shortcuts/HeartLine.svg",
  "settings/shortcuts/MaximizeSquare.svg",
  "settings/shortcuts/PlaylistFill.svg",
  "settings/shortcuts/Search2Line.svg",
  "settings/shortcuts/SkipNext.svg",
  "settings/shortcuts/SkipPrevious.svg",
  "settings/shortcuts/VolumeCross.svg",
  "settings/shortcuts/VolumeLoud.svg",
  "settings/shortcuts/VolumeSmall.svg",
  "settings/shortcuts/Widget5.svg",
  "settings/shortcuts/Refresh1Line.svg",
  "brand/liner-mark.svg",
  "navigation/home.svg",
  "navigation/loading.svg",
  "navigation/search.svg",
  "navigation/search-line.svg",
  "navigation/clear.svg",
  "navigation/remove.svg",
  "navigation/all.svg",
  "navigation/songs.svg",
  "navigation/artists.svg",
  "navigation/albums.svg",
  "navigation/playlists.svg",
  "navigation/users.svg",
  "navigation/library.svg",
  "navigation/settings.svg",
  "navigation/back.svg",
  "navigation/forward.svg",
  "window/minimize.svg",
  "window/maximize.svg",
  "window/restore.svg",
  "window/close.svg",
  // Light cover renders of the stock artwork and palette from main (188cbe88).
  "library/likes-cover-light.png",
  "library/likes-cover-light-soft.png",
  "library/cached-songs-cover-light.png",
  "library/cached-songs-cover-light-soft.png",
  "library/local-files-cover-light.png",
  "library/local-files-cover-light-soft.png",
  "library/likes-cover.png",
  "library/cached-songs-cover.png",
  "library/local-files-cover.png",
  "library/likes-cover-soft.png",
  "library/cached-songs-cover-soft.png",
  "library/local-files-cover-soft.png",
  "settings/about-backdrop.svg",
  "settings/about-discord.svg",
  "settings/about-github.svg",
  "settings/about-refresh-1.svg",
  "settings/about-telegram.svg",
  "settings/about-world-2.svg",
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

#[cfg(test)]
mod tests {
  use std::collections::HashSet;

  use super::*;

  #[test]
  fn embedded_keys_are_unique_and_listed_in_order() {
    let all = Assets.list("").unwrap();
    assert_eq!(all.len(), all.iter().collect::<HashSet<_>>().len());
    let prefix = "profile/";
    let expected = all
      .iter()
      .filter(|name| name.starts_with(prefix))
      .cloned()
      .collect::<Vec<_>>();
    assert_eq!(Assets.list(prefix).unwrap(), expected);
    assert!(Assets.load("profile/module-lock.svg").unwrap().is_some());
    assert!(Assets.load("profile/unknown.svg").unwrap().is_none());
  }
}
