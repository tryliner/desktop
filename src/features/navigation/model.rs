use gpui::{App, Entity};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Destination {
  #[default]
  Home,
  Library,
  Collection(Collection),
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

  pub fn cover(self) -> &'static str {
    match self {
      Self::Liked => "library/likes-cover.png",
      Self::Cached => "library/cached-songs-cover.png",
      Self::Local => "library/local-files-cover.png",
    }
  }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Overlay {
  Search,
  Settings,
  Profile,
}

#[derive(Clone, Copy)]
pub enum NavigationAction {
  Open(Destination),
  Back,
  Forward,
  Toggle(Overlay),
  OpenProfile,
  Dismiss,
}

pub struct Navigation {
  history: Vec<Destination>,
  index: usize,
  overlay: Option<Overlay>,
  profile_from_settings: bool,
}

impl Navigation {
  pub fn new(start: Destination) -> Self {
    Self {
      history: vec![start],
      index: 0,
      overlay: None,
      profile_from_settings: false,
    }
  }

  pub fn destination(&self) -> Destination {
    self.history[self.index]
  }

  pub fn overlay(&self) -> Option<Overlay> {
    self.overlay
  }

  pub fn can_go_back(&self) -> bool {
    self.index > 0
  }

  pub fn can_go_forward(&self) -> bool {
    self.index + 1 < self.history.len()
  }

  pub fn send(entity: &Entity<Self>, action: NavigationAction, cx: &mut App) {
    entity.update(cx, |navigation, cx| {
      if navigation.apply(action) {
        cx.notify();
      }
    });
  }

  fn apply(&mut self, action: NavigationAction) -> bool {
    match action {
      NavigationAction::Open(destination) => {
        self.profile_from_settings = false;
        let changed = self.destination() != destination;
        if changed {
          self.history.truncate(self.index + 1);
          self.history.push(destination);
          self.index += 1;
        }
        self.overlay.take().is_some() || changed
      }
      NavigationAction::Back if self.can_go_back() => {
        self.profile_from_settings = false;
        self.index -= 1;
        self.overlay = None;
        true
      }
      NavigationAction::Forward if self.can_go_forward() => {
        self.profile_from_settings = false;
        self.index += 1;
        self.overlay = None;
        true
      }
      NavigationAction::Toggle(overlay) => {
        self.profile_from_settings = false;
        self.overlay = (self.overlay != Some(overlay)).then_some(overlay);
        true
      }
      NavigationAction::OpenProfile if self.overlay != Some(Overlay::Profile) => {
        self.profile_from_settings = self.overlay == Some(Overlay::Settings);
        self.overlay = Some(Overlay::Profile);
        true
      }
      NavigationAction::Dismiss
        if self.profile_from_settings && self.overlay == Some(Overlay::Profile) =>
      {
        self.profile_from_settings = false;
        self.overlay = Some(Overlay::Settings);
        true
      }
      NavigationAction::Dismiss => self.overlay.take().is_some(),
      _ => false,
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use NavigationAction::*;

  #[test]
  fn account_profile_dismisses_back_to_settings_without_affecting_history() {
    let mut nav = Navigation::new(Destination::Library);
    nav.apply(Toggle(Overlay::Settings));
    assert!(nav.apply(OpenProfile));
    assert!(!nav.apply(OpenProfile));
    assert!(!nav.apply(Back));
    assert_eq!(nav.overlay(), Some(Overlay::Profile));
    assert!(nav.apply(Dismiss));
    assert_eq!(nav.overlay(), Some(Overlay::Settings));
    assert!(nav.apply(Dismiss));
    assert_eq!(nav.overlay(), None);
    assert_eq!(nav.destination(), Destination::Library);
    assert!(!nav.can_go_back());
  }

  #[test]
  fn history_does_not_duplicate_destinations_and_replaces_the_forward_path() {
    let mut nav = Navigation::new(Destination::Home);
    assert!(!nav.apply(Back));
    assert!(nav.apply(Open(Destination::Library)));
    assert!(!nav.apply(Open(Destination::Library)));
    assert!(nav.apply(Back));
    assert_eq!(nav.destination(), Destination::Home);
    assert!(nav.apply(Forward));
    assert_eq!(nav.destination(), Destination::Library);
    assert!(nav.apply(Back));
    assert!(nav.apply(Open(Destination::Collection(Collection::Liked))));
    assert!(!nav.can_go_forward());
  }

  #[test]
  fn opening_the_current_destination_dismisses_settings() {
    let mut nav = Navigation::new(Destination::Library);
    assert!(nav.apply(Toggle(Overlay::Settings)));
    assert_eq!(nav.overlay(), Some(Overlay::Settings));
    assert!(nav.apply(Open(Destination::Library)));
    assert_eq!(nav.overlay(), None);
    assert!(!nav.can_go_back());
    assert_eq!(nav.destination(), Destination::Library);
  }

  #[test]
  fn search_and_settings_are_mutually_exclusive_and_keep_route_history() {
    let mut nav = Navigation::new(Destination::Library);
    nav.apply(Toggle(Overlay::Search));
    assert_eq!(nav.overlay(), Some(Overlay::Search));
    nav.apply(Toggle(Overlay::Settings));
    assert_eq!(nav.overlay(), Some(Overlay::Settings));
    nav.apply(Toggle(Overlay::Search));
    nav.apply(Toggle(Overlay::Search));
    assert_eq!(nav.overlay(), None);
    assert!(!nav.can_go_back());
  }
}
