use gpui::{
  Bounds, BoxShadow, ContentMask, Div, Entity, FocusHandle, MouseButton, Pixels, Role, Window,
  canvas, div, fill, point, prelude::*, px, rgba,
};
use gpui_base::FocusTrapElement;

use super::Settings;
use crate::{
  features::navigation::{Navigation, NavigationAction},
  shared::motion::Frame,
};

const RADIUS: f32 = 20.;

fn shadow() -> BoxShadow {
  BoxShadow {
    color: rgba(0x00000059).into(),
    offset: point(px(0.), px(24.)),
    blur_radius: px(80.),
    spread_radius: px(0.),
    inset: false,
  }
}

// The GPU still shades cached geometry. Once Settings is fully opaque, clip
// the dimmer and blur to the exposed perimeter. Each pass uses the original
// panel bounds, so this never changes the shadow's falloff or corner profile.
fn paint_perimeter(panel: Bounds<Pixels>, window: &mut Window) {
  let screen = window.content_mask().bounds;
  let hole = panel.inset(px(RADIUS));
  // GPUI rounds masks outward. Place each pair of edges a quarter of a
  // device pixel either side of the join to avoid double blending at 125%.
  let guard = px(0.25 / window.scale_factor());
  let top = window.pixel_snap(hole.top());
  let bottom = window.pixel_snap(hole.bottom());
  let left = screen.left();
  let right = screen.right();
  let regions = [
    Bounds::from_corners(screen.origin, point(right, top - guard)),
    Bounds::from_corners(point(left, bottom + guard), screen.bottom_right()),
    Bounds::from_corners(point(left, top + guard), point(hole.left(), bottom - guard)),
    Bounds::from_corners(
      point(hole.right(), top + guard),
      point(right, bottom - guard),
    ),
  ];
  for bounds in regions {
    window.with_content_mask(Some(ContentMask { bounds }), |window| {
      window.paint_quad(fill(screen, rgba(0x00000026)));
      window.paint_drop_shadows(panel, px(RADIUS).into(), &[shadow()]);
    });
  }
}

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
  let width = px(940.).min(size.width - px(32.));
  let height = px(720.).min(size.height * 0.9);
  let clip =
    motion == Frame::VISIBLE && width > px(2. * RADIUS + 2.) && height > px(2. * RADIUS + 2.);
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
        .when_else(
          clip,
          |layer| {
            layer.flex().items_center().justify_center().child(
              canvas(
                |_, _, _| (),
                |bounds, _, window, _| paint_perimeter(bounds, window),
              )
              .w(width)
              .h(height),
            )
          },
          |layer| layer.bg(rgba(0x00000026)),
        )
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
        .w(width)
        .h(height)
        .rounded(px(RADIUS))
        .overflow_hidden()
        .when(!clip, |panel| panel.shadow(vec![shadow()]))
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
