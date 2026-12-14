use std::time::{Duration, Instant};

use gpui::{Context, Div, FontWeight, Role, Window, div, prelude::*, px, svg};
use gpui_base::{
  input::Input,
  motion::{Easing, spring},
};

use super::{Screen, Settings, Tab};
use crate::shared::motion::{color_transition, physics_spring};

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

fn matches_tab(id: &str, label: &str, query: &str) -> bool {
  label.to_lowercase().contains(query)
    || match id {
      "storage" => super::storage::matches_query(query),
      "appearance" => "theme system dark light accent color".contains(query),
      "docs" | "support" => true,
      _ => false,
    }
}

impl Settings {
  pub(super) fn select(&mut self, tab: Tab, cx: &mut Context<Self>) {
    if !matches!(self.screen, Screen::Main) {
      return;
    }
    if self.tab != tab {
      self.tab = tab;
      self.tab_entered_at = Some(Instant::now());
      self.opened_at = Instant::now();
      self.user_interacted = false;
      self.scroll.set_offset(Default::default());
    }
    self.armed = None;
    self.disarm = None;
    self.hovered_pill = None;
    self.hover_intent = None;
    cx.notify();
  }

  pub(super) fn search_changed(&mut self, cx: &mut Context<Self>) {
    let query = self.input.read(cx).value().trim().to_lowercase();
    let storage = matches_tab("storage", "Cache & Storage", &query);
    let appearance = matches_tab("appearance", "Appearance", &query);
    self.sidebar_scroll.set_offset(Default::default());
    let tab = match (storage, appearance) {
      (true, false) => Tab::Storage,
      (false, true) => Tab::Appearance,
      _ => self.tab,
    };
    self.select(tab, cx);
  }

  pub(super) fn sidebar(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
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
        svg()
          .path("settings/search.svg")
          .size(px(14.))
          .text_color(c.muted),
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
              svg()
                .path("navigation/clear.svg")
                .size(px(15.))
                .text_color(c.muted),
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
        .filter(|&(id, label)| matches_tab(id, label, query))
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
            .px(px(8.))
            .text_color(c.muted)
            .child("No results found"),
        );
        cursor_y += empty_h;
      }
      if !sections.is_empty() {
        cursor_y += group_gap;
      }
      let mut section = div().flex().flex_col().flex_shrink_0().gap(item_gap).child(
        div()
          .h(header_h)
          .px(px(9.))
          .pb(px(6.))
          .text_size(px(12.))
          .line_height(px(16.))
          .font_weight(FontWeight::MEDIUM)
          .text_color(c.muted)
          .child(group),
      );
      cursor_y += header_h;

      for &(id, label) in &visible {
        cursor_y += item_gap;
        let tab = match id {
          "storage" => Some(Tab::Storage),
          "appearance" => Some(Tab::Appearance),
          _ => None,
        };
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

        section = section.child(
          div()
            .id(id)
            .role(Role::Button)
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
                .cursor_pointer()
                .on_hover(cx.listener(move |view, on: &bool, _, cx| {
                  if *on {
                    view.hovered_nav = Some(id);
                  } else if view.hovered_nav == Some(id) {
                    view.hovered_nav = None;
                  }
                  cx.notify();
                }))
                .on_click(cx.listener(move |view, _, _, cx| {
                  if let Some(tab) = tab {
                    view.select(tab, cx);
                  }
                  if let Some(url) = link {
                    cx.open_url(url);
                  }
                }))
            })
            .child(
              svg()
                .path(format!("settings/{id}.svg"))
                .size(px(16.))
                .text_color(icon_fg),
            )
            .child(label),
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
      .flex_1()
      .min_h_0()
      .overflow_y_scroll()
      .track_scroll(&self.sidebar_scroll)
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

    let footer = div()
      .mx(px(10.))
      .mt(px(6.))
      .mb(px(10.))
      .h(px(49.))
      .flex_shrink_0()
      .rounded(px(12.))
      .bg(c.fill)
      .flex()
      .items_center()
      .gap(px(10.))
      .px(px(8.))
      .child(
        div()
          .size(px(32.))
          .bg(c.fill)
          .rounded(px(10.))
          .flex()
          .items_center()
          .justify_center()
          .child(
            svg()
              .path("brand/liner-mark.svg")
              .w(px(19.))
              .h(px(15.))
              .text_color(c.primary),
          ),
      )
      .child(
        div()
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
              .text_color(c.muted)
              .child("Local profile"),
          ),
      );

    div()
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
