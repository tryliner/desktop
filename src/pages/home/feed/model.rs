use std::{rc::Rc, sync::Arc};

use gpui::{App, RenderImage, Rgba, SharedString, Window};

pub(crate) type Activate = Rc<dyn Fn(&mut Window, &mut App)>;

#[derive(Clone, Default)]
pub(crate) enum Feed {
  /// No configured source: leave the local My Wave surface accessible.
  #[default]
  Unavailable,
  #[allow(
    dead_code,
    reason = "a connected Home provider is not part of this port"
  )]
  Loading,
  Ready(Rc<Sections>),
  #[allow(
    dead_code,
    reason = "a connected Home provider is not part of this port"
  )]
  Failed(Option<Activate>),
}

#[derive(Clone, Default)]
pub(crate) struct Sections {
  pub mixes: Vec<Mix>,
  pub mixes_pending: bool,
  pub popular_albums: Vec<Card>,
  pub listening_now: Vec<Card>,
  pub recently_played: Vec<Card>,
  pub popular_tracks: Vec<Card>,
  pub most_saved: Vec<Card>,
  pub retry: Option<Activate>,
}

#[derive(Clone)]
pub(crate) struct Card {
  pub id: SharedString,
  pub title: SharedString,
  pub subtitle: SharedString,
  pub art: Option<Arc<RenderImage>>,
  pub explicit: bool,
  pub duration_ms: Option<u64>,
  /// Actions are supplied only for entities the current app can actually open/play.
  pub activate: Option<Activate>,
}

#[derive(Clone)]
pub(crate) struct Mix {
  pub card: Card,
  /// Precomputed cover and palette; no media IO during paint.
  pub cover: Option<super::super::mix_art::Cover>,
  pub tint: Rgba,
  pub mark: Rgba,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Lane {
  Mixes,
  PopularAlbums,
  ListeningNow,
  RecentlyPlayed,
  PopularTracks,
  MostSaved,
}

impl Lane {
  pub(super) const ORDER: [Self; 6] = [
    Self::Mixes,
    Self::PopularAlbums,
    Self::ListeningNow,
    Self::RecentlyPlayed,
    Self::PopularTracks,
    Self::MostSaved,
  ];

  pub(super) fn title(self) -> &'static str {
    match self {
      Self::Mixes => "Your Mixes",
      Self::PopularAlbums => "Top Albums",
      Self::ListeningNow => "Listening right now",
      Self::RecentlyPlayed => "Jump back in",
      Self::PopularTracks => "Most listened of all time",
      Self::MostSaved => "Most saved",
    }
  }

  pub(super) fn cards(self, sections: &Sections) -> &[Card] {
    match self {
      Self::Mixes => &[],
      Self::PopularAlbums => &sections.popular_albums,
      Self::ListeningNow => &sections.listening_now,
      Self::RecentlyPlayed => &sections.recently_played,
      Self::PopularTracks => &sections.popular_tracks,
      Self::MostSaved => &sections.most_saved,
    }
  }

  pub(super) fn available(self, sections: &Sections) -> bool {
    if self == Self::Mixes {
      sections.mixes_pending || !sections.mixes.is_empty()
    } else {
      !self.cards(sections).is_empty()
    }
  }

  pub(super) fn gap(self, s: &Sections) -> f32 {
    let mixes = Self::Mixes.available(s);
    match self {
      Self::Mixes => 22.,
      Self::PopularAlbums if !mixes => 14.,
      Self::ListeningNow if !mixes && s.popular_albums.is_empty() => 14.,
      _ => 22.,
    }
  }
}

pub(in crate::pages::home) enum Layout<'a> {
  Offline,
  Skeleton,
  Empty(Option<&'a Activate>),
  Populated(&'a Sections),
}

impl Feed {
  pub(in crate::pages::home) fn layout(&self) -> Layout<'_> {
    match self {
      Self::Unavailable => Layout::Offline,
      Self::Loading => Layout::Skeleton,
      Self::Failed(retry) => Layout::Empty(retry.as_ref()),
      Self::Ready(s) if Lane::ORDER.iter().any(|lane| lane.available(s)) => Layout::Populated(s),
      Self::Ready(s) => Layout::Empty(s.retry.as_ref()),
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  fn card() -> Card {
    Card {
      id: "x".into(),
      title: "One".into(),
      subtitle: "Artist".into(),
      art: None,
      explicit: false,
      duration_ms: None,
      activate: None,
    }
  }

  #[test]
  fn matches_main_order_and_conditional_spacing() {
    let mut s = Sections::default();
    assert!(matches!(
      Feed::Ready(Rc::new(s.clone())).layout(),
      Layout::Empty(None)
    ));
    assert_eq!(Lane::PopularAlbums.gap(&s), 14.);
    assert_eq!(Lane::ListeningNow.gap(&s), 14.);
    s.popular_albums.push(card());
    assert_eq!(Lane::ListeningNow.gap(&s), 22.);
    s.mixes_pending = true;
    assert_eq!(Lane::PopularAlbums.gap(&s), 22.);
    assert_eq!(
      Lane::ORDER
        .iter()
        .filter(|lane| lane.available(&s))
        .copied()
        .collect::<Vec<_>>(),
      [Lane::Mixes, Lane::PopularAlbums]
    );
    assert!(matches!(
      Feed::Ready(Rc::new(s)).layout(),
      Layout::Populated(_)
    ));
    assert!(matches!(Feed::Unavailable.layout(), Layout::Offline));
    assert!(matches!(Feed::Loading.layout(), Layout::Skeleton));
    assert!(matches!(Feed::Failed(None).layout(), Layout::Empty(None)));
  }
}
