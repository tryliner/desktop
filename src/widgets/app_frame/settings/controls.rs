use std::{
  collections::hash_map::DefaultHasher,
  hash::{Hash, Hasher},
  path::Path,
  time::Duration,
};

use gpui::{
  BoxShadow, Context, Div, Font, FontWeight, MouseButton, Pixels, Rgba, Role, SharedString,
  Stateful, TextRun, Toggled, Window, div, point, prelude::*, px, rgb, rgba, svg,
};
use gpui_base::motion::{Easing, Spring, Transition, spring, transition};

use super::{Screen, Settings};
use crate::{
  features::storage::{Category, GB, Preferences, SignOut, Usage, format_bytes},
  shared::motion::{
    CONFIRM_SWAP, Frame, PILL_SWAP, ROW_DESC_SWAP, SWITCH_EASE, TextSwap, color_transition,
    physics_spring, smooth, tween_number,
  },
};

const FOLDER_ICON_BOX: f32 = 28.;
const FOLDER_PAD_LEFT: f32 = 10.;
const FOLDER_PAD_RIGHT: f32 = 4.;
const PILL_HEIGHT: f32 = 30.;
const PILL_PAD_X: f32 = 12.;

fn hash_str(text: &str) -> u64 {
  let mut hasher = DefaultHasher::new();
  text.hash(&mut hasher);
  hasher.finish()
}

pub(super) fn measure_text(
  text: &str,
  font_size: f32,
  weight: FontWeight,
  window: &Window,
) -> Pixels {
  let run = TextRun {
    len: text.len(),
    font: Font {
      family: super::SETTINGS_FONT.into(),
      weight,
      ..Default::default()
    },
    ..Default::default()
  };
  let width = window
    .text_system()
    .shape_line(
      SharedString::from(text.to_owned()),
      px(font_size),
      &[run],
      None,
    )
    .width;
  px(f32::from(width).ceil())
}

pub(super) fn short_path(path: &Path) -> String {
  let raw = path.to_string_lossy();
  let sep = if raw.contains('\\') { "\\" } else { "/" };
  let parts: Vec<&str> = raw.split(['/', '\\']).filter(|p| !p.is_empty()).collect();
  if parts.len() <= 2 {
    raw.into_owned()
  } else {
    format!("…{sep}{}", parts[parts.len() - 2..].join(sep))
  }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ConfirmMode {
  Idle,
  Hover,
  Armed,
}

impl ConfirmMode {
  fn key(self) -> u64 {
    match self {
      Self::Idle => 0,
      Self::Hover => 1,
      Self::Armed => 2,
    }
  }
}

struct PillSpec<'a> {
  id: &'static str,
  width: Pixels,
  bg: Rgba,
  fg: Rgba,
  swap_key: u64,
  shown: String,
  aria_label: &'a str,
  enabled: bool,
  truncate: bool,
  disarm: Option<Category>,
}

struct SegmentStyle {
  id: &'static str,
  selected: usize,
  gap: f32,
  policy: Spring,
}

struct OptionSpec {
  id: &'static str,
  index: usize,
  width: Pixels,
  label: String,
  active: bool,
  enabled: bool,
}

impl Settings {
  pub(super) fn row(
    &self,
    title: &'static str,
    description: String,
    icon: Option<&'static str>,
    control: impl IntoElement,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let icon = icon.map(|path| {
      div()
        .flex()
        .items_center()
        .justify_center()
        .size(px(36.))
        .flex_shrink_0()
        .rounded(px(8.))
        .bg(self.colors.fill)
        .child(
          svg()
            .path(path)
            .size(px(18.))
            .text_color(self.colors.secondary),
        )
    });
    self
      .row_content(title, description, icon, control, window, cx)
      .min_h(px(58.))
  }

  pub(super) fn setting_row(
    &self,
    title: &'static str,
    description: String,
    icon: Option<&'static str>,
    control: impl IntoElement,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let icon = icon.map(|path| {
      div()
        .self_start()
        .pt(px(1.))
        .flex_shrink_0()
        .child(svg().path(path).size(px(18.)).text_color(self.colors.muted))
    });
    self
      .row_content(title, description, icon, control, window, cx)
      .min_h(px(52.))
  }

  fn row_content(
    &self,
    title: &'static str,
    description: String,
    icon: Option<Div>,
    control: impl IntoElement,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let (caption, c) = self.theme_label(title);
    let animate = self.animate_descriptions();
    let layers = TextSwap::sample(
      (title, "desc"),
      hash_str(&description),
      description.clone(),
      ROW_DESC_SWAP,
      animate,
      window,
      cx,
    );
    let settled = layers.len() == 1 && layers[0].frame == Frame::VISIBLE;
    let desc_view = if settled {
      div()
        .max_w(px(420.))
        .text_color(c.muted)
        .text_size(px(12.))
        .line_height(px(17.))
        .child(description)
    } else {
      div()
        .relative()
        .max_w(px(420.))
        .text_color(c.muted)
        .text_size(px(12.))
        .line_height(px(17.))
        .child(div().opacity(0.).child(description))
        .children(layers.into_iter().map(|layer| {
          let single_line = measure_text(&layer.text, 12., FontWeight::NORMAL, window) <= px(360.);
          div()
            .absolute()
            .left_0()
            .right_0()
            .top(px(layer.frame.y))
            .opacity(layer.frame.opacity)
            .child(if single_line {
              layer.frame.label(layer.text).whitespace_nowrap()
            } else {
              div().child(layer.text)
            })
        }))
    };

    div()
      .w_full()
      .flex()
      .flex_shrink_0()
      .items_center()
      .gap(px(14.))
      .px(px(16.))
      .py(px(10.))
      .children(icon)
      .child(
        caption
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .gap(px(3.))
          .child(
            div()
              .text_size(px(14.))
              .line_height(px(18.))
              .font_weight(FontWeight::MEDIUM)
              .child(title),
          )
          .child(desc_view),
      )
      .child(control)
  }

  pub(super) fn toggle(
    &self,
    liked: bool,
    checked: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let label = if liked {
      "Download automatically"
    } else {
      "Show cached songs in library"
    };
    self
      .setting_switch(label, checked, true, window, cx)
      .on_click(cx.listener(move |view, _, _, cx| {
        view.pressed_toggle = None;
        view.change(
          |p| {
            if liked {
              p.download_likes = !checked
            } else {
              p.show_cached = !checked
            }
          },
          cx,
        )
      }))
  }

  /// The calling tab binds the click only when enabled.
  pub(super) fn setting_switch(
    &self,
    label: &'static str,
    checked: bool,
    enabled: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let c = self.colors;
    let hovered = enabled && self.hovered_toggle == Some(label);
    let pressed = enabled && self.pressed_toggle == Some(label);

    let target_track = if checked {
      if hovered {
        Rgba {
          a: c.accent_fill.a * 0.9,
          ..c.accent_fill
        }
      } else {
        c.accent_fill
      }
    } else if hovered {
      c.track_off_hover
    } else {
      c.track_off
    };
    let track_bg = color_transition(
      (label, "track"),
      target_track,
      Duration::from_millis(200),
      Easing::EaseOut,
      window,
      cx,
    );

    let knob_policy = Transition::new(Duration::from_millis(300)).easing(SWITCH_EASE);
    let target_width = px(if pressed { 22. } else { 18. });
    let target_left = px(if checked {
      if pressed { 14. } else { 18. }
    } else {
      2.
    });
    let knob_w = transition(
      (label, "knob-w"),
      target_width,
      knob_policy.clone(),
      window,
      cx,
    );
    let knob_x = transition((label, "knob-x"), target_left, knob_policy, window, cx);
    let knob_bg = color_transition(
      (label, "knob-bg"),
      if checked { c.accent_ink } else { c.knob_off },
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );

    let knob_shadow = (!c.dark).then(|| {
      vec![BoxShadow {
        color: rgba(if checked { 0x00000033 } else { 0x0000001f }).into(),
        offset: point(px(0.), px(1.)),
        blur_radius: px(if checked { 3. } else { 2. }),
        spread_radius: px(0.),
        inset: false,
      }]
    });

    div()
      .id(label)
      .role(Role::Switch)
      .aria_label(label)
      .aria_toggled(if checked {
        Toggled::True
      } else {
        Toggled::False
      })
      .when(!enabled, |toggle| toggle.opacity(0.4))
      .relative()
      .flex_shrink_0()
      .w(px(38.))
      .h(px(22.))
      .rounded_full()
      .bg(track_bg)
      .when(enabled, |toggle| {
        toggle
          .tab_index(0)
          .cursor_pointer()
          .on_hover(cx.listener(move |view, on: &bool, _, cx| {
            view.hovered_toggle = on.then_some(label);
            if !*on && view.pressed_toggle == Some(label) {
              view.pressed_toggle = None;
            }
            cx.notify();
          }))
          .on_mouse_down(
            MouseButton::Left,
            cx.listener(move |view, _, _, cx| {
              view.pressed_toggle = Some(label);
              cx.notify();
            }),
          )
          .on_mouse_up(
            MouseButton::Left,
            cx.listener(move |view, _, _, cx| {
              if view.pressed_toggle == Some(label) {
                view.pressed_toggle = None;
                cx.notify();
              }
            }),
          )
          .on_mouse_up_out(
            MouseButton::Left,
            cx.listener(move |view, _, _, cx| {
              if view.pressed_toggle == Some(label) {
                view.pressed_toggle = None;
                cx.notify();
              }
            }),
          )
      })
      .child(
        div()
          .absolute()
          .left(knob_x)
          .top(px(2.))
          .w(knob_w)
          .h(px(18.))
          .rounded_full()
          .bg(knob_bg)
          .when_some(knob_shadow, |knob, shadow| knob.shadow(shadow)),
      )
  }

  pub(super) fn limits(
    &self,
    downloads: bool,
    prefs: &Preferences,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let (id, values, current) = if downloads {
      ("downloads-limit", [2, 5, 20, 0], prefs.download_limit)
    } else {
      ("cache-limit", [1, 3, 10, 0], prefs.cache_limit)
    };
    let enabled = !downloads || prefs.download_likes;
    let selected = values
      .iter()
      .position(|gb| *gb * GB == current)
      .unwrap_or(1);
    let labels = values.map(|gb| {
      if gb == 0 {
        "No limit".to_owned()
      } else {
        format!("{gb} GB")
      }
    });
    let widths: [Pixels; 4] = std::array::from_fn(|i| {
      window.pixel_snap(measure_text(&labels[i], 12., FontWeight::SEMIBOLD, window) + px(24.))
    });
    let opacity = transition(
      (id, "opacity"),
      if enabled { 1_f32 } else { 0.5 },
      Transition::new(Duration::from_millis(150)).easing(Easing::EaseOut),
      window,
      cx,
    );
    let policy = physics_spring(450., 32., 1.).with_epsilon(0.25);
    let mut group = self
      .segments(
        &widths,
        SegmentStyle {
          id,
          selected,
          gap: 2.,
          policy,
        },
        window,
        cx,
      )
      .opacity(opacity);
    for (index, (gb, label)) in values.into_iter().zip(labels).enumerate() {
      group = group.child(
        self
          .option(
            OptionSpec {
              id,
              index,
              width: widths[index],
              label,
              active: selected == index,
              enabled,
            },
            window,
            cx,
          )
          .font_weight(FontWeight::SEMIBOLD)
          .text_size(px(12.))
          .when(enabled, |button| {
            button
              .cursor_pointer()
              .tab_index(0)
              .on_click(cx.listener(move |view, _, _, cx| {
                view.change(
                  |p| {
                    if downloads {
                      p.download_limit = gb * GB
                    } else {
                      p.cache_limit = gb * GB
                    }
                  },
                  cx,
                );
              }))
          }),
      );
    }
    group
  }

  pub(super) fn sign_out(
    &self,
    choice: SignOut,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let options = [
      (SignOut::Ask, "Ask"),
      (SignOut::Remove, "Remove"),
      (SignOut::Keep, "Keep"),
    ];
    let selected = options.iter().position(|(v, _)| *v == choice).unwrap();
    self.setting_segments(
      "on-sign-out",
      &options.map(|(_, label)| label),
      selected,
      true,
      window,
      cx,
      move |view, index, cx| view.change(|p| p.on_sign_out = options[index].0, cx),
    )
  }

  #[allow(clippy::too_many_arguments)]
  pub(super) fn setting_segments(
    &self,
    id: &'static str,
    labels: &[&str],
    selected: usize,
    enabled: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
    select: impl Fn(&mut Self, usize, &mut Context<Self>) + 'static,
  ) -> Div {
    if selected >= labels.len() {
      return div();
    }
    let widths: Vec<_> = labels
      .iter()
      .map(|label| {
        window.pixel_snap(measure_text(label, 13., FontWeight::MEDIUM, window) + px(24.))
      })
      .collect();
    let policy = physics_spring(500., 38., 1.).with_epsilon(0.25);
    let mut group = self
      .segments(
        &widths,
        SegmentStyle {
          id,
          selected,
          gap: 0.,
          policy,
        },
        window,
        cx,
      )
      .when(!enabled, |group| group.opacity(0.5));
    let select = std::rc::Rc::new(select);
    for (index, &label) in labels.iter().enumerate() {
      let select = select.clone();
      group = group.child(
        self
          .option(
            OptionSpec {
              id,
              index,
              width: widths[index],
              label: label.to_owned(),
              active: index == selected,
              enabled,
            },
            window,
            cx,
          )
          .font_weight(FontWeight::MEDIUM)
          .when(enabled, |button| {
            button
              .cursor_pointer()
              .tab_index(0)
              .on_click(cx.listener(move |view, _, _, cx| select(view, index, cx)))
          }),
      );
    }
    group
  }

  fn segments(
    &self,
    widths: &[Pixels],
    style: SegmentStyle,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let gap = window.pixel_snap(px(style.gap));
    let offset = widths[..style.selected]
      .iter()
      .fold(px(0.), |x, w| x + *w + gap);
    let left = spring((style.id, "left"), offset, style.policy, window, cx);
    let width = spring(
      (style.id, "width"),
      widths[style.selected],
      style.policy,
      window,
      cx,
    );
    div()
      .flex()
      .relative()
      .flex_shrink_0()
      .p(px(3.))
      .gap(gap)
      .bg(self.colors.fill)
      .rounded(px(12.))
      .child(
        div()
          .absolute()
          .left(left + px(3.))
          .top(px(3.))
          .w(width)
          .h(px(28.))
          .bg(self.colors.hover)
          .rounded(px(8.)),
      )
  }

  fn option(&self, spec: OptionSpec, window: &mut Window, cx: &mut Context<Self>) -> Stateful<Div> {
    let c = self.colors;
    let id = spec.id;
    let index = spec.index;
    let hovered = spec.enabled && self.hovered_option == Some((id, index));
    let fg = color_transition(
      (id, format!("fg-{index}")),
      if spec.active || hovered {
        c.primary
      } else {
        c.secondary
      },
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    div()
      .id((id, index))
      .role(Role::Button)
      .aria_selected(spec.active)
      .aria_label(spec.label.clone())
      .flex()
      .items_center()
      .justify_center()
      .w(spec.width)
      .h(px(28.))
      .rounded(px(8.))
      .text_color(fg)
      .when(spec.enabled, |button| {
        button.on_hover(cx.listener(move |view, on: &bool, _, cx| {
          if *on {
            view.hovered_option = Some((id, index));
          } else if view.hovered_option == Some((id, index)) {
            view.hovered_option = None;
          }
          cx.notify();
        }))
      })
      .child(spec.label)
  }

  fn animated_pill(
    &self,
    spec: PillSpec<'_>,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let id = spec.id;
    let disarm = spec.disarm;
    let layers = TextSwap::sample(
      (id, "swap"),
      spec.swap_key,
      spec.shown,
      if disarm.is_some() {
        CONFIRM_SWAP
      } else {
        PILL_SWAP
      },
      true,
      window,
      cx,
    );
    div()
      .id(id)
      .role(Role::Button)
      .aria_label(spec.aria_label.to_owned())
      .relative()
      .flex_shrink_0()
      .w(spec.width)
      .h(px(PILL_HEIGHT))
      .rounded_full()
      .overflow_hidden()
      .bg(spec.bg)
      .text_color(spec.fg)
      .font_weight(FontWeight::MEDIUM)
      .when(spec.enabled, |b| {
        b.cursor_pointer()
          .tab_index(0)
          .on_hover(cx.listener(move |view, on: &bool, _, cx| {
            if *on {
              view.pill_enter(id, cx);
            } else {
              view.pill_leave(id, disarm, cx);
            }
          }))
          .on_mouse_move(
            cx.listener(move |view, event: &gpui::MouseMoveEvent, _, cx| {
              view.pill_move(id, event.position, cx);
            }),
          )
      })
      .children(layers.into_iter().map(|layer| {
        let label = if disarm.is_some() {
          layer.frame.label(layer.text).whitespace_nowrap()
        } else {
          div()
            .whitespace_nowrap()
            .when(spec.truncate, |text| text.max_w_full().truncate())
            .child(layer.text)
        };
        div()
          .absolute()
          .left_0()
          .right_0()
          .top(px(layer.frame.y))
          .h(px(PILL_HEIGHT))
          .px(px(PILL_PAD_X))
          .flex()
          .items_center()
          .justify_center()
          .opacity(layer.frame.opacity)
          .child(label)
      }))
  }

  pub(super) fn size_action(
    &self,
    kind: Category,
    usage: Usage,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let c = self.colors;
    let id = kind.folder();
    let cache = kind == Category::Cache;
    let action = if cache { "Clear" } else { "Remove" };
    let enabled = usage.count > 0 || usage.bytes > 0;
    let tweened = tween_number((id, "bytes"), usage.bytes as f32, window, cx)
      .max(0.)
      .round() as u64;
    let label = format_bytes(tweened);
    let confirm = format!("{action} {}", format_bytes(usage.bytes));

    let mode = if !enabled {
      ConfirmMode::Idle
    } else if self.armed == Some(kind) {
      ConfirmMode::Armed
    } else if self.hovered_pill == Some(id) {
      ConfirmMode::Hover
    } else {
      ConfirmMode::Idle
    };

    let (target_bg, target_fg) = match mode {
      ConfirmMode::Idle => (c.fill, c.secondary),
      ConfirmMode::Hover => (c.danger_tint, c.danger_text),
      ConfirmMode::Armed => (c.danger_fill, rgb(0xffffff)),
    };
    let bg = color_transition(
      (id, "bg"),
      target_bg,
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let fg = color_transition(
      (id, "fg"),
      target_fg,
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );

    let pad = px(PILL_PAD_X * 2. + 2.);
    let idle_w = measure_text(&label, 13., FontWeight::MEDIUM, window).max(measure_text(
      action,
      13.,
      FontWeight::MEDIUM,
      window,
    )) + pad;
    let target_w = if mode == ConfirmMode::Armed {
      idle_w.max(measure_text(&confirm, 13., FontWeight::MEDIUM, window) + pad)
    } else {
      idle_w
    };
    let width = transition(
      (id, "w"),
      target_w,
      smooth(Duration::from_millis(280)),
      window,
      cx,
    );

    let shown = match mode {
      ConfirmMode::Idle => label.clone(),
      ConfirmMode::Hover => action.to_owned(),
      ConfirmMode::Armed => confirm.clone(),
    };
    let aria = if !enabled {
      label
    } else if mode == ConfirmMode::Armed {
      confirm
    } else {
      action.to_owned()
    };

    self
      .animated_pill(
        PillSpec {
          id,
          width,
          bg,
          fg,
          swap_key: mode.key(),
          shown,
          aria_label: &aria,
          enabled,
          truncate: false,
          disarm: Some(kind),
        },
        window,
        cx,
      )
      .when(enabled, |button| {
        button.on_click(cx.listener(move |view, _, _, cx| view.confirm_clear(kind, cx)))
      })
  }

  fn location_pill(
    &self,
    id: &'static str,
    label: String,
    action: &'static str,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let c = self.colors;
    let active = self.hovered_pill == Some(id);
    let bg = color_transition(
      (id, "bg"),
      if active { c.border_alpha } else { c.fill },
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let fg = color_transition(
      (id, "fg"),
      if active { c.primary } else { c.secondary },
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let target_w = (measure_text(&label, 13., FontWeight::MEDIUM, window).max(measure_text(
      action,
      13.,
      FontWeight::MEDIUM,
      window,
    )) + px(PILL_PAD_X * 2. + 2.))
    .min(px(220.));
    let width = transition(
      (id, "w"),
      target_w,
      smooth(Duration::from_millis(280)),
      window,
      cx,
    );
    let shown = if active { action.to_owned() } else { label };
    let key = hash_str(&shown);

    self.animated_pill(
      PillSpec {
        id,
        width,
        bg,
        fg,
        swap_key: key,
        shown,
        aria_label: action,
        enabled: true,
        truncate: true,
        disarm: None,
      },
      window,
      cx,
    )
  }

  pub(super) fn folder_button(
    &self,
    cache: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let id = if cache {
      "open-cache"
    } else {
      "open-downloads"
    };
    let c = self.colors;
    let hover = self.hovered_folder == Some(id);
    let label = "Open folder";
    let label_w = measure_text(label, 12., FontWeight::MEDIUM, window);
    let collapsed = px(FOLDER_ICON_BOX + FOLDER_PAD_RIGHT);
    let expanded = px(FOLDER_PAD_LEFT) + label_w + px(FOLDER_ICON_BOX + FOLDER_PAD_RIGHT);
    let width = transition(
      (id, "w"),
      if hover { expanded } else { collapsed },
      smooth(Duration::from_millis(400)),
      window,
      cx,
    );
    let bg = color_transition(
      (id, "bg"),
      if hover {
        c.fill
      } else {
        Rgba { a: 0., ..c.fill }
      },
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let fg = color_transition(
      (id, "fg"),
      if hover { c.primary } else { c.muted },
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let reveal = transition(
      (id, "reveal"),
      if hover { 1_f32 } else { 0. },
      smooth(Duration::from_millis(300)),
      window,
      cx,
    );
    let label_frame = Frame {
      opacity: reveal.clamp(0., 1.),
      blur: if cx.reduce_motion() {
        0.
      } else {
        ((1. - reveal) * 0.6).clamp(0., 1.)
      },
      ..Frame::VISIBLE
    };
    let slide_x = if cx.reduce_motion() {
      0.
    } else {
      (1. - reveal) * 8.
    };

    div()
      .id(id)
      .role(Role::Button)
      .aria_label(if cache {
        "Open cache folder"
      } else {
        "Open downloads folder"
      })
      .tab_index(0)
      .cursor_pointer()
      .relative()
      .flex_shrink_0()
      .rounded_full()
      .w(width)
      .h(px(FOLDER_ICON_BOX))
      .overflow_hidden()
      .bg(bg)
      .text_color(fg)
      .on_hover(cx.listener(move |view, on: &bool, _, cx| {
        if *on {
          view.hovered_folder = Some(id);
        } else if view.hovered_folder == Some(id) {
          view.hovered_folder = None;
        }
        cx.notify();
      }))
      .on_click(cx.listener(move |view, _, _, cx| {
        if let Ok(store) = &view.store {
          match store.prepare() {
            Ok(root) => cx.open_with_system(&root.join(if cache { "cache" } else { "downloads" })),
            Err(e) => {
              view.error(e);
              cx.notify();
            }
          }
        }
      }))
      .when(reveal > 0.01, |button| {
        button.child(
          div()
            .absolute()
            .right(px(FOLDER_ICON_BOX + FOLDER_PAD_RIGHT - slide_x))
            .top_0()
            .h(px(FOLDER_ICON_BOX))
            .flex()
            .items_center()
            .text_size(px(12.))
            .font_weight(FontWeight::MEDIUM)
            .opacity(label_frame.opacity)
            .child(label_frame.label(label).whitespace_nowrap()),
        )
      })
      .child(
        div()
          .absolute()
          .right(px(FOLDER_PAD_RIGHT))
          .top_0()
          .size(px(FOLDER_ICON_BOX))
          .flex()
          .items_center()
          .justify_center()
          .child(svg().path("settings/folder.svg").size(px(16.))),
      )
  }

  pub(super) fn location(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let custom = self.store.as_ref().is_ok_and(|s| s.custom());
    let location_label = if custom {
      short_path(&self.store.as_ref().unwrap().root())
    } else {
      "Default".to_owned()
    };
    div()
      .flex()
      .gap(px(8.))
      .flex_shrink_0()
      .when(custom, |row| {
        row.child(
          self
            .location_pill("reset-location", "Reset".to_owned(), "Reset", window, cx)
            .on_click(cx.listener(|view, _, _, cx| {
              view.pill_settle("reset-location", cx);
              view.set_screen(Screen::Move(None));
              cx.notify();
            })),
        )
      })
      .child(
        self
          .location_pill("location", location_label, "Change", window, cx)
          .on_click(cx.listener(|view, _, _, cx| view.pick(cx))),
      )
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::path::PathBuf;

  #[test]
  fn short_path_keeps_the_last_two_segments() {
    assert_eq!(short_path(&PathBuf::from("/a/b/c/d")), "…/c/d");
    assert_eq!(short_path(&PathBuf::from("/media")), "/media");
  }
}
