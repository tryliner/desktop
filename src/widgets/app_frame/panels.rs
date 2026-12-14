use gpui::{Div, Entity, FocusHandle, MouseButton, Role, div, prelude::*, px, rgba, svg};
use gpui_base::{
  FocusTrapElement,
  input::{Input, InputState},
};

use crate::{
  features::navigation::{Collection, Destination, Navigation, NavigationAction},
  shared::ui::{ThemePreference, WindowColors},
};

pub(super) fn destinations(query: &str) -> impl Iterator<Item = Destination> {
  let query = query.trim().to_lowercase();
  [Destination::Home, Destination::Library]
    .into_iter()
    .chain(Collection::ALL.into_iter().map(Destination::Collection))
    .filter(move |destination| destination.title().to_lowercase().contains(&query))
}

pub(super) fn search(
  input: &Entity<InputState>,
  query: &str,
  navigation: &Entity<Navigation>,
  focus: &FocusHandle,
  colors: &WindowColors,
) -> impl IntoElement {
  let results: Vec<_> = destinations(query).collect();
  let hover = colors.hover;
  let foreground = colors.foreground;
  div()
    .absolute()
    .top(px(6.))
    .left(px(58.))
    .w(px(660.))
    .flex()
    .flex_col()
    .gap(px(8.))
    .child(
      div()
        .occlude()
        .flex()
        .items_center()
        .gap(px(10.))
        .h(px(38.))
        .px(px(12.))
        .bg(colors.overlay)
        .rounded(px(9.))
        .border_1()
        .border_color(colors.line)
        .child(
          svg()
            .path("navigation/search.svg")
            .size(px(18.))
            .text_color(colors.muted),
        )
        .child(
          div()
            .flex_1()
            .min_w_0()
            .text_size(px(14.))
            .child(Input::new(input)),
        ),
    )
    .focus_trap("shell-search", focus)
    .child(
      div()
        .occlude()
        .flex()
        .flex_col()
        .gap(px(3.))
        .p(px(6.))
        .bg(colors.overlay)
        .rounded(px(9.))
        .border_1()
        .border_color(colors.line)
        .when(results.is_empty(), |panel| {
          panel.child(
            div()
              .px(px(10.))
              .py(px(8.))
              .text_color(colors.muted)
              .child("No matching sections"),
          )
        })
        .children(results.into_iter().map(|destination| {
          let nav = navigation.clone();
          div()
            .id(destination.title())
            .role(Role::Button)
            .tab_index(0)
            .cursor_pointer()
            .rounded(px(6.))
            .px(px(10.))
            .py(px(6.))
            .text_size(px(14.))
            .hover(move |style| style.bg(hover))
            .focus_visible(move |style| style.border_1().border_color(foreground))
            .child(destination.title())
            .on_click(move |_, _, cx| {
              Navigation::send(&nav, NavigationAction::Open(destination), cx)
            })
        })),
    )
}

pub(super) fn settings(
  current: ThemePreference,
  focus: &FocusHandle,
  colors: &WindowColors,
  navigation: &Entity<Navigation>,
  select_theme: impl Fn(ThemePreference, &mut gpui::Window, &mut gpui::App) + Clone + 'static,
) -> Div {
  let foreground = colors.foreground;
  let hover = colors.hover;
  let dismiss = navigation.clone();
  div()
    .absolute()
    .inset_0()
    .flex()
    .items_center()
    .justify_center()
    .child(
      div()
        .id("settings")
        .role(Role::Dialog)
        .aria_label("Settings")
        .occlude()
        .w(px(640.))
        .p(px(24.))
        .rounded(px(16.))
        .bg(colors.overlay)
        .border_1()
        .border_color(colors.line)
        .flex()
        .flex_col()
        .gap(px(20.))
        .child(
          div()
            .flex()
            .justify_between()
            .items_center()
            .child(div().text_xl().child("Settings"))
            .child(
              div()
                .id("close-settings")
                .role(Role::Button)
                .aria_label("Close settings")
                .tab_index(0)
                .cursor_pointer()
                .size(px(26.))
                .rounded_md()
                .flex()
                .items_center()
                .justify_center()
                .hover(move |style| style.bg(hover))
                .focus_visible(move |style| style.border_1().border_color(foreground))
                .child(
                  svg()
                    .path("window/close.svg")
                    .text_color(foreground)
                    .size(px(14.)),
                )
                .on_click(move |_, _, cx| {
                  Navigation::send(&dismiss, NavigationAction::Dismiss, cx)
                }),
            ),
        )
        .child(div().text_size(px(14.)).child("Appearance"))
        .child(
          div().flex().gap(px(8.)).children(
            [
              (ThemePreference::System, "System"),
              (ThemePreference::Light, "Light"),
              (ThemePreference::Dark, "Dark"),
            ]
            .into_iter()
            .map(|(theme, label)| {
              let select_theme = select_theme.clone();
              div()
                .id(label)
                .role(Role::Button)
                .aria_selected(current == theme)
                .tab_index(0)
                .cursor_pointer()
                .rounded(px(8.))
                .px(px(16.))
                .py(px(8.))
                .when(current == theme, |button| button.bg(colors.selected))
                .hover(move |style| style.bg(hover))
                .focus_visible(move |style| style.border_1().border_color(foreground))
                .child(label)
                .on_click(move |_, window, cx| select_theme(theme, window, cx))
            }),
          ),
        )
        .focus_trap("settings-dialog", focus),
    )
}

pub(super) fn backdrop(navigation: &Entity<Navigation>, modal: bool) -> Div {
  let nav = navigation.clone();
  div()
    .absolute()
    .inset_0()
    .occlude()
    .when(modal, |backdrop| backdrop.bg(rgba(0x00000080)))
    .on_mouse_down(MouseButton::Left, move |_, _, cx| {
      Navigation::send(&nav, NavigationAction::Dismiss, cx);
      cx.stop_propagation();
    })
}
