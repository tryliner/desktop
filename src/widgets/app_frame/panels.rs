use gpui::{Div, Entity, FocusHandle, MouseButton, Role, div, prelude::*, px, rgba, svg};
use gpui_base::FocusTrapElement;

use crate::{
  features::navigation::{Navigation, NavigationAction},
  shared::ui::{ThemePreference, WindowColors},
};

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

pub(super) fn backdrop(navigation: &Entity<Navigation>) -> Div {
  let nav = navigation.clone();
  div()
    .absolute()
    .inset_0()
    .occlude()
    .bg(rgba(0x00000080))
    .on_mouse_down(MouseButton::Left, move |_, _, cx| {
      Navigation::send(&nav, NavigationAction::Dismiss, cx);
      cx.stop_propagation();
    })
}
