mod ruler;

use super::{Callback, transport};
use crate::shared::{
  motion::{Morph, physics_spring, smooth},
  ui::{PageContext, window_colors},
};
use gpui::{
  App, Bounds, Div, FocusHandle, FontWeight, Pixels, Role, Stateful, Window, anchored, deferred,
  div, point, prelude::*, px, rgb, size,
};
use gpui_base::motion::{spring, transition};
use std::{cell::Cell, rc::Rc, time::Duration};

const WIDTH: f32 = 300.;
const PRESETS: [u8; 6] = [80, 90, 100, 115, 125, 135];

#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct SpeedSettings {
  pub rate: f32,
  pub pitch: f32,
  pub linked: bool,
  pub keep: bool,
  pub reverb: bool,
  pub amount: u8,
  pub saved: bool,
}
impl Default for SpeedSettings {
  fn default() -> Self {
    Self {
      rate: 1.,
      pitch: 0.,
      linked: true,
      keep: true,
      reverb: false,
      amount: 35,
      saved: false,
    }
  }
}

#[derive(Clone, Copy, PartialEq)]
enum Axis {
  Rate,
  Pitch,
  Depth,
}
impl Axis {
  fn spec(self) -> (&'static str, f32, f32, f32) {
    match self {
      Self::Rate => ("Speed", 0.5, 2., 0.05),
      Self::Pitch => ("Pitch", -12., 12., 0.5),
      Self::Depth => ("Reverb", 5., 100., 5.),
    }
  }

  fn value(self, s: SpeedSettings) -> f32 {
    match self {
      Self::Rate => s.rate,
      Self::Pitch => s.pitch,
      Self::Depth => s.amount as f32,
    }
  }

  fn format(self, v: f32) -> String {
    match self {
      Self::Rate => format!("x{v:.2}"),
      Self::Pitch if v > 0. => format!("+{v:.1} st"),
      Self::Pitch => format!("{v:.1} st"),
      Self::Depth => format!("{v:.0}%"),
    }
  }

  fn set(self, mut s: SpeedSettings, value: f32) -> SpeedSettings {
    let (_, lo, hi, _) = self.spec();
    let value = value.clamp(lo, hi);
    match self {
      Self::Rate => {
        s.rate = (value * 100.).round() / 100.;
        if s.linked {
          s.pitch = (120. * s.rate.log2()).round() / 10.;
        }
      }
      Self::Pitch => {
        s.pitch = (value * 10.).round() / 10.;
        if s.linked {
          s.rate = (100. * (s.pitch / 12.).exp2()).round() / 100.;
        }
      }
      Self::Depth => s.amount = value.round() as u8,
    }
    s
  }
}

struct State {
  open: Cell<bool>,
  trigger: Cell<Bounds<Pixels>>,
  focus: FocusHandle,
  button: FocusHandle,
  rulers: [FocusHandle; 3],
  drag: Cell<Option<(Axis, Pixels, f32)>>,
}

#[derive(Clone)]
pub(super) struct Popup {
  state: Rc<State>,
  settings: SpeedSettings,
  change: Option<Callback<SpeedSettings>>,
  page: PageContext,
  morph: Morph,
  height: f32,
  depth: f32,
  tighten: f32,
  ticks: [f32; 3],
  indicator: f32,
  switches: [f32; 4],
}

impl Popup {
  pub(super) fn new(
    settings: SpeedSettings,
    page: PageContext,
    change: Option<Callback<SpeedSettings>>,
    window: &mut Window,
    cx: &mut App,
  ) -> Self {
    let state = window
      .use_keyed_state("mini-speed-state", cx, |_, cx| {
        Rc::new(State {
          open: Cell::new(false),
          trigger: Cell::default(),
          focus: cx.focus_handle(),
          button: cx.focus_handle(),
          rulers: std::array::from_fn(|_| cx.focus_handle()),
          drag: Cell::default(),
        })
      })
      .read(cx)
      .clone();
    if change.is_none() {
      state.open.set(false);
      state.drag.set(None);
    }
    let morph = Morph::popup("mini-speed-popup", state.open.get(), window, cx);
    let extra = transition(
      "mini-speed-depth",
      if settings.reverb { 112_f32 } else { 0. },
      smooth(Duration::from_millis(200)),
      window,
      cx,
    );
    let selected = PRESETS
      .iter()
      .position(|v| (settings.rate - *v as f32 / 100.).abs() < 0.02);
    let indicator = spring(
      "mini-speed-preset",
      selected.unwrap_or(2) as f32,
      physics_spring(450., 32., 1.),
      window,
      cx,
    );
    let switches = std::array::from_fn(|i| {
      spring(
        ["mini-linked", "mini-keep", "mini-reverb", "mini-saved"][i],
        if [
          settings.linked,
          settings.keep,
          settings.reverb,
          settings.saved,
        ][i]
        {
          1_f32
        } else {
          0.
        },
        physics_spring(450., 32., 1.),
        window,
        cx,
      )
    });
    // Leave the player accessible even with the reverb ruler expanded.
    let room = (f32::from(window.viewport_size().height) - 90.).max(1.);
    let tighten = ((484. + extra - room) / 7.).clamp(0., 8.);
    let depth = extra * (112. - tighten) / 112.;
    let ticks = std::array::from_fn(|i| {
      let axis = [Axis::Rate, Axis::Pitch, Axis::Depth][i];
      let (name, lo, _, step) = axis.spec();
      let target = ((axis.value(settings) - lo) / step).round();
      let drag = state
        .drag
        .get()
        .is_some_and(|(active, _, _)| active == axis);
      transition(
        ("speed-tick", name),
        target,
        smooth(if drag {
          Duration::ZERO
        } else {
          Duration::from_millis(200)
        }),
        window,
        cx,
      )
    });
    Self {
      state,
      settings,
      page,
      change,
      morph,
      height: (484. + depth - 6. * tighten).min(room),
      depth,
      tighten,
      ticks,
      indicator,
      switches,
    }
  }

  pub(super) fn open(&self) -> bool {
    self.state.open.get()
  }

  pub(super) fn trigger(&self) -> transport::Dispatch {
    let state = self.state.clone();
    Rc::new(move |_, window, cx| {
      let open = !state.open.get();
      state.open.set(open);
      state.drag.set(None);
      if open {
        state.focus.focus(window, cx);
      } else {
        state.button.focus(window, cx);
      }
      window.refresh();
    })
  }

  pub(super) fn attach(&self, button: Stateful<Div>) -> Div {
    let state = self.state.clone();
    let mut host = div()
      .size(px(30.))
      .flex_shrink_0()
      .on_children_prepainted(move |bounds, _, _| {
        if let Some(b) = bounds.first() {
          state.trigger.set(*b);
        }
      })
      .child(button.when(self.change.is_some(), |b| b.track_focus(&self.state.button)));
    if self.change.is_none() || self.morph.progress == 0. {
      return host;
    }
    let from = self.state.trigger.get();
    let target = Bounds::new(
      point(
        from.center().x - px(WIDTH / 2.),
        from.center().y - px(43. + self.height),
      ),
      size(px(WIDTH), px(self.height)),
    );
    let rect = self.morph.bounds(from, target);
    let close = self.state.clone();
    let esc = self.state.clone();
    let frame = self.morph.frame();
    let panel = div()
      .id("mini-speed-panel")
      .track_focus(&self.state.focus)
      .occlude()
      .w(rect.size.width)
      .h(rect.size.height)
      .rounded(px(8. + 6. * self.morph.progress))
      .overflow_hidden()
      .when(self.height < 484. + self.depth - 6. * self.tighten, |d| {
        d.overflow_y_scroll()
      })
      .bg(rgb(if self.page.dark() { 0x141414 } else { 0xffffff }))
      .opacity(frame.opacity)
      .text_color(self.colors().foreground)
      .text_size(px(13.))
      .font_weight(FontWeight::MEDIUM)
      .on_mouse_down_out(move |e, w, cx| {
        if close.open.get() && !close.trigger.get().contains(&e.position) {
          if close.focus.contains_focused(w, cx) {
            close.button.focus(w, cx);
          }
          close.open.set(false);
          close.drag.set(None);
          w.refresh();
        }
      })
      .on_key_down(move |e, w, cx| {
        if e.keystroke.key == "escape" {
          esc.open.set(false);
          esc.drag.set(None);
          esc.button.focus(w, cx);
          cx.stop_propagation();
          w.refresh();
        }
      })
      .child(
        self
          .body()
          .opacity(((self.morph.progress - 0.42) / 0.58).clamp(0., 1.)),
      );
    host = host.child(
      deferred(
        anchored()
          .position(rect.origin)
          .snap_to_window_with_margin(px(8.))
          .child(panel),
      )
      .priority(2),
    );
    host
  }

  fn colors(&self) -> crate::shared::ui::WindowColors {
    window_colors(self.page.appearance)
  }

  fn send(&self, s: SpeedSettings, cx: &mut App) {
    if self.open()
      && let Some(change) = &self.change
    {
      change(s, cx);
    }
  }

  fn button(
    &self,
    id: impl Into<gpui::ElementId>,
    label: &'static str,
    next: SpeedSettings,
  ) -> Stateful<Div> {
    let ui = self.clone();
    div()
      .id(id)
      .role(Role::Button)
      .aria_label(label)
      .tab_index(0)
      .cursor_pointer()
      .flex()
      .justify_center()
      .items_center()
      .rounded(px(6.))
      .focus_visible(|s| s.bg(self.colors().selected))
      .hover(|s| s.bg(self.colors().hover))
      .active(|s| s.opacity(0.7))
      .on_click(move |_, _, cx| ui.send(next, cx))
  }

  fn presets(&self) -> Div {
    let s = self.settings;
    let mut presets = div()
      .relative()
      .flex()
      .p(px(2.))
      .gap(px(2.))
      .rounded(px(8.))
      .bg(self.colors().hover)
      .h(px(28.))
      .flex_shrink_0();
    let width = (WIDTH - 46.) / 6.;
    if PRESETS
      .iter()
      .any(|v| (s.rate - *v as f32 / 100.).abs() < 0.02)
    {
      presets = presets.child(
        div()
          .absolute()
          .left(px(2. + self.indicator * (width + 2.)))
          .top(px(2.))
          .w(px(width))
          .h(px(24.))
          .rounded(px(6.))
          .bg(self.colors().selected),
      );
    }
    for (i, p) in PRESETS.into_iter().enumerate() {
      let rate = p as f32 / 100.;
      let text = ["x0.8", "x0.9", "x1.0", "x1.15", "x1.25", "x1.35"][i];
      presets = presets.child(
        self
          .button(("speed-preset", i), text, Axis::Rate.set(s, rate))
          .aria_selected((s.rate - rate).abs() < 0.02)
          .w(px(width))
          .h(px(24.))
          .font_weight(FontWeight::SEMIBOLD)
          .text_size(px(11.))
          .opacity(if (s.rate - rate).abs() < 0.02 {
            1.
          } else {
            0.74
          })
          .child(text),
      );
    }
    presets
  }

  fn body(&self) -> Div {
    let presets = self.presets();
    let s = self.settings;
    let mut link = SpeedSettings {
      linked: !s.linked,
      ..s
    };
    if link.linked {
      link = Axis::Rate.set(link, s.rate);
    }
    let depth = self.depth;
    let mut content = div()
      .w(px(WIDTH))
      .p(px(16.))
      .flex()
      .flex_col()
      .child(presets)
      .child(self.axis(Axis::Rate).mt(px(14. - self.tighten)))
      .child(self.axis(Axis::Pitch).mt(px(14. - self.tighten)))
      .child(
        self
          .toggle(
            0,
            "Link speed to pitch",
            if s.linked {
              "Vinyl & tape style: speed alters pitch"
            } else {
              "Preserves original key while changing speed"
            },
            link,
          )
          .mt(px(16. - self.tighten)),
      )
      .child(
        self
          .toggle(
            1,
            "Keep across tracks",
            "Keeps settings active for upcoming tracks",
            SpeedSettings { keep: !s.keep, ..s },
          )
          .mt(px(12. - self.tighten)),
      )
      .child(
        self
          .toggle(
            2,
            "Reverb",
            "Atmospheric space & ambient depth",
            SpeedSettings {
              reverb: !s.reverb,
              amount: if !s.reverb && s.amount < 10 {
                40
              } else {
                s.amount
              },
              ..s
            },
          )
          .mt(px(12. - self.tighten)),
      );
    if depth > 0. {
      content = content.child(
        div()
          .h(px(depth))
          .overflow_hidden()
          .child(self.axis(Axis::Depth).mt(px(12. - self.tighten))),
      );
    }
    content.child(
      self
        .toggle(
          3,
          "Save for this song",
          "Uses these settings only on this track",
          SpeedSettings {
            saved: !s.saved,
            ..s
          },
        )
        .mt(px(12. - self.tighten)),
    )
  }

  fn toggle(
    &self,
    index: usize,
    title: &'static str,
    hint: &'static str,
    next: SpeedSettings,
  ) -> Stateful<Div> {
    let p = self.switches[index];
    let on = [
      self.settings.linked,
      self.settings.keep,
      self.settings.reverb,
      self.settings.saved,
    ][index];
    let colors = self.colors();
    self
      .button(("speed-option", index), title, next)
      .aria_selected(on)
      .justify_between()
      .h(px(36.))
      .child(
        div()
          .flex()
          .flex_col()
          .gap(px(2.))
          .child(
            div()
              .line_height(px(18.))
              .flex()
              .items_center()
              .gap(px(5.))
              .child(title)
              .when(index == 2, |d| {
                d.child(div().text_color(rgb(0xe4a02c)).child("✦"))
              }),
          )
          .child(
            div()
              .line_height(px(15.))
              .text_size(px(11.))
              .font_weight(FontWeight::NORMAL)
              .opacity(0.55)
              .child(hint),
          ),
      )
      .child(
        div()
          .relative()
          .w(px(38.))
          .h(px(22.))
          .rounded_full()
          .bg(if on {
            colors.foreground
          } else {
            colors.selected
          })
          .child(
            div()
              .absolute()
              .top(px(2.))
              .left(px(2. + 16. * p))
              .size(px(18.))
              .rounded_full()
              .bg(if on { colors.canvas } else { colors.foreground })
              .opacity(if on { 1. } else { 0.55 }),
          ),
      )
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn linked_pitch_follows_electron_rounding() {
    let s = Axis::Rate.set(SpeedSettings::default(), 1.25);
    assert_eq!(s.pitch, 3.9);
    assert_eq!(Axis::Pitch.set(s, 4.4).rate, 1.29);
    let free = SpeedSettings { linked: false, ..s };
    assert_eq!(Axis::Rate.set(free, 2.1).pitch, 3.9);
    assert_eq!(Axis::Pitch.set(free, -15.).rate, 1.25);
  }
  #[test]
  fn limits() {
    let s = SpeedSettings::default();
    assert_eq!(Axis::Rate.set(s, 0.).pitch, -12.);
    assert_eq!(Axis::Pitch.set(s, 13.).rate, 2.);
    assert_eq!(Axis::Depth.set(s, 0.).amount, 5);
    assert_eq!(Axis::Depth.set(s, 101.).amount, 100);
  }
}
