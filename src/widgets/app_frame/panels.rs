use gpui::{Div, Entity, FocusHandle, MouseButton, Role, div, prelude::*, px, rgba, svg};
use gpui_base::FocusTrapElement;

use crate::{
  features::navigation::{Navigation, NavigationAction},
  shared::{
    motion::Frame,
    ui::{ThemePreference, WindowColors},
  },
};

pub(super) fn settings(
  current: ThemePreference,
  motion: Frame,
  focus: Option<&FocusHandle>,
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
        .when(focus.is_some(), |panel| {
          panel.role(Role::Dialog).aria_label("Settings").occlude()
        })
        .relative()
        .top(px(motion.y))
        .w(px(640. * motion.scale))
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
                .when(focus.is_some(), |button| {
                  button
                    .role(Role::Button)
                    .aria_label("Close settings")
                    .tab_index(0)
                    .cursor_pointer()
                    .on_click(move |_, _, cx| {
                      Navigation::send(&dismiss, NavigationAction::Dismiss, cx)
                    })
                })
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
                ),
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
                .when(focus.is_some(), |button| {
                  button
                    .role(Role::Button)
                    .aria_selected(current == theme)
                    .tab_index(0)
                    .cursor_pointer()
                    .on_click(move |_, window, cx| select_theme(theme, window, cx))
                })
                .rounded(px(8.))
                .px(px(16.))
                .py(px(8.))
                .when(current == theme, |button| button.bg(colors.selected))
                .hover(move |style| style.bg(hover))
                .focus_visible(move |style| style.border_1().border_color(foreground))
                .child(label)
            }),
          ),
        )
        .map(|panel| match focus {
          Some(focus) => panel
            .focus_trap("settings-dialog", focus)
            .into_any_element(),
          None => panel.into_any_element(),
        }),
    )
}

pub(super) fn backdrop(navigation: &Entity<Navigation>, active: bool) -> Div {
  let nav = navigation.clone();
  div()
    .absolute()
    .inset_0()
    .bg(rgba(0x00000080))
    .when(active, |backdrop| {
      backdrop
        .occlude()
        .on_mouse_down(MouseButton::Left, move |_, _, cx| {
          Navigation::send(&nav, NavigationAction::Dismiss, cx);
          cx.stop_propagation();
        })
    })
}
