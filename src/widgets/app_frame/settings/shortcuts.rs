//! Mirrors the Electron shortcut editor. All interactions stay inside this preview.
mod model;
use super::{Settings, controls::measure_text};
use crate::shared::motion::{
  ACCENT_EASE, CONFIRM_SWAP, ControlMotion, TextSwap, color_transition, physics_spring,
};
use gpui::{
  Context, Div, Entity, FontWeight, KeyDownEvent, Modifiers, MouseButton, Role, Task, Window, div,
  prelude::*, px, rgb, rgba,
};
use gpui_base::{
  input::{Input, InputEditorStyle, InputEvent, InputState},
  motion::{Easing, Transition, spring, transition},
};
use model::{ROWS, Scope};
use std::time::{Duration, Instant};

const VOLUME: &str = "volume hotkeys when the key is held keep changing once per press volume step";
pub(super) fn matches_query(query: &str) -> bool {
  "keyboard shortcuts".contains(query)
    || VOLUME.contains(query)
    || ROWS.iter().any(|r| r.matches(query, r.default))
}

fn modifiers(m: Modifiers) -> Vec<&'static str> {
  [
    (m.control, "Control"),
    (m.alt, "Alt"),
    (m.shift, "Shift"),
    (m.platform, "Command"),
  ]
  .into_iter()
  .filter_map(|(on, label)| on.then_some(label))
  .collect()
}

fn label(key: &str) -> &str {
  match key {
    "Control" => "Ctrl",
    "Command" if cfg!(target_os = "macos") => "⌘",
    "Command" => "Win",
    "Shift" if cfg!(target_os = "macos") => "⇧",
    "Alt" if cfg!(target_os = "macos") => "⌥",
    _ => key,
  }
}

pub(super) struct Editor {
  input: Entity<InputState>,
  scope: Scope,
  values: Vec<String>,
  recording: Option<usize>,
  hovered: Option<usize>,
  held: Modifiers,
  error: Option<String>,
  error_timer: Option<Task<()>>,
  entered: Option<Instant>,
  reset_armed: bool,
  reset_timer: Option<Task<()>>,
  undo: Option<Vec<String>>,
  hold: usize,
  step: usize,
}

impl Editor {
  pub(super) fn new(
    _app_id: &'static str,
    window: &mut Window,
    cx: &mut Context<Settings>,
  ) -> Self {
    let input = cx.new(|cx| InputState::new(window, cx).placeholder("Search shortcuts..."));
    cx.subscribe(&input, |view, _, event, cx| {
      if matches!(event, InputEvent::Change) {
        view.shortcut_editor.cancel();
        view.shortcut_editor.entered = Some(Instant::now());
        view.scroll.reset();
        cx.notify();
      }
    })
    .detach();
    cx.observe_window_activation(window, |view, window, cx| {
      if !window.is_window_active() && view.shortcut_editor.recording() {
        view.shortcut_editor.cancel();
        cx.notify();
      }
    })
    .detach();
    Self {
      input,
      scope: Scope::Main,
      values: model::defaults(),
      recording: None,
      hovered: None,
      held: Modifiers::default(),
      error: None,
      error_timer: None,
      entered: None,
      reset_armed: false,
      reset_timer: None,
      undo: None,
      hold: 0,
      step: 2,
    }
  }
  pub(super) fn recording(&self) -> bool {
    self.recording.is_some()
  }
  pub(super) fn cancel(&mut self) {
    self.recording = None;
    self.held = Modifiers::default();
    self.error = None;
    self.error_timer = None;
    self.reset_armed = false;
    self.reset_timer = None;
  }
}

impl Settings {
  pub(super) fn shortcut_modifiers(&mut self, held: Modifiers, cx: &mut Context<Self>) {
    self.shortcut_editor.held = held;
    cx.notify();
  }

  pub(super) fn record_shortcut(&mut self, event: &KeyDownEvent, cx: &mut Context<Self>) {
    let editor = &mut self.shortcut_editor;
    let Some(i) = editor.recording else { return };
    let key = event.keystroke.key.as_str();
    if key == "escape" {
      editor.cancel();
    } else if !event.is_held
      && let Some(key) = model::key_name(key)
    {
      let mods = modifiers(event.keystroke.modifiers);
      match model::candidate(i, &editor.values, &mods, &key) {
        Ok(value) => {
          editor.values[i] = value;
          editor.undo = None;
          editor.cancel();
        }
        Err(message) => {
          editor.error = Some(message);
          editor.error_timer = Some(cx.spawn(async move |view, cx| {
            cx.background_executor()
              .timer(Duration::from_millis(2500))
              .await;
            let _ = view.update(cx, |view, cx| {
              view.shortcut_editor.error = None;
              cx.notify();
            });
          }));
        }
      }
    }
    cx.notify();
  }

  fn shortcut_tabs(&self, searching: bool, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let mut group = div()
      .flex()
      .relative()
      .flex_shrink_0()
      .p(px(3.))
      .rounded(px(12.))
      .bg(c.fill);
    let mut left = px(3.);
    for (i, scope) in Scope::ALL.into_iter().enumerate() {
      let count = ROWS
        .iter()
        .filter(|row| row.scope == scope)
        .count()
        .to_string();
      let width = measure_text(scope.label(), 13., FontWeight::MEDIUM, window)
        + measure_text(&count, 12., FontWeight::NORMAL, window)
        + px(30.);
      let active = self.shortcut_editor.scope == scope && !searching;
      if active {
        let policy = physics_spring(500., 35., 0.7).with_epsilon(0.25);
        let x = spring("shortcut-scope-x", left, policy, window, cx);
        let w = spring("shortcut-scope-width", width, policy, window, cx);
        group = group.child(
          div()
            .absolute()
            .left(x)
            .top(px(3.))
            .w(w)
            .h(px(28.))
            .rounded(px(8.))
            .bg(c.hover),
        );
      }
      group = group.child(
        div()
          .id(("shortcut-scope", i))
          .when(!self.passive_body, |element| element.role(Role::Button))
          .when(!self.passive_body, |element| element.aria_selected(active))
          .when(!self.passive_body, |element| {
            element.aria_label(scope.label())
          })
          .when(!self.passive_body, |element| element.tab_index(0))
          .when(!self.passive_body, |element| element.cursor_pointer())
          .flex()
          .items_center()
          .justify_center()
          .gap(px(6.))
          .h(px(28.))
          .w(width)
          .text_color(if active { c.primary } else { c.secondary })
          .when(!self.passive_body, |element| {
            element.pointer_motion(window, cx)
          })
          .child(div().font_weight(FontWeight::MEDIUM).child(scope.label()))
          .child(
            div()
              .text_size(px(12.))
              .text_color(if active { c.secondary } else { c.muted })
              .child(count),
          )
          .when(!self.passive_body, |element| {
            element.on_click(cx.listener(move |v, _, window, cx| {
              let e = &mut v.shortcut_editor;
              e.cancel();
              e.entered = Some(Instant::now());
              e.scope = scope;
              e.input
                .update(cx, |input, cx| input.set_value("", window, cx));
              v.scroll.reset();
              cx.notify();
            }))
          }),
      );
      left += width;
    }
    group
  }

  fn shortcut_toolbar(&self, searching: bool, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let e = &self.shortcut_editor;
    let field = e.input.clone();
    let reset = if e.undo.is_some() {
      "Undo"
    } else if e.reset_armed {
      "Confirm"
    } else if self.hovered_pill == Some("shortcut-reset") {
      "Reset all shortcuts"
    } else {
      "Reset defaults"
    };
    let (mode, bg, fg) = if e.undo.is_some() {
      (3, c.fill, c.secondary)
    } else if e.reset_armed {
      (2, c.danger_fill, rgb(0xffffff))
    } else if self.hovered_pill == Some("shortcut-reset") {
      (1, c.danger_tint, c.danger_text)
    } else {
      (0, c.fill, c.secondary)
    };
    let layers = TextSwap::sample(
      ("shortcut-reset", "label"),
      mode,
      reset,
      CONFIRM_SWAP,
      true,
      window,
      cx,
    );
    let background = color_transition(
      ("shortcut-reset", "bg"),
      bg,
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let foreground = color_transition(
      ("shortcut-reset", "fg"),
      fg,
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let field_focused = field.clone();
    let field_clear = field.clone();
    div()
      .flex()
      .w_full()
      .items_center()
      .gap(px(8.))
      .mt(px(8.))
      .mb(px(16.))
      .child(self.shortcut_tabs(searching, window, cx))
      .child(
        div()
          .flex_1()
          .min_w_0()
          .ml(px(4.))
          .h(px(34.))
          .flex()
          .items_center()
          .gap(px(8.))
          .bg(c.fill)
          .rounded(px(10.))
          .px(px(12.))
          .when(!self.passive_body, |element| element.cursor_text())
          .overflow_hidden()
          .when(!self.passive_body, |element| {
            element.on_mouse_down(MouseButton::Left, move |_, w, cx| {
              field_focused.update(cx, |input, cx| input.focus(w, cx))
            })
          })
          .child(
            self
              .wave_icon("settings/shortcuts/Search2Line.svg", c.muted, |p| p.muted)
              .size(px(15.)),
          )
          .child(div().flex_1().min_w_0().h(px(20.)).when_else(
            !self.passive_body,
            |slot| slot.child(Input::new(&field)),
            |slot| slot.child(field.read(cx).value().to_string()),
          ))
          .when(!field.read(cx).value().is_empty(), |bar| {
            bar.child(
              div()
                .id("shortcut-clear")
                .when(!self.passive_body, |element| {
                  element.pointer_motion(window, cx)
                })
                .when(!self.passive_body, |element| element.role(Role::Button))
                .when(!self.passive_body, |element| {
                  element.aria_label("Clear search")
                })
                .when(!self.passive_body, |element| element.cursor_pointer())
                .when(!self.passive_body, |element| {
                  element.on_click(move |_, w, cx| {
                    field_clear.update(cx, |input, cx| input.set_value("", w, cx))
                  })
                })
                .child(
                  self
                    .wave_icon("settings/close.svg", c.muted, |p| p.muted)
                    .size(px(14.)),
                ),
            )
          }),
      )
      .child(
        div()
          .id("shortcut-reset")
          .when(!self.passive_body, |element| {
            element.press_motion(window, cx)
          })
          .when(!self.passive_body, |element| element.role(Role::Button))
          .when(!self.passive_body, |element| element.aria_label(reset))
          .when(!self.passive_body, |element| element.tab_index(0))
          .h(px(34.))
          .w(measure_text("Reset all shortcuts", 13., FontWeight::MEDIUM, window) + px(24.))
          .flex()
          .items_center()
          .justify_center()
          .flex_shrink_0()
          .when(!self.passive_body, |element| element.cursor_pointer())
          .rounded_full()
          .relative()
          .overflow_hidden()
          .bg(background)
          .text_color(foreground)
          .font_weight(FontWeight::MEDIUM)
          .when(!self.passive_body, |element| {
            element.on_hover(cx.listener(|v, hover: &bool, _, cx| {
              if *hover {
                v.pill_enter("shortcut-reset", cx);
              } else {
                v.shortcut_editor.reset_armed = false;
                v.shortcut_editor.reset_timer = None;
                v.pill_leave("shortcut-reset", None, cx);
                cx.notify();
              }
            }))
          })
          .when(!self.passive_body, |element| {
            element.on_mouse_move(cx.listener(|v, event: &gpui::MouseMoveEvent, _, cx| {
              v.pill_move("shortcut-reset", event.position, cx)
            }))
          })
          .when(!self.passive_body, |element| {
            element.on_click(cx.listener(|v, _, _, cx| {
              v.pill_settle("shortcut-reset", cx);
              let e = &mut v.shortcut_editor;
              if let Some(previous) = e.undo.take() {
                e.values = previous;
              } else if e.reset_armed {
                e.undo = Some(std::mem::replace(&mut e.values, model::defaults()));
                e.cancel();
              } else {
                e.reset_armed = true;
                e.reset_timer = Some(cx.spawn(async move |view, cx| {
                  cx.background_executor().timer(super::DISARM_AFTER).await;
                  let _ = view.update(cx, |v, cx| {
                    v.shortcut_editor.reset_armed = false;
                    cx.notify();
                  });
                }));
              }
              cx.notify();
            }))
          })
          .children(layers.into_iter().map(|layer| {
            div()
              .absolute()
              .left_0()
              .right_0()
              .top(px(layer.frame.y))
              .h(px(34.))
              .flex()
              .items_center()
              .justify_center()
              .opacity(layer.frame.opacity)
              .child(layer.frame.label(layer.text).whitespace_nowrap())
          })),
      )
  }

  fn shortcut_card(
    &self,
    i: usize,
    compact: bool,
    enabled: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let c = self.colors;
    let e = &self.shortcut_editor;
    let row = &ROWS[i];
    let recording = enabled && e.recording == Some(i);
    let hover = enabled && e.hovered == Some(i);
    let error = e.error.as_ref().filter(|_| recording);
    let fill = color_transition(
      ("shortcut-card", format!("bg-{i}")),
      if hover { c.hover } else { c.fill },
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    let badge = match row.scope {
      Scope::Main => c.muted,
      Scope::Overlay => rgb(0xd8b4fe),
      Scope::Global => rgb(0xfcd34d),
    };
    let chord = &e.values[i];
    let chips: Vec<String> = if recording {
      let held = modifiers(e.held)
        .into_iter()
        .map(label)
        .collect::<Vec<_>>()
        .join(" + ");
      vec![if held.is_empty() {
        if compact {
          "···".into()
        } else {
          "Press keys...".into()
        }
      } else {
        format!("{held} + ...")
      }]
    } else if compact {
      vec![
        chord
          .split('+')
          .map(|key| match key {
            "Control" => "Ctrl",
            "Command" => "Cmd",
            _ => key,
          })
          .collect::<Vec<_>>()
          .join(" + "),
      ]
    } else if chord.is_empty() {
      vec!["Not set".into()]
    } else {
      chord.split('+').map(|s| label(s).to_owned()).collect()
    };
    let chip_bg = if error.is_some() {
      rgba(0xbe123ce6)
    } else if compact {
      gpui::Rgba {
        a: if !enabled {
          0.10
        } else if recording || hover {
          0.20
        } else {
          0.14
        },
        ..c.primary
      }
    } else if chord.is_empty() && !recording {
      rgba(if c.dark { 0x00000040 } else { 0x0000000d })
    } else {
      rgba(match (c.dark, hover) {
        (true, true) => 0x00000080,
        (true, false) => 0x00000066,
        (false, true) => 0x0000001f,
        (false, false) => 0x00000014,
      })
    };
    let size = if compact { 12. } else { 13. };
    let height = px(if compact { 28. } else { 30. });
    let padding = px(if compact || recording { 12. } else { 10. });
    let width = chips.iter().fold(px(-4.), |w, k| {
      w + px(4.) + (measure_text(k, size, FontWeight::MEDIUM, window) + padding * 2.).max(px(30.))
    });
    let width = transition(
      ("shortcut-card", format!("w-{i}")),
      width,
      Transition::new(Duration::from_millis(220)).easing(ACCENT_EASE),
      window,
      cx,
    );
    let caps = div()
      .flex()
      .gap(px(4.))
      .items_center()
      .h(height)
      .w(width)
      .overflow_hidden()
      .text_color(if !enabled {
        c.muted
      } else if error.is_some() {
        rgb(0xffffff)
      } else if recording {
        c.secondary
      } else if chord.is_empty() {
        c.muted
      } else {
        c.primary
      })
      .children(chips.into_iter().map(|chip| {
        div()
          .flex()
          .items_center()
          .justify_center()
          .h(height)
          .min_w(px(30.))
          .flex_shrink_0()
          .px(padding)
          .text_size(px(size))
          .rounded(px(8.))
          .bg(chip_bg)
          .font_weight(FontWeight::MEDIUM)
          .whitespace_nowrap()
          .child(chip)
      }));
    let button = div()
      .id(("shortcut-card", i))
      .when(!self.passive_body, |element| element.role(Role::Button))
      .when(!self.passive_body, |element| {
        element.aria_label(format!(
          "{}: {}, {}",
          row.scope.label(),
          row.title,
          if recording {
            "Press keys..."
          } else if chord.is_empty() {
            "Not set"
          } else {
            chord.as_str()
          }
        ))
      })
      .flex()
      .items_center()
      .gap(px(14.))
      .relative()
      .flex_shrink_0()
      .when(!compact, |card| {
        card
          .min_h(px(50.))
          .pl(px(12.))
          .pr(px(8.))
          .py(px(8.))
          .rounded(px(14.))
          .bg(fill)
          .child(
            div()
              .size(px(22.))
              .flex()
              .items_center()
              .justify_center()
              .child(
                self
                  .wave_icon(row.icon, c.primary, |p| p.primary)
                  .size(px(20.)),
              )
              .mr(px(-4.)),
          )
          .child(
            div()
              .flex()
              .flex_col()
              .gap(px(2.))
              .font_weight(FontWeight::MEDIUM)
              .child(
                div()
                  .line_height(px(17.5))
                  .text_size(px(14.))
                  .whitespace_nowrap()
                  .child(row.title),
              )
              .child(
                div()
                  .line_height(px(11.))
                  .text_size(px(11.))
                  .text_color(badge)
                  .child(row.scope.label()),
              ),
          )
      })
      .child(caps)
      .when_some(error, |card, msg| {
        card.child(gpui::deferred(
          div()
            .absolute()
            .right_0()
            .top(px(if compact { 36. } else { 52. }))
            .bg(rgb(0xe11d48))
            .rounded(px(8.))
            .px(px(10.))
            .py(px(6.))
            .text_color(rgb(0xffffff))
            .text_size(px(12.))
            .whitespace_nowrap()
            .child(msg.clone()),
        ))
      })
      .when(recording, |card| {
        card.when(!self.passive_body, |element| {
          element.on_mouse_down_out(cx.listener(move |v, _, _, cx| {
            if v.shortcut_editor.recording == Some(i) {
              v.shortcut_editor.cancel();
              cx.notify();
            }
          }))
        })
      })
      .when(enabled, |card| {
        card
          .when(!self.passive_body, |element| element.tab_index(0))
          .when(!self.passive_body, |element| {
            element.press_motion(window, cx)
          })
          .when(!self.passive_body, |element| element.cursor_pointer())
          .when(!self.passive_body, |element| {
            element.on_hover(cx.listener(move |v, on: &bool, _, cx| {
              if *on {
                v.shortcut_editor.hovered = Some(i)
              } else if v.shortcut_editor.hovered == Some(i) {
                v.shortcut_editor.hovered = None;
              }
              cx.notify();
            }))
          })
          .when(!self.passive_body, |element| {
            element.on_click(cx.listener(move |v, _, _, cx| {
              let e = &mut v.shortcut_editor;
              let was = e.recording == Some(i);
              e.cancel();
              if !was {
                e.recording = Some(i);
              }
              cx.notify();
            }))
          })
      });
    div()
      .flex_shrink_0()
      .opacity(if enabled { 1. } else { 0.5 })
      .child(button)
  }

  pub(super) fn overlay_shortcut_recorder(
    &self,
    enabled: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let i = model::overlay_index();
    div()
      .flex()
      .items_center()
      .gap(px(6.))
      .when(
        enabled && self.shortcut_editor.values[i] != ROWS[i].default,
        |group| {
          group.child(
            div()
              .id("reset-overlay-shortcut")
              .when(!self.passive_body, |element| {
                element.pointer_motion(window, cx)
              })
              .when(!self.passive_body, |element| element.role(Role::Button))
              .when(!self.passive_body, |element| {
                element.aria_label("Reset to default (Alt+Shift+O)")
              })
              .when(!self.passive_body, |element| element.tab_index(0))
              .when(!self.passive_body, |element| element.cursor_pointer())
              .when(!self.passive_body, |element| {
                element.on_click(cx.listener(move |v, _, _, cx| {
                  let e = &mut v.shortcut_editor;
                  e.cancel();
                  e.undo = None;
                  e.values[i] = ROWS[i].default.into();
                  cx.notify();
                }))
              })
              .size(px(28.))
              .flex()
              .items_center()
              .justify_center()
              .rounded(px(8.))
              .bg(gpui::Rgba {
                a: 0.14,
                ..self.colors.primary
              })
              .child(
                self
                  .wave_icon(
                    "settings/shortcuts/Refresh1Line.svg",
                    self.colors.secondary,
                    |p| p.secondary,
                  )
                  .size(px(15.)),
              ),
          )
        },
      )
      .child(self.shortcut_card(i, true, enabled, window, cx))
  }

  fn shortcut_volume(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let hold = self.setting_segments(
      "shortcut-hold",
      &["Keep changing", "Once per press"],
      self.shortcut_editor.hold,
      true,
      window,
      cx,
      |v, n, cx| {
        v.shortcut_editor.hold = n;
        cx.notify();
      },
    );
    let step = self.setting_segments(
      "shortcut-step",
      &["1%", "2%", "5%", "10%"],
      self.shortcut_editor.step,
      true,
      window,
      cx,
      |v, n, cx| {
        v.shortcut_editor.step = n;
        cx.notify();
      },
    );
    div()
      .mt(px(18.))
      .flex()
      .flex_col()
      .gap(px(8.))
      .child(
        div()
          .font_weight(FontWeight::SEMIBOLD)
          .text_size(px(14.))
          .px(px(2.))
          .text_color(c.primary)
          .child("Volume hotkeys"),
      )
      .child(
        div()
          .flex()
          .flex_col()
          .py(px(4.))
          .rounded(px(12.))
          .bg(c.fill)
          .child(
            self.setting_row(
              "When the key is held",
              "Keep changing the volume while a volume key is held, or change it once per press."
                .into(),
              None,
              hold,
              window,
              cx,
            ),
          )
          .child(self.setting_row(
            "Volume step",
            "How much one press of a volume key changes the volume.".into(),
            None,
            step,
            window,
            cx,
          )),
      )
  }

  pub(super) fn shortcuts(
    &mut self,
    query: &str,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let c = self.colors;
    if !self.passive_body {
      self.shortcut_editor.input.update(cx, |field, _| {
        field.set_editor_style(InputEditorStyle {
          foreground: c.primary.into(),
          caret: c.primary.into(),
          muted_foreground: c.muted.into(),
          ..Default::default()
        })
      });
    }
    let local = self
      .shortcut_editor
      .input
      .read(cx)
      .value()
      .trim()
      .to_lowercase();
    let term = if !local.is_empty() {
      local.as_str()
    } else if "keyboard shortcuts".contains(query) {
      ""
    } else {
      query
    };
    let searching = !term.is_empty();
    let p = Self::sample_enter(
      &mut self.shortcut_editor.entered,
      Duration::from_millis(120),
      window,
      cx,
    );
    let e = &self.shortcut_editor;
    let rows: Vec<_> = ROWS
      .iter()
      .enumerate()
      .filter(|(i, row)| {
        if searching {
          row.matches(term, &e.values[*i])
        } else {
          row.scope == e.scope
        }
      })
      .map(|(i, _)| self.shortcut_card(i, false, true, window, cx))
      .collect();
    let volume = !searching || (local.is_empty() && VOLUME.contains(term) && rows.is_empty());
    let list = div()
      .relative()
      .top(px((1. - p) * 7.))
      .opacity(p)
      .flex()
      .flex_wrap()
      .gap(px(8.))
      .w_full()
      .when(rows.is_empty() && !volume, |list| {
        list.child(
          div()
            .py(px(32.))
            .w_full()
            .text_center()
            .text_color(c.muted)
            .child("No results found"),
        )
      })
      .children(rows);
    let content = div()
      .px(px(20.))
      .pt(px(2.))
      .pb(px(20.))
      .child(self.shortcut_toolbar(searching, window, cx))
      .child(list)
      .when(volume, |area| area.child(self.shortcut_volume(window, cx)));
    div().flex_1().min_h_0().child(
      div()
        .id("shortcut-scroll")
        .size_full()
        .map(|list| self.bind_body_scroll(list, cx.entity_id()))
        .child(content),
    )
  }
}
