use std::{path::Path, time::Duration};

use gpui::{
  Context, Div, FontWeight, Pixels, Rgba, Role, Stateful, Window, div, prelude::*, px, rgb,
};
use gpui_base::motion::{Easing, Transition, transition};

use super::super::{
  Screen, Settings,
  controls::{OptionSpec, SegmentStyle, hash_str, measure_text},
};
use crate::{
  features::storage::{Category, GB, Preferences, SignOut, Usage, format_bytes},
  shared::motion::{
    CONFIRM_SWAP, ControlMotion, Frame, PILL_SWAP, color_transition, physics_spring, smooth,
    state_switch, tween_number,
  },
};

const FOLDER_ICON_BOX: f32 = 28.;
const FOLDER_PAD_LEFT: f32 = 10.;
const FOLDER_PAD_RIGHT: f32 = 4.;
const PILL_HEIGHT: f32 = 30.;
const PILL_PAD_X: f32 = 12.;

fn short_path(path: &Path) -> String {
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

impl Settings {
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
    self.setting_switch(label, checked, true, window, cx, move |view, cx| {
      view.change(
        |p| {
          if liked {
            p.download_likes = !p.download_likes
          } else {
            p.show_cached = !p.show_cached
          }
        },
        cx,
      )
    })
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
              .when(!self.passive_body, |element| element.cursor_pointer())
              .when(!self.passive_body, |element| element.tab_index(0))
              .when(!self.passive_body, |element| {
                element.on_click(cx.listener(move |view, _, _, cx| {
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
              })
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

  fn animated_pill(
    &self,
    spec: PillSpec<'_>,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let id = spec.id;
    let disarm = spec.disarm;
    let truncate = spec.truncate;
    let layers = state_switch(
      (id, "swap"),
      spec.swap_key,
      spec.shown,
      px(PILL_HEIGHT),
      if disarm.is_some() {
        CONFIRM_SWAP
      } else {
        PILL_SWAP
      },
      window,
      cx,
      |layer| {
        let label = if disarm.is_some() {
          layer.frame.label(layer.text).whitespace_nowrap()
        } else {
          div()
            .whitespace_nowrap()
            .when(truncate, |text| text.max_w_full().truncate())
            .child(layer.text)
        };
        div()
          .w_full()
          .px(px(PILL_PAD_X))
          .flex()
          .items_center()
          .justify_center()
          .child(label)
      },
    );
    div()
      .id(id)
      .when(!self.passive_body, |element| element.role(Role::Button))
      .when(!self.passive_body, |element| {
        element.aria_label(spec.aria_label.to_owned())
      })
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
        b.when(!self.passive_body, |element| element.cursor_pointer())
          .when(!self.passive_body, |element| element.tab_index(0))
          .when(!self.passive_body, |element| {
            element.press_motion(window, cx)
          })
          .when(!self.passive_body, |element| {
            element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
              if *on {
                view.pill_enter(id, cx);
              } else {
                view.pill_leave(id, disarm, cx);
              }
            }))
          })
          .when(!self.passive_body, |element| {
            element.on_mouse_move(
              cx.listener(move |view, event: &gpui::MouseMoveEvent, _, cx| {
                view.pill_move(id, event.position, cx);
              }),
            )
          })
      })
      .children(layers)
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
        button.when(!self.passive_body, |element| {
          element.on_click(cx.listener(move |view, _, _, cx| view.confirm_clear(kind, cx)))
        })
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
      .when(!self.passive_body, |element| element.role(Role::Button))
      .when(!self.passive_body, |element| {
        element.aria_label(if cache {
          "Open cache folder"
        } else {
          "Open downloads folder"
        })
      })
      .when(!self.passive_body, |element| element.tab_index(0))
      .when(!self.passive_body, |element| element.cursor_pointer())
      .relative()
      .flex_shrink_0()
      .rounded_full()
      .w(width)
      .h(px(FOLDER_ICON_BOX))
      .overflow_hidden()
      .when(!self.passive_body, |element| {
        element.press_motion(window, cx)
      })
      .bg(bg)
      .text_color(fg)
      .when(!self.passive_body, |element| {
        element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
          if *on {
            view.hovered_folder = Some(id);
          } else if view.hovered_folder == Some(id) {
            view.hovered_folder = None;
          }
          cx.notify();
        }))
      })
      .when(!self.passive_body, |element| {
        element.on_click(cx.listener(move |view, _, _, cx| {
          if let Ok(store) = &view.store {
            match store.prepare() {
              Ok(root) => {
                cx.open_with_system(&root.join(if cache { "cache" } else { "downloads" }))
              }
              Err(e) => {
                view.error(e);
                cx.notify();
              }
            }
          }
        }))
      })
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
          .child(
            self
              .wave_icon("settings/folder.svg", fg, move |p| {
                if hover { p.primary } else { p.muted }
              })
              .size(px(16.)),
          ),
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
            .when(!self.passive_body, |element| {
              element.on_click(cx.listener(|view, _, _, cx| {
                view.pill_settle("reset-location", cx);
                view.set_screen(Screen::Move(None));
                cx.notify();
              }))
            }),
        )
      })
      .child(
        self
          .location_pill("location", location_label, "Change", window, cx)
          .when(!self.passive_body, |element| {
            element.on_click(cx.listener(|view, _, _, cx| view.pick(cx)))
          }),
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
