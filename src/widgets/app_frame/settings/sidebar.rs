use std::time::{Duration, Instant};

use gpui::{Context, Div, FontWeight, Role, WeakEntity, Window, div, prelude::*, px};
use gpui_base::{
  input::Input,
  motion::{Easing, spring},
};

use super::{Screen, Settings, Tab};
use crate::shared::motion::{ControlMotion, color_transition, physics_spring};

type Item = (&'static str, &'static str);
const GROUPS: &[(&str, &[Item])] = &[
  ("Account", &[("account", "Account")]),
  (
    "Player",
    &[("playback", "Playback"), ("shortcuts", "Shortcuts")],
  ),
  (
    "Interface",
    &[("appearance", "Appearance"), ("overlay", "Overlay")],
  ),
  (
    "Integrations",
    &[("youtube", "YouTube"), ("discord", "Discord RPC")],
  ),
  (
    "Application",
    &[("storage", "Cache & Storage"), ("about", "About")],
  ),
  ("Help", &[("docs", "Docs"), ("support", "Support")]),
];

fn tab_for(id: &str) -> Option<Tab> {
  match id {
    "account" => Some(Tab::Account),
    "playback" => Some(Tab::Playback),
    "shortcuts" => Some(Tab::Shortcuts),
    "appearance" => Some(Tab::Appearance),
    "overlay" => Some(Tab::Overlay),
    "youtube" => Some(Tab::Youtube),
    "discord" => Some(Tab::Discord),
    "storage" => Some(Tab::Storage),
    "about" => Some(Tab::About),
    _ => None,
  }
}

fn matches_tab(tab: Tab, query: &str) -> bool {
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

fn search_target(current: Tab, query: &str) -> Tab {
  if matches_tab(current, query) {
    return current;
  }
  GROUPS
    .iter()
    .flat_map(|(_, group)| group.iter())
    .filter_map(|(id, _)| tab_for(id))
    .find(|&tab| matches_tab(tab, query))
    .unwrap_or(current)
}

// A wheel event in the content pane invalidates Settings, not the navigation.
// Let GPUI reuse its layout and paint while keeping input, scrolling and
// motion frame requests attached to their own reactive boundary.
pub(super) struct Sidebar(pub(super) WeakEntity<Settings>);

impl Render for Sidebar {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    self
      .0
      .update(cx, |settings, cx| {
        let query = settings.input.read(cx).value().trim().to_lowercase();
        settings.sidebar_scroll.sample(window, cx);
        settings.sidebar(&query, window, cx)
      })
      .unwrap_or_else(|_| div())
  }
}

impl Settings {
  // Selection, query and hover are owned by Settings. GPUI tracks changes
  // to the sidebar's inherited text color, bounds and child views itself.
  pub(super) fn invalidate_sidebar(&self, cx: &mut Context<Self>) {
    self.sidebar.update(cx, |_, cx| cx.notify());
  }

  pub(super) fn select(&mut self, tab: Tab, cx: &mut Context<Self>) {
    self.invalidate_sidebar(cx);
    if !matches!(self.screen, Screen::Main) {
      return;
    }
    if self.tab != tab {
      self.tab = tab;
      self.clear_interactions();
      if tab == Tab::Storage {
        self.refresh(cx);
      } else {
        self.scan = None;
      }
      self.opened_at = Instant::now();
      self.user_interacted = false;
      self.scroll.reset();
    }
    self.armed = None;
    self.disarm = None;
    self.hovered_pill = None;
    self.hover_intent = None;
    cx.notify();
  }

  pub(super) fn search_changed(&mut self, cx: &mut Context<Self>) {
    let query = self.input.read(cx).value().trim().to_lowercase();
    self.pressed_toggle = None;
    self.shortcut_editor.cancel();
    self.menu = Default::default();
    self.appearance_preview.dismiss();
    self.account_dialog.dismiss();
    self.sidebar_scroll.reset();
    self.scroll.reset();
    self.select(search_target(self.tab, &query), cx);
  }

  pub(super) fn sidebar(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let (column, c) = self.theme_label("settings-sidebar");
    let search = div()
      .flex()
      .items_center()
      .mx(px(12.))
      .my(px(12.))
      .gap(px(8.))
      .px(px(13.))
      .h(px(36.))
      .flex_shrink_0()
      .bg(c.fill)
      .rounded(px(12.))
      .cursor_text()
      .on_mouse_down(
        gpui::MouseButton::Left,
        cx.listener(|view, _, window, cx| {
          view.input.update(cx, |input, cx| input.focus(window, cx));
        }),
      )
      .child(
        self
          .wave_icon("settings/search.svg", c.muted, |p| p.muted)
          .size(px(14.)),
      )
      .child(
        div()
          .flex_1()
          .min_w_0()
          .h(px(20.))
          .child(Input::new(&self.input)),
      )
      .when(!self.input.read(cx).value().is_empty(), |bar| {
        bar.child(
          div()
            .id("reset-settings-search")
            .pointer_motion(window, cx)
            .role(Role::Button)
            .aria_label("Clear search")
            .cursor_pointer()
            .on_click(cx.listener(|view, _, window, cx| {
              view
                .input
                .update(cx, |input, cx| input.set_value("", window, cx));
              view.search_changed(cx);
            }))
            .child(
              self
                .wave_icon("navigation/clear.svg", c.muted, |p| p.muted)
                .size(px(15.)),
            ),
        )
      });

    let group_gap = window.pixel_snap(px(18.));
    let header_h = window.pixel_snap(px(22.));
    let item_h = window.pixel_snap(px(32.));
    let item_gap = window.pixel_snap(px(1.));
    let empty_h = window.pixel_snap(px(20.));

    let mut sections = Vec::new();
    let mut cursor_y = px(0.);
    let mut active_y = None;
    let mut found = false;

    for &(group, items) in GROUPS {
      let visible: Vec<Item> = items
        .iter()
        .copied()
        .filter(|&(id, _)| tab_for(id).is_none_or(|tab| matches_tab(tab, query)))
        .collect();
      if visible.is_empty() {
        continue;
      }
      if group == "Help" && !found {
        if !sections.is_empty() {
          cursor_y += group_gap;
        }
        sections.push(
          div()
            .h(empty_h)
            .text_size(px(12.))
            .px(px(8.))
            .text_color(c.muted)
            .child("No results found"),
        );
        cursor_y += empty_h;
      }
      if !sections.is_empty() {
        cursor_y += group_gap;
      }
      let (heading, group_colors) = self.theme_label(group);
      let mut section = div().flex().flex_col().flex_shrink_0().gap(item_gap).child(
        heading
          .h(header_h)
          .px(px(9.))
          .pb(px(6.))
          .text_size(px(12.))
          .line_height(px(16.))
          .font_weight(FontWeight::MEDIUM)
          .text_color(group_colors.muted)
          .child(self.opening_label(group)),
      );
      cursor_y += header_h;

      for &(id, label) in &visible {
        cursor_y += item_gap;
        let tab = tab_for(id);
        let selected = tab == Some(self.tab);
        if selected {
          active_y = Some(cursor_y);
        }
        let link = match id {
          "docs" => Some("https://github.com/tryliner/desktop/blob/main/README.md"),
          "support" => Some("https://discord.gg/liner"),
          _ => None,
        };
        let enabled = tab.is_some() || link.is_some();
        let hovered = enabled && self.hovered_nav == Some(id);
        let text_fg = color_transition(
          ("nav-fg", id),
          if selected || hovered {
            c.primary
          } else {
            c.secondary
          },
          Duration::from_millis(150),
          Easing::EaseOut,
          window,
          cx,
        );
        let icon_fg = color_transition(
          ("nav-icon", id),
          if selected {
            c.primary
          } else if hovered {
            c.secondary
          } else {
            c.muted
          },
          Duration::from_millis(150),
          Easing::EaseOut,
          window,
          cx,
        );

        let (item, ink) = self.theme_label(id);
        let text_fg = if self.disk.is_some() {
          if selected || hovered {
            ink.primary
          } else {
            ink.secondary
          }
        } else {
          text_fg
        };
        section = section.child(
          item
            .id(id)
            .role(if tab.is_some() {
              Role::Tab
            } else {
              Role::Button
            })
            .aria_label(label)
            .aria_selected(selected)
            .flex()
            .items_center()
            .gap(px(10.))
            .px(px(9.))
            .h(item_h)
            .rounded(px(8.))
            .font_weight(FontWeight::MEDIUM)
            .text_color(text_fg)
            .when(!enabled, |item| {
              item.opacity(0.58).aria_description("Not available yet")
            })
            .when(enabled, |item| {
              item
                .tab_index(0)
                .press_motion(window, cx)
                .cursor_pointer()
                .on_hover(cx.listener(move |view, on: &bool, _, cx| {
                  if *on {
                    view.hovered_nav = Some(id);
                  } else if view.hovered_nav == Some(id) {
                    view.hovered_nav = None;
                  }
                  view.invalidate_sidebar(cx);
                }))
                .on_click(cx.listener(move |view, _, _, cx| {
                  if let Some(tab) = tab {
                    view.overlay_tab_clicked(tab == Tab::Overlay, cx);
                    view.select(tab, cx);
                  }
                  if let Some(url) = link {
                    cx.open_url(url);
                  }
                }))
            })
            .child(
              self
                .wave_icon(format!("settings/{id}.svg"), icon_fg, move |p| {
                  if selected {
                    p.primary
                  } else if hovered {
                    p.secondary
                  } else {
                    p.muted
                  }
                })
                .size(px(16.)),
            )
            .child(self.opening_label(label)),
        );
        cursor_y += item_h;
      }
      found = true;
      sections.push(section);
    }

    let indicator = active_y.map(|target_y| {
      let policy = physics_spring(520., 40., 1.).with_epsilon(0.25);
      let y = spring("settings-nav-y", target_y, policy, window, cx);
      div()
        .absolute()
        .left_0()
        .right_0()
        .top(y)
        .h(item_h)
        .rounded(px(8.))
        .bg(c.hover)
    });

    let nav = div()
      .id("settings-navigation")
      .role(Role::TabList)
      .aria_label("Settings")
      .flex_1()
      .min_h_0()
      .map(|list| {
        self.sidebar_scroll.bind(
          list,
          self.sidebar.entity_id(),
          px(super::SETTINGS_LINE_HEIGHT),
        )
      })
      .px(px(10.))
      .pt(px(4.))
      .pb(px(12.))
      .child(
        div()
          .relative()
          .w_full()
          .flex()
          .flex_col()
          .gap(group_gap)
          .when_some(indicator, |list, pill| list.child(pill))
          .children(sections),
      );

    // The pinned footer is not at the search field's height, especially
    // when the navigation list is scrolled. Sample its own footprint.
    let (footer, footer_colors) = self.theme_label("settings-sidebar-footer");
    let footer = footer
      .mx(px(10.))
      .mt(px(6.))
      .mb(px(10.))
      .h(px(49.))
      .flex_shrink_0()
      .rounded(px(12.))
      .bg(footer_colors.fill)
      .flex()
      .items_center()
      .gap(px(10.))
      .pl(px(8.))
      .pr(px(6.))
      .child(
        div()
          .relative()
          .size(px(32.))
          .bg(footer_colors.border_alpha)
          .rounded(px(12.))
          .flex()
          .items_center()
          .justify_center()
          .child(
            self
              .wave_icon("settings/account.svg", c.secondary, |p| p.secondary)
              .size(px(14.)),
          )
          .child(
            div()
              .absolute()
              .right(px(-1.))
              .bottom(px(-1.))
              .size(px(9.))
              .rounded_full()
              .bg(gpui::rgb(0x10b981)),
          ),
      )
      .child(
        div()
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .gap(px(2.))
          .child(
            div()
              .line_height(px(16.))
              .font_weight(FontWeight::MEDIUM)
              .child("Liner"),
          )
          .child(
            div()
              .text_size(px(12.))
              .line_height(px(15.))
              .text_color(footer_colors.muted)
              .child("Manage account"),
          ),
      )
      .child(
        div()
          .size(px(30.))
          .flex_shrink_0()
          .flex()
          .items_center()
          .justify_center()
          .child(
            self
              .wave_icon("settings/account-exit.svg", c.muted, |p| p.muted)
              .size(px(16.)),
          ),
      );

    column
      .w(px(240.))
      .h_full()
      .flex_shrink_0()
      .flex()
      .flex_col()
      .child(search)
      .child(nav)
      .child(footer)
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn sidebar_and_headers_agree_and_help_is_not_a_page() {
    for &(group, items) in GROUPS {
      for &(id, label) in items {
        if group == "Help" {
          assert_eq!(tab_for(id), None);
        } else {
          let tab = tab_for(id).unwrap();
          assert_eq!(tab.header().0, label);
          assert!(matches_tab(tab, &label.to_lowercase()));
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
