#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Tab {
  Account,
  Playback,
  Shortcuts,
  Appearance,
  Overlay,
  Youtube,
  Discord,
  Storage,
  About,
}

impl Tab {
  fn id(self) -> &'static str {
    match self {
      Self::Account => "account",
      Self::Playback => "playback",
      Self::Shortcuts => "shortcuts",
      Self::Appearance => "appearance",
      Self::Overlay => "overlay",
      Self::Youtube => "youtube",
      Self::Discord => "discord",
      Self::Storage => "storage",
      Self::About => "about",
    }
  }

  pub(super) fn header(self) -> (&'static str, &'static str) {
    match self {
      Self::Account => (
        "Account",
        "Your email, password and the devices signed in to Liner.",
      ),
      Self::Playback => (
        "Playback",
        "Queue behavior, click actions and audio output.",
      ),
      Self::Shortcuts => (
        "Shortcuts",
        "Customize global system-wide and player keyboard shortcuts.",
      ),
      Self::Appearance => ("Appearance", "Choose the overall appearance of the app."),
      Self::Overlay => (
        "Overlay",
        "Desktop overlay behavior, global shortcut and position settings.",
      ),
      Self::Youtube => (
        "YouTube",
        "Sign in to your YouTube account to prevent playback errors.",
      ),
      Self::Discord => (
        "Discord RPC",
        "Show what you're listening to on Discord with album art, artist badge and progress bar.",
      ),
      Self::Storage => (
        "Cache & Storage",
        "Storage breakdown, local cache analytics and media files.",
      ),
      Self::About => (
        "About",
        "Modern desktop music streaming player with syllable-synced lyrics",
      ),
    }
  }
}

#[derive(Clone, Copy)]
pub(super) enum Item {
  Page(Tab),
  Docs,
  Support,
}

impl Item {
  pub(super) fn tab(self) -> Option<Tab> {
    match self {
      Self::Page(tab) => Some(tab),
      Self::Docs | Self::Support => None,
    }
  }

  pub(super) fn id(self) -> &'static str {
    match self {
      Self::Page(tab) => tab.id(),
      Self::Docs => "docs",
      Self::Support => "support",
    }
  }

  pub(super) fn label(self) -> &'static str {
    match self {
      Self::Page(tab) => tab.header().0,
      Self::Docs => "Docs",
      Self::Support => "Support",
    }
  }

  pub(super) fn link(self) -> Option<&'static str> {
    match self {
      Self::Page(_) => None,
      Self::Docs => Some("https://github.com/tryliner/desktop/blob/main/README.md"),
      Self::Support => Some("https://discord.gg/liner"),
    }
  }
}

use Item::Page;

pub(super) const GROUPS: &[(&str, &[Item])] = &[
  ("Account", &[Page(Tab::Account)]),
  ("Player", &[Page(Tab::Playback), Page(Tab::Shortcuts)]),
  ("Interface", &[Page(Tab::Appearance), Page(Tab::Overlay)]),
  ("Integrations", &[Page(Tab::Youtube), Page(Tab::Discord)]),
  ("Application", &[Page(Tab::Storage), Page(Tab::About)]),
  ("Help", &[Item::Docs, Item::Support]),
];

pub(super) fn matches_tab(tab: Tab, query: &str) -> bool {
  let (label, description) = tab.header();
  query.is_empty()
    || label.to_ascii_lowercase().contains(query)
    || description.to_ascii_lowercase().contains(query)
    || match tab {
      Tab::Account => super::account::matches_query(query),
      Tab::Playback => super::playback::matches_query(query),
      Tab::Shortcuts => super::shortcuts::matches_query(query),
      Tab::Appearance => super::appearance::matches_query(query),
      Tab::Overlay => super::overlay::matches_query(query),
      Tab::Youtube => super::youtube::matches_query(query),
      Tab::Discord => super::discord::matches_query(query),
      Tab::Storage => super::storage::matches_query(query),
      Tab::About => super::about::matches_query(query),
    }
}

pub(super) fn search_target(current: Tab, query: &str) -> Tab {
  if matches_tab(current, query) {
    return current;
  }
  GROUPS
    .iter()
    .flat_map(|(_, group)| group.iter())
    .filter_map(|item| item.tab())
    .find(|&tab| matches_tab(tab, query))
    .unwrap_or(current)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn sidebar_keeps_its_order_and_stable_ui_ids() {
    let ids = GROUPS
      .iter()
      .flat_map(|(_, items)| items.iter().map(|item| item.id()));
    assert!(ids.eq([
      "account",
      "playback",
      "shortcuts",
      "appearance",
      "overlay",
      "youtube",
      "discord",
      "storage",
      "about",
      "docs",
      "support",
    ]));
    for (group, items) in GROUPS {
      for item in *items {
        assert_eq!(item.link().is_some(), *group == "Help");
        if let Some(tab) = item.tab() {
          assert_eq!(item.label(), tab.header().0);
          assert!(matches_tab(tab, &item.label().to_lowercase()));
        }
      }
    }
  }

  #[test]
  fn search_prefers_the_active_page_then_the_first_matching_group() {
    assert_eq!(search_target(Tab::Youtube, "account"), Tab::Youtube);
    assert_eq!(search_target(Tab::Storage, "account"), Tab::Account);
    assert_eq!(search_target(Tab::About, "skip"), Tab::Shortcuts);
    assert_eq!(search_target(Tab::About, "ask to sign in"), Tab::Youtube);
    assert_eq!(search_target(Tab::Overlay, "zzzzzz"), Tab::Overlay);
    assert_eq!(search_target(Tab::Overlay, ""), Tab::Overlay);
  }
}
