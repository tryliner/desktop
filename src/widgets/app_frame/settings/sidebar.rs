use super::{Screen, Settings, Tab};
use crate::shared::ui::ThemePreference;
use gpui::{Context, Div, FontWeight, Role, div, prelude::*, px, svg};
use gpui_base::input::Input;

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
      "appearance" => "theme system dark light".contains(query),
      "docs" | "support" => true,
      _ => false,
    }
}

impl Settings {
  pub(super) fn select(&mut self, tab: Tab, cx: &mut Context<Self>) {
    if !matches!(self.screen, Screen::Main) {
      return;
    }
    self.tab = tab;
    self.armed = None;
    self.hovered = None;
    self.scroll.set_offset(Default::default());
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

  pub(super) fn sidebar(&self, query: &str, cx: &Context<Self>) -> Div {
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
    let mut nav = div()
      .id("settings-navigation")
      .flex_1()
      .min_h_0()
      .overflow_y_scroll()
      .track_scroll(&self.sidebar_scroll)
      .flex()
      .flex_col()
      .gap(px(18.))
      .px(px(10.))
      .pt(px(4.))
      .pb(px(12.));
    let mut found = false;
    for &(group, items) in GROUPS {
      let mut section = div().flex().flex_col().flex_shrink_0().gap(px(1.)).child(
        div()
          .px(px(9.))
          .pb(px(6.))
          .text_size(px(12.))
          .line_height(px(16.))
          .font_weight(FontWeight::MEDIUM)
          .text_color(c.muted)
          .child(group),
      );
      let mut any = false;
      for &(id, label) in items {
        if !matches_tab(id, label, query) {
          continue;
        }
        if group == "Help" && !found {
          nav = nav.child(
            div()
              .px(px(8.))
              .text_color(c.muted)
              .child("No results found"),
          );
          found = true;
        }
        any = true;
        let tab = match id {
          "storage" => Some(Tab::Storage),
          "appearance" => Some(Tab::Appearance),
          _ => None,
        };
        let selected = tab == Some(self.tab);
        let link = match id {
          "docs" => Some("https://github.com/tryliner/desktop/blob/main/README.md"),
          "support" => Some("https://discord.gg/liner"),
          _ => None,
        };
        let enabled = tab.is_some() || link.is_some();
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
            .h(px(32.))
            .rounded(px(8.))
            .font_weight(FontWeight::MEDIUM)
            .text_color(if selected { c.primary } else { c.secondary })
            .when(selected, |item| item.bg(c.hover))
            .when(!enabled, |item| {
              item.opacity(0.58).aria_description("Not available yet")
            })
            .when(enabled, |item| {
              item
                .tab_index(0)
                .cursor_pointer()
                .hover(move |s| s.bg(c.hover).text_color(c.primary))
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
                .text_color(if selected { c.primary } else { c.muted }),
            )
            .child(label),
        );
      }
      if any {
        found = true;
        nav = nav.child(section);
      }
    }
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

  pub(super) fn appearance(&self, cx: &Context<Self>) -> Div {
    let c = self.colors;
    div().p(px(20.)).child(
      div()
        .rounded(px(12.))
        .bg(c.fill)
        .flex()
        .items_center()
        .justify_between()
        .p(px(16.))
        .child("Theme")
        .child(
          div().flex().gap(px(6.)).children(
            [
              (ThemePreference::System, "System"),
              (ThemePreference::Light, "Light"),
              (ThemePreference::Dark, "Dark"),
            ]
            .into_iter()
            .map(|(theme, label)| {
              div()
                .id(label)
                .role(Role::Button)
                .aria_label(label)
                .aria_selected(theme == self.theme)
                .tab_index(0)
                .px(px(14.))
                .py(px(6.))
                .rounded(px(8.))
                .cursor_pointer()
                .hover(move |s| s.bg(c.fill))
                .when(theme == self.theme, |button| button.bg(c.hover))
                .on_click(cx.listener(move |view, _, window, cx| {
                  view.theme = theme;
                  view.open(window, cx);
                  cx.emit(super::Changed);
                }))
                .child(label)
            }),
          ),
        ),
    )
  }
}
