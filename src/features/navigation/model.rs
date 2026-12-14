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

#[derive(Clone, Copy)]
pub enum NavigationAction {
  Open(Destination),
  Back,
  Forward,
  ToggleSettings,
  Dismiss,
}

pub struct Navigation {
  history: Vec<Destination>,
  index: usize,
  page_revision: usize,
  returning: bool,
  settings_open: bool,
}

impl Navigation {
  pub fn new(start: Destination) -> Self {
    Self {
      history: vec![start],
      index: 0,
      page_revision: 0,
      returning: false,
      settings_open: false,
    }
  }

  pub fn destination(&self) -> Destination {
    self.history[self.index]
  }

  pub fn settings_open(&self) -> bool {
    self.settings_open
  }

  pub fn page_revision(&self) -> usize {
    self.page_revision
  }

  pub fn is_returning(&self) -> bool {
    self.returning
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
    let before = self.destination();
    let changed = match action {
      NavigationAction::Open(destination) => {
        let changed = self.destination() != destination;
        if changed {
          self.history.truncate(self.index + 1);
          self.history.push(destination);
          self.index += 1;
        }
        std::mem::take(&mut self.settings_open) || changed
      }
      NavigationAction::Back if self.can_go_back() => {
        self.index -= 1;
        self.settings_open = false;
        true
      }
      NavigationAction::Forward if self.can_go_forward() => {
        self.index += 1;
        self.settings_open = false;
        true
      }
      NavigationAction::ToggleSettings => {
        self.settings_open = !self.settings_open;
        true
      }
      NavigationAction::Dismiss => std::mem::take(&mut self.settings_open),
      _ => false,
    };
    if self.destination() != before {
      self.page_revision = self.page_revision.wrapping_add(1);
      self.returning = matches!(action, NavigationAction::Back);
    }
    changed
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use NavigationAction::*;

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
    assert!(nav.apply(ToggleSettings));
    assert!(nav.settings_open());
    assert!(nav.apply(Open(Destination::Library)));
    assert!(!nav.settings_open());
    assert!(!nav.can_go_back());
    assert_eq!(nav.page_revision(), 0);
  }

  #[test]
  fn every_page_change_gets_its_own_animation_key() {
    let mut nav = Navigation::new(Destination::Home);
    nav.apply(Open(Destination::Library));
    let first_visit = nav.page_revision();
    assert!(!nav.is_returning());
    nav.apply(Back);
    assert!(nav.is_returning());
    nav.apply(Forward);
    assert!(!nav.is_returning());
    assert_eq!(nav.page_revision(), first_visit + 2);
    nav.apply(Open(Destination::Library));
    assert_eq!(nav.page_revision(), first_visit + 2);
  }
}
