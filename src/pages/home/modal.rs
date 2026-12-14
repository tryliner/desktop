use std::time::Duration;

use gpui::{
  AnchoredPositionMode, App, Bounds, BoxShadow, Entity, FontWeight, MouseButton, Pixels, Rgba,
  Role, Transformation, Window, anchored, canvas, deferred, div, point, prelude::*, px, rgb, rgba,
  size, svg,
};
use gpui_base::{
  FocusTrapElement,
  motion::{Easing, Transition, transition},
};

use super::{
  HERO_BTN_RADIUS, HomeState, SETTINGS_BTN_HEIGHT, SETTINGS_BTN_WIDTH, UI_FONT, WaveDiscovery,
};
use crate::shared::{
  motion::{ACCENT_EASE, ControlMotion, Morph, color_transition},
  ui::AccentTones,
};

const MODAL_MAX_WIDTH: f32 = 440.;
const MODAL_RADIUS: f32 = 20.;
const DEFAULT_MODAL_HEIGHT: f32 = 342.;

fn modal_shadow() -> BoxShadow {
  BoxShadow {
    color: rgba(0x00000059).into(),
    offset: point(px(0.), px(24.)),
    blur_radius: px(80.),
    spread_radius: px(0.),
    inset: false,
  }
}

pub(super) fn modal_target_bounds(viewport: gpui::Size<Pixels>, height: Pixels) -> Bounds<Pixels> {
  let width = px(MODAL_MAX_WIDTH).min((viewport.width - px(32.)).max(px(0.)));
  let clamped_h = height.min((viewport.height * 0.85).max(px(0.)));
  Bounds::new(
    point(
      (viewport.width - width) / 2.,
      (viewport.height - clamped_h) / 2.,
    ),
    size(width, clamped_h),
  )
}

#[allow(clippy::too_many_arguments)]
pub(super) fn wave_settings_modal(
  state: &Entity<HomeState>,
  dark: bool,
  accent: AccentTones,
  morph: Morph,
  active: bool,
  window: &mut Window,
  cx: &mut App,
) -> impl IntoElement {
  let snapshot = state.read(cx);
  let draft_style_is_auto = snapshot.draft_style_id.is_none();
  let draft_discovery = snapshot.draft_discovery;
  let hovered_close = snapshot.hovered_modal_close;
  let hovered_cancel = snapshot.hovered_modal_cancel;
  let hovered_play = snapshot.hovered_modal_play;
  let hovered_chip = snapshot.hovered_chip;
  let hovered_discovery = snapshot.hovered_discovery;
  let focus = snapshot.modal_focus.clone();
  let from_glyph = snapshot.modal_from_glyph;
  let anchor_cell = if from_glyph {
    snapshot.glyph_anchor.clone()
  } else {
    snapshot.settings_anchor.clone()
  };
  let height_cell = snapshot.modal_height.clone();

  let primary = rgb(if dark { 0xffffff } else { 0x18181b });
  let ink = rgb(if dark { 0xffffff } else { 0x000000 });
  let secondary = Rgba {
    a: if dark { 0.7 } else { 0.65 },
    ..ink
  };
  let tertiary = Rgba { a: 0.45, ..ink };
  let fill = Rgba {
    a: if dark { 0.07 } else { 0.05 },
    ..ink
  };
  let fill_hover = Rgba {
    a: if dark { 0.1 } else { 0.08 },
    ..ink
  };
  let fill_60 = Rgba {
    a: fill.a * 0.6,
    ..ink
  };
  let surface_glass = if dark {
    rgba(0x161618e6)
  } else {
    rgba(0xf5f5f7eb)
  };

  let viewport = window.viewport_size();
  let target_h = height_cell.get().unwrap_or(px(DEFAULT_MODAL_HEIGHT));
  let target = window.pixel_snap_bounds(modal_target_bounds(viewport, target_h));
  let anchor = anchor_cell.get().unwrap_or_else(|| {
    Bounds::new(
      point(px(232.), px(209.)),
      size(px(SETTINGS_BTN_WIDTH), px(SETTINGS_BTN_HEIGHT)),
    )
  });

  // Morph bounds, radius, opacity and focus blur on the same reversible spring
  // as Search so the modal expands directly out of the settings button and
  // collapses back into it.
  let frame = morph.frame();
  let panel_bounds = morph.bounds(anchor, target);
  let from_radius = if from_glyph {
    f32::from(anchor.size.height) * 0.5
  } else {
    HERO_BTN_RADIUS
  };
  let radius = from_radius + (MODAL_RADIUS - from_radius) * morph.progress;
  let inner_width = (f32::from(target.size.width) - 40.).max(0.);
  let radio_segment_w = ((inner_width - 8.) / 3.).max(0.);

  let close_bg = color_transition(
    ("wave-modal-close", "bg"),
    if hovered_close {
      fill
    } else {
      Rgba { a: 0., ..fill }
    },
    Duration::from_millis(150),
    Easing::EaseOut,
    window,
    cx,
  );
  let close_fg = color_transition(
    ("wave-modal-close", "fg"),
    if hovered_close { primary } else { tertiary },
    Duration::from_millis(150),
    Easing::EaseOut,
    window,
    cx,
  );

  let chip_selected_bg = Rgba {
    a: if dark { 0.18 } else { 0.35 },
    ..accent.fill
  };
  let auto_bg = color_transition(
    ("wave-chip-auto", "bg"),
    if draft_style_is_auto {
      chip_selected_bg
    } else if hovered_chip == Some(0) {
      fill_hover
    } else {
      fill
    },
    Duration::from_millis(200),
    Easing::EaseOut,
    window,
    cx,
  );
  let auto_check_progress = transition(
    "wave-chip-auto-check",
    if draft_style_is_auto { 1_f32 } else { 0. },
    Transition::new(Duration::from_millis(250)).easing(ACCENT_EASE),
    window,
    cx,
  )
  .clamp(0., 1.);
  let check_scale = 0.5 + 0.5 * auto_check_progress;

  let discovery_index = draft_discovery.index() as f32;
  let indicator_x = transition(
    "wave-discovery-indicator",
    discovery_index * (radio_segment_w + 2.),
    Transition::new(Duration::from_millis(250)).easing(ACCENT_EASE),
    window,
    cx,
  );
  let indicator_bg = color_transition(
    "wave-discovery-bg",
    Rgba {
      a: if dark { 0.12 } else { 0.20 },
      ..accent.fill
    },
    Duration::from_millis(200),
    Easing::EaseOut,
    window,
    cx,
  );

  let cancel_bg = color_transition(
    ("wave-modal-cancel", "bg"),
    if hovered_cancel { fill_hover } else { fill },
    Duration::from_millis(150),
    Easing::EaseOut,
    window,
    cx,
  );
  let play_bg = color_transition(
    ("wave-modal-play", "bg"),
    Rgba {
      a: if hovered_play { 0.9 } else { 1. },
      ..accent.fill
    },
    Duration::from_millis(150),
    Easing::EaseOut,
    window,
    cx,
  );

  let close_state = state.clone();
  let backdrop_state = state.clone();
  let escape_state = state.clone();
  let auto_select_state = state.clone();
  let auto_hover_state = state.clone();
  let close_hover_state = state.clone();
  let cancel_click_state = state.clone();
  let cancel_hover_state = state.clone();
  let play_click_state = state.clone();
  let play_hover_state = state.clone();

  let close_button = div()
    .id("wave-modal-close")
    .when(active, |btn| btn.press_motion(window, cx))
    .role(Role::Button)
    .aria_label("Close")
    .tab_index(0)
    .cursor_pointer()
    .absolute()
    .top(px(12.))
    .right(px(12.))
    .size(px(30.))
    .rounded(px(9.))
    .flex()
    .items_center()
    .justify_center()
    .bg(close_bg)
    .on_hover(move |on: &bool, _, cx| {
      close_hover_state.update(cx, |s, cx| {
        s.hovered_modal_close = *on;
        cx.notify();
      });
    })
    .on_click(move |_, _, cx| {
      close_state.update(cx, |s, cx| s.close_settings(cx));
    })
    .child(
      svg()
        .path("settings/close.svg")
        .size(px(17.))
        .text_color(close_fg),
    );

  let header = div()
    .pr(px(28.))
    .flex()
    .flex_col()
    .gap(px(4.))
    .child(
      div()
        .text_size(px(18.))
        .line_height(px(21.6))
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(primary)
        .child(frame.label("Configure My Wave")),
    )
    .child(
      div()
        .text_size(px(13.))
        .line_height(px(18.85))
        .text_color(tertiary)
        .child(frame.label("Choose a corner of your taste and how fresh the mix feels")),
    );

  let auto_chip = div()
    .id("wave-style-auto")
    .when(active, |btn| btn.press_motion(window, cx))
    .role(Role::Button)
    .aria_toggled(if draft_style_is_auto {
      gpui::Toggled::True
    } else {
      gpui::Toggled::False
    })
    .tab_index(0)
    .cursor_pointer()
    .flex()
    .items_center()
    .rounded_full()
    .py(px(7.))
    .px(px(14.))
    .bg(auto_bg)
    .text_size(px(14.))
    .line_height(px(20.))
    .font_weight(FontWeight::MEDIUM)
    .text_color(primary)
    .on_hover(move |on: &bool, _, cx| {
      auto_hover_state.update(cx, |s, cx| {
        s.hovered_chip = if *on { Some(0) } else { None };
        cx.notify();
      });
    })
    .on_click(move |_, _, cx| {
      auto_select_state.update(cx, |s, cx| {
        s.draft_style_id = None;
        cx.notify();
      });
    })
    .child(
      div()
        .flex()
        .flex_shrink_0()
        .items_center()
        .justify_center()
        .overflow_hidden()
        .w(px(14. * auto_check_progress))
        .mr(px(6. * auto_check_progress))
        .opacity(auto_check_progress)
        .child(
          svg()
            .path("home/check.svg")
            .size(px(14.))
            .flex_shrink_0()
            .text_color(accent.text)
            .with_transformation(Transformation::scale(size(check_scale, check_scale))),
        ),
    )
    .child(frame.label("Auto"));

  let style_section = div()
    .flex()
    .flex_col()
    .gap(px(10.))
    .child(
      div()
        .text_size(px(14.))
        .line_height(px(19.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(primary)
        .child(frame.label("Style")),
    )
    .child(
      div()
        .flex()
        .flex_col()
        .gap(px(10.))
        .child(div().flex().flex_wrap().gap(px(8.)).child(auto_chip))
        .child(
          div()
            .text_size(px(12.))
            .line_height(px(16.))
            .text_color(tertiary)
            .child(frame.label("Listen to a few more tracks and your styles will appear here.")),
        ),
    );

  let discovery_options = div()
    .relative()
    .w_full()
    .grid()
    .grid_cols(3)
    .gap(px(2.))
    .rounded(px(12.))
    .bg(fill_60)
    .p(px(2.))
    .child(
      div()
        .absolute()
        .top(px(2.))
        .bottom(px(2.))
        .left(px(2. + indicator_x))
        .w(px(radio_segment_w))
        .rounded(px(10.))
        .bg(indicator_bg),
    )
    .children(WaveDiscovery::ALL.into_iter().map(|mode| {
      let selected = draft_discovery == mode;
      let hovered = hovered_discovery == Some(mode);
      let label_fg = color_transition(
        ("wave-discovery-fg", mode.id()),
        if selected || hovered {
          primary
        } else {
          secondary
        },
        Duration::from_millis(150),
        Easing::EaseOut,
        window,
        cx,
      );
      let click_state = state.clone();
      let hover_state = state.clone();
      div()
        .id(("wave-discovery", mode.index()))
        .when(active, |btn| btn.press_motion(window, cx))
        .role(Role::RadioButton)
        .aria_toggled(if selected {
          gpui::Toggled::True
        } else {
          gpui::Toggled::False
        })
        .tab_index(0)
        .cursor_pointer()
        .relative()
        .rounded(px(10.))
        .px(px(10.))
        .py(px(6.))
        .flex()
        .flex_col()
        .items_center()
        .justify_center()
        .on_hover(move |on: &bool, _, cx| {
          hover_state.update(cx, |s, cx| {
            if *on {
              s.hovered_discovery = Some(mode);
            } else if s.hovered_discovery == Some(mode) {
              s.hovered_discovery = None;
            }
            cx.notify();
          });
        })
        .on_click(move |_, _, cx| {
          click_state.update(cx, |s, cx| {
            s.draft_discovery = mode;
            cx.notify();
          });
        })
        .child(
          div()
            .text_size(px(14.))
            .line_height(px(17.5))
            .text_color(label_fg)
            .child(frame.label(mode.label())),
        )
        .child(
          div()
            .text_size(px(12.))
            .line_height(px(15.))
            .text_color(tertiary)
            .child(frame.label(mode.caption())),
        )
    }));

  let discovery_section = div()
    .flex()
    .flex_col()
    .gap(px(10.))
    .child(
      div()
        .text_size(px(14.))
        .line_height(px(19.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(primary)
        .child(frame.label("Discovery")),
    )
    .child(discovery_options);

  let actions = div()
    .pt(px(2.))
    .w_full()
    .flex()
    .gap(px(8.))
    .child(
      div()
        .id("wave-modal-cancel")
        .when(active, |btn| btn.press_motion(window, cx))
        .role(Role::Button)
        .tab_index(0)
        .cursor_pointer()
        .flex_1()
        .h(px(44.))
        .rounded(px(12.))
        .px(px(16.))
        .flex()
        .items_center()
        .justify_center()
        .bg(cancel_bg)
        .text_size(px(14.))
        .line_height(px(16.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(primary)
        .on_hover(move |on: &bool, _, cx| {
          cancel_hover_state.update(cx, |s, cx| {
            s.hovered_modal_cancel = *on;
            cx.notify();
          });
        })
        .on_click(move |_, _, cx| {
          cancel_click_state.update(cx, |s, cx| s.close_settings(cx));
        })
        .child(frame.label("Cancel")),
    )
    .child(
      div()
        .id("wave-modal-play")
        .when(active, |btn| btn.press_motion(window, cx))
        .role(Role::Button)
        .tab_index(0)
        .cursor_pointer()
        .flex_1()
        .h(px(44.))
        .rounded(px(12.))
        .px(px(16.))
        .flex()
        .items_center()
        .justify_center()
        .gap(px(6.))
        .bg(play_bg)
        .text_size(px(14.))
        .line_height(px(16.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(accent.ink)
        .on_hover(move |on: &bool, _, cx| {
          play_hover_state.update(cx, |s, cx| {
            s.hovered_modal_play = *on;
            cx.notify();
          });
        })
        .on_click(move |_, _, cx| {
          play_click_state.update(cx, |s, cx| s.apply_settings(cx));
        })
        .child(
          svg()
            .path("home/play.svg")
            .size(px(16.))
            .flex_shrink_0()
            .text_color(accent.ink),
        )
        .child(frame.label("Play")),
    );

  // Render content at the modal's final width inside the clipping morph panel
  // so text never wraps or jumps while expanding out of the 52x32 button.
  let measure_height = height_cell;
  let body = div()
    .relative()
    .w(target.size.width)
    .pt(px(20.))
    .opacity(frame.opacity)
    .child(
      canvas(
        move |bounds, _, _| {
          if bounds.size.height > px(0.) {
            measure_height.set(Some(bounds.size.height));
          }
        },
        |_, (), _, _| {},
      )
      .absolute()
      .inset_0(),
    )
    .child(close_button)
    .child(
      div()
        .flex()
        .flex_col()
        .gap(px(18.))
        .px(px(20.))
        .pb(px(20.))
        .child(header)
        .child(style_section)
        .child(discovery_section)
        .child(actions),
    );

  let card = div()
    .id("wave-settings-modal")
    .absolute()
    .left(panel_bounds.origin.x)
    .top(panel_bounds.origin.y)
    .w(panel_bounds.size.width)
    .h(panel_bounds.size.height)
    .rounded(px(radius))
    .bg(surface_glass)
    .font_family(UI_FONT)
    .shadow(vec![modal_shadow()])
    .overflow_hidden()
    .child(body);

  let overlay = div()
    .relative()
    .w(viewport.width)
    .h(viewport.height)
    .opacity(frame.opacity)
    .capture_key_down(move |event, window, cx| {
      if active && event.keystroke.key == "escape" {
        escape_state.update(cx, |s, cx| s.close_settings(cx));
        window.prevent_default();
        cx.stop_propagation();
      }
    })
    .child(
      div()
        .absolute()
        .inset_0()
        .bg(rgba(0x00000033))
        .when(active, |layer| {
          layer
            .occlude()
            .on_mouse_down(MouseButton::Left, move |_, _, cx| {
              backdrop_state.update(cx, |s, cx| s.close_settings(cx));
            })
        }),
    )
    .child(if active {
      card
        .role(Role::Dialog)
        .aria_label("Configure My Wave")
        .occlude()
        .focus_trap("wave-settings-dialog", &focus)
        .into_any_element()
    } else {
      card.into_any_element()
    });

  deferred(
    anchored()
      .position_mode(AnchoredPositionMode::Window)
      .position(point(px(0.), px(0.)))
      .child(overlay),
  )
  .priority(4)
}
