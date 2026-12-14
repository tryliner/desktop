use gpui::{App, Entity};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Destination {
  #[default]
  Home,
  Library,
  Collection(Collection),
}

impl Destination {
  pub fn title(self) -> &'static str {
    match self {
      Self::Home => "Home",
      Self::Library => "Library",
      Self::Collection(collection) => collection.title(),
    }
  }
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

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Overlay {
  Search,
  Settings,
}

#[derive(Clone, Copy)]
pub enum NavigationAction {
  Open(Destination),
  Back,
  Forward,
  Toggle(Overlay),
  Dismiss,
}

pub struct Navigation {
  history: Vec<Destination>,
  index: usize,
  page_revision: usize,
  overlay: Option<Overlay>,
}

impl Navigation {
  pub fn new(start: Destination) -> Self {
    Self {
      history: vec![start],
      index: 0,
      page_revision: 0,
      overlay: None,
    }
  }

  pub fn destination(&self) -> Destination {
    self.history[self.index]
  }

  pub fn overlay(&self) -> Option<Overlay> {
    self.overlay
  }

  pub fn page_revision(&self) -> usize {
    self.page_revision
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
        self.overlay.take().is_some() || changed
      }
      NavigationAction::Back if self.can_go_back() => {
        self.index -= 1;
        self.overlay = None;
        true
      }
      NavigationAction::Forward if self.can_go_forward() => {
        self.index += 1;
        self.overlay = None;
        true
      }
      NavigationAction::Toggle(overlay) => {
        self.overlay = if self.overlay == Some(overlay) {
          None
        } else {
          Some(overlay)
        };
        true
      }
      NavigationAction::Dismiss => self.overlay.take().is_some(),
      _ => false,
    };
    if self.destination() != before {
      self.page_revision = self.page_revision.wrapping_add(1);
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
  fn opening_the_current_destination_dismisses_the_overlay() {
    let mut nav = Navigation::new(Destination::Library);
    assert!(nav.apply(Toggle(Overlay::Search)));
    assert_eq!(nav.overlay(), Some(Overlay::Search));
    assert!(nav.apply(Open(Destination::Library)));
    assert_eq!(nav.overlay(), None);
    assert!(!nav.can_go_back());
    assert_eq!(nav.page_revision(), 0);
  }

  #[test]
  fn every_page_change_gets_its_own_animation_key() {
    let mut nav = Navigation::new(Destination::Home);
    nav.apply(Open(Destination::Library));
    let first_visit = nav.page_revision();
    nav.apply(Back);
    nav.apply(Forward);
    assert_eq!(nav.page_revision(), first_visit + 2);
    nav.apply(Open(Destination::Library));
    assert_eq!(nav.page_revision(), first_visit + 2);
  }
}
