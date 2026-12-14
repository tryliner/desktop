use gpui::{App, Div, Entity, Rgba, Role, Stateful, Window, div, prelude::*, px, svg};

use crate::{
  features::navigation::{Collection, Destination, Navigation, NavigationAction, Overlay},
  shared::ui::{WindowColors, thumbnail},
};

pub(super) fn sidebar(
  navigation: &Entity<Navigation>,
  colors: &WindowColors,
  search_anchor: &super::search::Anchor,
  settings_anchor: &super::search::Anchor,
  show_cached: bool,
  cx: &App,
) -> Div {
  let state = navigation.read(cx);
  let current = state.destination();
  let actions = [
    (
      "home",
      "Home",
      "navigation/home.svg",
      NavigationAction::Open(Destination::Home),
      current == Destination::Home,
    ),
    (
      "search",
      "Search",
      "navigation/search.svg",
      NavigationAction::Toggle(Overlay::Search),
      state.overlay() == Some(Overlay::Search),
    ),
    (
      "library",
      "Library",
      "navigation/library.svg",
      NavigationAction::Open(Destination::Library),
      current != Destination::Home,
    ),
    (
      "settings",
      "Settings",
      "navigation/settings.svg",
      NavigationAction::Toggle(Overlay::Settings),
      state.overlay() == Some(Overlay::Settings),
    ),
  ];

  let home = navigation.clone();
  div()
    .size_full()
    .flex()
    .flex_col()
    .items_center()
    .pt(px(11.))
    .gap(px(8.))
    .child(
      div()
        .id("liner-home")
        .role(Role::Button)
        .aria_label("Liner home")
        .tab_index(0)
        .cursor_pointer()
        .mb(px(9.))
        .w(px(34.))
        .h(px(26.))
        .focus_visible(|style| style.border_1().border_color(colors.foreground))
        .child(icon("brand/liner-mark.svg", colors.foreground).size_full())
        .on_click(move |_, _, cx| {
          Navigation::send(&home, NavigationAction::Open(Destination::Home), cx)
        }),
    )
    .children(
      actions
        .into_iter()
        .map(|(id, label, asset, action, selected)| {
          let nav = navigation.clone();
          icon_button(id, label, asset, colors, true, selected, move |_, cx| {
            Navigation::send(&nav, action, cx)
          })
          .w(px(44.))
          .h(px(36.))
          .rounded(px(9.))
          .aria_selected(selected)
          .when(id == "search", |button| {
            button.child(super::search::anchor(search_anchor.clone()))
          })
          .when(id == "settings", |button| {
            button.child(super::search::anchor(settings_anchor.clone()))
          })
          .when(selected, |button| button.bg(colors.selected))
        }),
    )
    .child(
      div()
        .mt(px(6.))
        .mb(px(4.))
        .w(px(26.))
        .h(px(1.))
        .bg(colors.line),
    )
    .children(Collection::visible(show_cached).map(|collection| {
      let nav = navigation.clone();
      let destination = Destination::Collection(collection);
      div()
        .id(collection.cover())
        .role(Role::Button)
        .aria_label(collection.title())
        .aria_selected(current == destination)
        .tab_index(0)
        .cursor_pointer()
        .size(px(40.))
        .rounded(px(7.))
        .overflow_hidden()
        .active(|style| style.opacity(0.85))
        .focus_visible(|style| style.border_1().border_color(colors.foreground))
        .child(
          thumbnail(collection.cover(), px(40.))
            .size_full()
            .rounded(px(7.)),
        )
        .on_click(move |_, _, cx| Navigation::send(&nav, NavigationAction::Open(destination), cx))
    }))
}

pub(super) fn history(navigation: &Entity<Navigation>, colors: &WindowColors, cx: &App) -> Div {
  let state = navigation.read(cx);
  div().flex().items_center().ml(px(8.)).gap(px(8.)).children(
    [
      (
        "history-back",
        "Back",
        "navigation/back.svg",
        NavigationAction::Back,
        state.can_go_back(),
      ),
      (
        "history-forward",
        "Forward",
        "navigation/forward.svg",
        NavigationAction::Forward,
        state.can_go_forward(),
      ),
    ]
    .into_iter()
    .map(|(id, label, asset, action, enabled)| {
      let nav = navigation.clone();
      icon_button(id, label, asset, colors, enabled, false, move |_, cx| {
        Navigation::send(&nav, action, cx)
      })
      .size(px(26.))
    }),
  )
}

fn icon(asset: &'static str, color: Rgba) -> gpui::Svg {
  svg().path(asset).text_color(color)
}

fn icon_button(
  id: &'static str,
  label: &'static str,
  asset: &'static str,
  colors: &WindowColors,
  enabled: bool,
  selected: bool,
  on_click: impl Fn(&mut Window, &mut App) + 'static,
) -> Stateful<Div> {
  let foreground = colors.foreground;
  let hover = colors.hover;
  let icon_size = if id.starts_with("history-") { 18. } else { 26. };
  let button = div()
    .id(id)
    .group("nav-icon")
    .role(Role::Button)
    .accessibility_id(id)
    .aria_label(label)
    .rounded_md()
    .flex()
    .items_center()
    .justify_center()
    .child(
      icon(
        asset,
        Rgba {
          a: if selected {
            1.
          } else if enabled {
            0.65
          } else {
            0.25
          },
          ..foreground
        },
      )
      .size(px(icon_size))
      .when(enabled && !selected, |icon| {
        icon.group_hover("nav-icon", |style| style.text_color(foreground))
      }),
    );
  if enabled {
    button
      .cursor_pointer()
      .tab_index(0)
      .hover(move |style| style.bg(hover))
      .focus_visible(move |style| style.border_1().border_color(foreground))
      .on_click(move |_, window, cx| on_click(window, cx))
  } else {
    button.aria_description("Unavailable")
  }
}
