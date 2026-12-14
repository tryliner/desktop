use gpui::{Div, Entity, FocusHandle, MouseButton, Role, Window, div, prelude::*, px, rgba};
use gpui_base::FocusTrapElement;

use super::Settings;
use crate::{
  features::navigation::{Navigation, NavigationAction},
  shared::motion::Frame,
};

pub(crate) fn dialog(
  settings: Entity<Settings>,
  navigation: &Entity<Navigation>,
  focus: Option<&FocusHandle>,
  motion: Frame,
  window: &Window,
) -> Div {
  let active = focus.is_some();
  let dismiss = navigation.clone();
  let backdrop = navigation.clone();
  let size = window.viewport_size();
  div()
    .absolute()
    .inset_0()
    .flex()
    .items_center()
    .justify_center()
    .opacity(motion.opacity)
    .capture_key_down(move |event, _, cx| {
      if active && event.keystroke.key == "escape" {
        Navigation::send(&dismiss, NavigationAction::Dismiss, cx);
        cx.stop_propagation();
      }
    })
    .child(
      div()
        .absolute()
        .inset_0()
        .bg(rgba(0x00000080))
        .when(active, |layer| {
          layer
            .occlude()
            .on_mouse_down(MouseButton::Left, move |_, _, cx| {
              Navigation::send(&backdrop, NavigationAction::Dismiss, cx)
            })
        }),
    )
    .child(
      div()
        .id("settings")
        .relative()
        .top(px(motion.y))
        .w(px(940.).min(size.width - px(32.)))
        .h(px(720.).min(size.height * 0.9))
        .rounded(px(20.))
        .overflow_hidden()
        .child(settings)
        .map(|panel| match focus {
          Some(focus) => panel
            .role(Role::Dialog)
            .aria_label("Settings")
            .occlude()
            .focus_trap("settings-dialog", focus)
            .into_any_element(),
          None => panel
            .child(div().absolute().inset_0().occlude())
            .into_any_element(),
        }),
    )
}
