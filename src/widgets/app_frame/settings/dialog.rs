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
  let keys = settings.clone();
  let modifiers = settings.clone();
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
    .capture_key_down(move |event, window, cx| {
      if !active {
        return;
      }
      if keys.read(cx).shortcut_editor.recording() {
        keys.update(cx, |view, cx| view.record_shortcut(event, cx));
      } else if event.keystroke.key == "escape" {
        let consumed = keys.update(cx, |view, cx| {
          if view.cancel_switch(cx) {
            return true;
          }
          if view.account_dialog.dismiss() || view.appearance_preview.dismiss() {
            cx.notify();
            return true;
          }
          view.dismiss_menu(cx)
        });
        if !consumed {
          Navigation::send(&dismiss, NavigationAction::Dismiss, cx);
        }
      } else {
        return;
      }
      window.prevent_default();
      cx.stop_propagation();
    })
    .on_modifiers_changed(move |event, _, cx| {
      if active && modifiers.read(cx).shortcut_editor.recording() {
        modifiers.update(cx, |view, cx| view.shortcut_modifiers(event.modifiers, cx));
      }
    })
    .child(
      div()
        .absolute()
        .inset_0()
        .bg(rgba(0x00000026))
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
        .shadow(vec![gpui::BoxShadow {
          color: rgba(0x00000059).into(),
          offset: gpui::point(px(0.), px(24.)),
          blur_radius: px(80.),
          spread_radius: px(0.),
          inset: false,
        }])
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
