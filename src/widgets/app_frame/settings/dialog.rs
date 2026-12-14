use gpui::{
  Bounds, Div, Entity, FocusHandle, MouseButton, Pixels, Role, Size, Window, div, point,
  prelude::*, px, rgba, size,
};
use gpui_base::FocusTrapElement;

use super::Settings;
use crate::{
  features::navigation::{Navigation, NavigationAction},
  shared::motion::Morph,
};

pub(crate) fn dialog(
  settings: Entity<Settings>,
  navigation: &Entity<Navigation>,
  focus: Option<&FocusHandle>,
  motion: Morph,
  anchor: Option<Bounds<Pixels>>,
  window: &Window,
) -> Div {
  let active = focus.is_some();
  let keys = settings.clone();
  let modifiers = settings.clone();
  let dismiss = navigation.clone();
  let backdrop = navigation.clone();
  let viewport = window.viewport_size();
  let target = window.pixel_snap_bounds(dialog_bounds(viewport));
  let origin =
    anchor.unwrap_or_else(|| Bounds::new(point(px(12.), px(192.)), size(px(44.), px(36.))));
  let bounds = motion.bounds(origin, target);
  div()
    .absolute()
    .inset_0()
    .flex()
    .items_center()
    .justify_center()
    .opacity(motion.frame().opacity)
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
        .absolute()
        .left(bounds.left())
        .top(bounds.top())
        .w(bounds.size.width)
        .h(bounds.size.height)
        .rounded(px(20.))
        .overflow_hidden()
        .shadow(vec![gpui::BoxShadow {
          color: rgba(0x00000059).into(),
          offset: gpui::point(px(0.), px(24.)),
          blur_radius: px(80.),
          spread_radius: px(0.),
          inset: false,
        }])
        // Like Search results, clip a stable layout rather than scaling the text
        // or reflowing controls into a few pixels during the morph.
        .child(
          div()
            .absolute()
            .left_0()
            .top_0()
            .w(target.size.width)
            .h(target.size.height)
            .child(settings),
        )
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

fn dialog_bounds(viewport: Size<Pixels>) -> Bounds<Pixels> {
  let width = px(940.).min((viewport.width - px(32.)).max(px(0.)));
  let height = px(720.).min(viewport.height * 0.9);
  Bounds::new(
    point(
      (viewport.width - width) / 2.,
      (viewport.height - height) / 2.,
    ),
    size(width, height),
  )
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn resting_bounds_keep_existing_center_and_viewport_limits() {
    let full = dialog_bounds(size(px(1200.), px(900.)));
    assert_eq!(
      full,
      Bounds::new(point(px(130.), px(90.)), size(px(940.), px(720.)))
    );
    let smaller = dialog_bounds(size(px(600.), px(480.)));
    assert_eq!(
      smaller,
      Bounds::new(point(px(16.), px(24.)), size(px(568.), px(432.)))
    );
  }
}
