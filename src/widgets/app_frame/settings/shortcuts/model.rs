//! Local preview only. No global bindings or player state are touched.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(super) enum Scope {
  Main,
  Overlay,
  Global,
}

impl Scope {
  pub(super) const ALL: [Self; 3] = [Self::Main, Self::Overlay, Self::Global];

  pub(super) fn label(self) -> &'static str {
    match self {
      Self::Main => "Main App",
      Self::Overlay => "Overlay",
      Self::Global => "Global",
    }
  }
}

pub(super) struct Row {
  pub scope: Scope,
  pub title: &'static str,
  pub description: &'static str,
  pub icon: &'static str,
  pub default: &'static str,
}

impl Row {
  pub(super) fn matches(&self, query: &str, value: &str) -> bool {
    [self.title, self.description, self.scope.label(), value]
      .iter()
      .any(|text| text.to_lowercase().contains(query))
  }
}

const PLAY_PAUSE: (&str, &str, &str) = (
  "Play / Pause",
  "Toggle audio playback.",
  "settings/playback.svg",
);
const NEXT_TRACK: (&str, &str, &str) = (
  "Next track",
  "Skip to the next song in the queue.",
  "settings/shortcuts/SkipNext.svg",
);
const PREV_TRACK: (&str, &str, &str) = (
  "Previous track",
  "Return to previous track or track start.",
  "settings/shortcuts/SkipPrevious.svg",
);
const SEEK_FORWARD: (&str, &str, &str) = (
  "Seek forward (+5s)",
  "Fast forward playback position by 5 seconds.",
  "settings/shortcuts/FastForwardLine.svg",
);
const SEEK_BACKWARD: (&str, &str, &str) = (
  "Seek backward (-5s)",
  "Rewind playback position by 5 seconds.",
  "settings/shortcuts/FastRewindLine.svg",
);
const VOLUME_UP: (&str, &str, &str) = (
  "Volume up",
  "Increase playback volume by 5%.",
  "settings/shortcuts/VolumeLoud.svg",
);
const VOLUME_DOWN: (&str, &str, &str) = (
  "Volume down",
  "Decrease playback volume by 5%.",
  "settings/shortcuts/VolumeSmall.svg",
);
const TOGGLE_MUTE: (&str, &str, &str) = (
  "Mute / Unmute",
  "Toggle audio mute state.",
  "settings/shortcuts/VolumeCross.svg",
);
const SEARCH: (&str, &str, &str) = (
  "Search music",
  "Quickly open the search dialog.",
  "settings/shortcuts/Search2Line.svg",
);
const TOGGLE_QUEUE: (&str, &str, &str) = (
  "Queue",
  "Open or close the playback queue panel.",
  "settings/shortcuts/PlaylistFill.svg",
);
const TOGGLE_FULLSCREEN: (&str, &str, &str) = (
  "Fullscreen / Player view",
  "Toggle immersive fullscreen player view.",
  "settings/shortcuts/MaximizeSquare.svg",
);
const LIKE_TRACK: (&str, &str, &str) = (
  "Like / Unlike",
  "Add or remove track from favorite tracks.",
  "settings/shortcuts/HeartLine.svg",
);
const FOCUS_MAIN_WINDOW: (&str, &str, &str) = (
  "Switch to main window",
  "Focus and bring the main application window to front.",
  "settings/shortcuts/ExternalLinkLine.svg",
);
const TOGGLE_OVERLAY: (&str, &str, &str) = (
  "Toggle miniplayer overlay",
  "Show or hide the floating desktop overlay from anywhere in the OS.",
  "settings/shortcuts/Widget5.svg",
);
const QUICK_LIKE_SONG: (&str, &str, &str) = (
  "Quick like current song",
  "Like or unlike current playing track system-wide without focusing the player.",
  "settings/heart.svg",
);
const SHOW_MAIN_WINDOW: (&str, &str, &str) = (
  "Show Liner",
  "Bring the main Liner window to the front from anywhere.",
  "settings/shortcuts/ExternalLinkLine.svg",
);

const fn row(
  scope: Scope,
  (title, description, icon): (&'static str, &'static str, &'static str),
  default: &'static str,
) -> Row {
  Row {
    scope,
    title,
    description,
    icon,
    default,
  }
}

use Scope::*;

pub(super) const ROWS: &[Row] = &[
  row(Main, PLAY_PAUSE, "Space"),
  row(Main, NEXT_TRACK, "Control+Right"),
  row(Main, PREV_TRACK, "Control+Left"),
  row(Main, SEEK_FORWARD, "Right"),
  row(Main, SEEK_BACKWARD, "Left"),
  row(Main, VOLUME_UP, "Up"),
  row(Main, VOLUME_DOWN, "Down"),
  row(Main, TOGGLE_MUTE, "M"),
  row(Main, SEARCH, "/"),
  row(Main, TOGGLE_QUEUE, "Q"),
  row(Main, TOGGLE_FULLSCREEN, "F"),
  row(Overlay, PLAY_PAUSE, "Space"),
  row(Overlay, NEXT_TRACK, "]"),
  row(Overlay, PREV_TRACK, "["),
  row(Overlay, LIKE_TRACK, "L"),
  row(Overlay, SEEK_FORWARD, "Right"),
  row(Overlay, SEEK_BACKWARD, "Left"),
  row(Overlay, VOLUME_UP, "Up"),
  row(Overlay, VOLUME_DOWN, "Down"),
  row(Overlay, FOCUS_MAIN_WINDOW, "F"),
  row(Global, TOGGLE_OVERLAY, "Alt+Shift+O"),
  row(Global, QUICK_LIKE_SONG, "Alt+Shift+L"),
  row(Global, PLAY_PAUSE, ""),
  row(Global, NEXT_TRACK, ""),
  row(Global, PREV_TRACK, ""),
  row(Global, SEEK_FORWARD, ""),
  row(Global, SEEK_BACKWARD, ""),
  row(Global, VOLUME_UP, ""),
  row(Global, VOLUME_DOWN, ""),
  row(Global, TOGGLE_MUTE, ""),
  row(Global, SHOW_MAIN_WINDOW, ""),
];

pub(super) fn overlay_index() -> usize {
  ROWS
    .iter()
    .position(|row| row.scope == Global && row.title == TOGGLE_OVERLAY.0)
    .unwrap()
}

pub(super) fn defaults() -> Vec<String> {
  ROWS.iter().map(|row| row.default.to_owned()).collect()
}

pub(super) fn key_name(raw: &str) -> Option<String> {
  let name = match raw {
    "space" | " " => "Space",
    "enter" | "return" => "Return",
    "slash" => "/",
    "tab" => "Tab",
    "backspace" => "Backspace",
    "delete" => "Delete",
    "insert" => "Insert",
    "home" => "Home",
    "end" => "End",
    "pageup" => "PageUp",
    "pagedown" => "PageDown",
    "left" => "Left",
    "right" => "Right",
    "up" => "Up",
    "down" => "Down",
    "+" => "Plus",
    key if key.starts_with('f') && key[1..].parse::<u8>().is_ok_and(|n| (1..=24).contains(&n)) => {
      return Some(key.to_uppercase());
    }
    key if key.len() == 1 && key.as_bytes()[0].is_ascii_graphic() => {
      return Some(key.to_uppercase());
    }
    _ => return None,
  };
  Some(name.into())
}

pub(super) fn candidate(
  index: usize,
  values: &[String],
  modifiers: &[&str],
  key: &str,
) -> Result<String, String> {
  let row = &ROWS[index];
  if modifiers.is_empty() && row.scope == Global {
    if row.default.is_empty() && matches!(key, "Backspace" | "Delete") {
      return Ok(String::new());
    }
    if !key
      .strip_prefix('F')
      .is_some_and(|s| s.parse::<u8>().is_ok_and(|n| (1..=24).contains(&n)))
    {
      return Err("Global shortcuts require Ctrl, Alt, or Shift".into());
    }
  }
  let chord = modifiers
    .iter()
    .copied()
    .chain([key])
    .collect::<Vec<_>>()
    .join("+");
  if let Some((_, other)) = ROWS
    .iter()
    .enumerate()
    .find(|(i, r)| *i != index && r.scope == row.scope && values[*i].eq_ignore_ascii_case(&chord))
  {
    return Err(format!("Already used by \"{}\"", other.title));
  }
  Ok(chord)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn reference_scope_counts_and_defaults() {
    assert_eq!(
      Scope::ALL.map(|s| ROWS.iter().filter(|r| r.scope == s).count()),
      [11, 9, 11]
    );
    assert_eq!(defaults()[overlay_index()], "Alt+Shift+O");
    assert_eq!(ROWS.iter().filter(|r| r.default.is_empty()).count(), 9);
    assert!(
      ROWS
        .iter()
        .all(|r| r.icon.ends_with(".svg") && r.matches(&r.scope.label().to_lowercase(), r.default))
    );
    assert_eq!(
      ROWS
        .iter()
        .filter(|r| r.matches("control+right", r.default))
        .count(),
      1
    );
    assert_eq!(
      ROWS
        .iter()
        .filter(|r| r.matches("rewind", r.default))
        .count(),
      3
    );
  }

  #[test]
  fn conflicts_are_scoped_and_allow_the_same_binding() {
    let v = defaults();
    assert!(
      candidate(0, &v, &["Control"], "Right")
        .unwrap_err()
        .contains("Next track")
    );
    assert_eq!(
      candidate(1, &v, &["Control"], "Right").unwrap(),
      "Control+Right"
    );
    assert_eq!(
      candidate(11, &v, &["Control"], "Right").unwrap(),
      "Control+Right"
    );
  }

  #[test]
  fn global_validation_and_clearing() {
    let v = defaults();
    let index = overlay_index();
    assert!(candidate(index, &v, &[], "F").is_err());
    assert!(candidate(index, &v, &[], "Delete").is_err());
    assert_eq!(candidate(index + 2, &v, &[], "Backspace").unwrap(), "");
    assert_eq!(candidate(index, &v, &[], "F10").unwrap(), "F10");
    assert!(candidate(index, &v, &["Alt", "Shift"], "L").is_err());
    assert_eq!(key_name("slash").as_deref(), Some("/"));
    assert_eq!(key_name("control"), None);
  }
}
