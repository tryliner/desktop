//! Settings' small, controlled select. The popup is a deferred sibling of the
//! trigger so it escapes the scroll mask and option clicks can't reopen it.
use std::{cell::Cell, rc::Rc, time::Duration};

use gpui::{
  Anchor, AnchoredPositionMode, Bounds, Context, Div, FontWeight, MouseDownEvent, Pixels, Rgba,
  Role, Window, anchored, deferred, div, point, prelude::*, px, radians, rgb, size,
};
use gpui_base::motion::{Easing, Transition, transition};

use super::Settings;
use crate::shared::motion::{ControlMotion, PILL_SWAP, TextSwap, color_transition, smooth};

#[derive(Default)]
pub(super) struct MenuState {
  open: Option<&'static str>,
  hovered: Option<&'static str>,
  highlighted: Option<usize>,
}

impl MenuState {
  fn toggle(&mut self, label: &'static str) {
    self.open = (self.open != Some(label)).then_some(label);
    self.highlighted = None;
  }
}

const TRIGGER: f32 = 34.;
const HOVER: Duration = Duration::from_millis(150);

impl Settings {
  pub(super) fn dismiss_menu(&mut self, cx: &mut Context<Self>) -> bool {
    if self.menu.open.take().is_none() {
      return false;
    }
    self.menu.highlighted = None;
    cx.notify();
    true
  }

  #[allow(clippy::too_many_arguments)]
  pub(super) fn menu_select(
    &self,
    label: &'static str,
    labels: &'static [&'static str],
    selected: usize,
    width: f32,
    enabled: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
    select: impl Fn(&mut Self, usize, &mut Context<Self>) + 'static,
  ) -> Div {
    let c = self.colors;
    let enabled = enabled && !labels.is_empty();
    let value = labels.get(selected).copied().unwrap_or_default();
    let open = enabled && self.menu.open == Some(label);
    let bg = color_transition(
      (label, "select-bg"),
      if open || (enabled && self.menu.hovered == Some(label)) {
        c.hover
      } else {
        c.fill
      },
      HOVER,
      Easing::EaseOut,
      window,
      cx,
    );
    let rotation = transition(
      (label, "select-arrow"),
      if open { 1_f32 } else { 0. },
      smooth(HOVER),
      window,
      cx,
    );
    let presence = transition(
      (label, "select-popup"),
      if open { 1_f32 } else { 0. },
      Transition::new(Duration::from_millis(100)).easing(Easing::EaseOut),
      window,
      cx,
    )
    .clamp(0., 1.);
    // Roll only the value. The button, chevron and popup anchor stay fixed;
    // keyboard highlights are previews and never start a swap.
    let values = TextSwap::sample(
      (label, "select-value"),
      selected as u64,
      value,
      PILL_SWAP,
      true,
      window,
      cx,
    );
    let value_slot = div()
      .relative()
      .min_w_0()
      .flex_1()
      .h(px(20.))
      .overflow_hidden()
      .children(values.into_iter().map(|layer| {
        div()
          .absolute()
          .left_0()
          .right_0()
          .top(px(layer.frame.y))
          .opacity(layer.frame.opacity)
          .truncate()
          .child(layer.text)
      }));
    let select = Rc::new(select);
    let choose = select.clone();
    let trigger = div()
      .id(label)
      .when(!self.passive_body, |element| element.role(Role::ComboBox))
      .when(!self.passive_body, |element| element.aria_label(label))
      .when(!self.passive_body, |element| element.aria_value(value))
      .when(!self.passive_body, |element| element.aria_expanded(open))
      .size_full()
      .flex()
      .items_center()
      .gap(px(8.))
      .pl(px(12.))
      .pr(px(10.))
      .rounded(px(11.))
      .bg(bg)
      .font_weight(FontWeight::MEDIUM)
      .child(value_slot)
      .child(
        super::super::reveal::wave_svg_rotated(
          self.disk,
          "navigation/forward.svg",
          c.muted,
          radians(std::f32::consts::PI * (0.5 + rotation)),
          {
            let accent = self.accent;
            move |a| super::Palette::new(a, accent).muted
          },
        )
        .size(px(14.))
        .flex_shrink_0(),
      )
      .when(!enabled, |trigger| trigger.opacity(0.5))
      .when(enabled, |trigger| {
        trigger
          .when(!self.passive_body, |element| element.tab_index(0))
          .when(!self.passive_body, |element| {
            element.press_motion(window, cx)
          })
          .when(!self.passive_body, |element| element.cursor_pointer())
          .when(!self.passive_body, |element| {
            element.on_hover(cx.listener(move |view, hovered: &bool, _, cx| {
              if *hovered {
                view.menu.hovered = Some(label);
              } else if view.menu.hovered == Some(label) {
                view.menu.hovered = None;
              }
              cx.notify();
            }))
          })
          .when(!self.passive_body, |element| {
            element.on_click(cx.listener(move |view, event: &gpui::ClickEvent, _, cx| {
              // GPUI dispatches Enter/Space as a click on key-up. Commit here
              // rather than on key-down so the same key cannot reopen the menu.
              if view.menu.open == Some(label) && matches!(event, gpui::ClickEvent::Keyboard(_)) {
                let current = view.menu.highlighted.unwrap_or(selected);
                view.dismiss_menu(cx);
                if current < labels.len() {
                  choose(view, current, cx);
                }
              } else {
                view.menu.toggle(label);
              }
              cx.notify();
            }))
          })
          .when(!self.passive_body, |element| {
            element.on_key_down(cx.listener(move |view, event: &gpui::KeyDownEvent, _, cx| {
              let key = event.keystroke.key.as_str();
              let expanded = view.menu.open == Some(label);
              match key {
                "up" | "down" => {
                  let current = if expanded {
                    view.menu.highlighted.unwrap_or(selected)
                  } else {
                    selected
                  };
                  let step = if key == "up" { labels.len() - 1 } else { 1 };
                  view.menu.open = Some(label);
                  view.menu.highlighted = Some((current + step) % labels.len());
                }
                "tab" if expanded => {
                  view.dismiss_menu(cx);
                  return;
                }
                _ => return,
              }
              cx.stop_propagation();
              cx.notify();
            }))
          })
      });
    let container = div()
      .relative()
      .flex_shrink_0()
      .w(px(width))
      .h(px(TRIGGER))
      .child(trigger);
    if self.passive_body || (!open && presence <= 0.) {
      return container;
    }
    let trigger_bounds = Rc::new(Cell::new(None::<Bounds<Pixels>>));
    let hit = trigger_bounds.clone();
    let scale = 0.96 + 0.04 * presence;
    let panel_color = rgb(if c.dark { 0x1a1a1a } else { 0xdedee3 });
    let mut popup = div()
      .id(gpui::SharedString::from(format!("menu-{label}")))
      .when(!self.passive_body, |element| element.role(Role::ListBox))
      .when(!self.passive_body, |element| element.aria_label(label))
      .flex()
      .flex_col()
      .w(px(width * scale))
      .max_h(window.viewport_size().height * 0.45)
      .overflow_y_scroll()
      .p(px(4.))
      .gap(px(1.))
      .rounded(px(11.))
      .bg(panel_color)
      .text_color(c.primary)
      .opacity(presence)
      .when(open, |popup| {
        popup
          .when(!self.passive_body, |element| element.occlude())
          .when(!self.passive_body, |element| {
            element.on_mouse_down_out(cx.listener(move |view, event: &MouseDownEvent, _, cx| {
              if !hit
                .get()
                .is_some_and(|bounds| bounds.contains(&event.position))
                && view.menu.open == Some(label)
              {
                view.dismiss_menu(cx);
              }
            }))
          })
      });
    for (index, &option) in labels.iter().enumerate() {
      let active = index == selected || (open && self.menu.highlighted == Some(index));
      let fill = color_transition(
        ((label, index), "select-item"),
        if active {
          c.fill
        } else {
          Rgba { a: 0., ..c.fill }
        },
        HOVER,
        Easing::EaseOut,
        window,
        cx,
      );
      let select = select.clone();
      let row = div()
        .id((label, index))
        .when(!self.passive_body, |element| {
          element.role(Role::ListBoxOption)
        })
        .when(!self.passive_body, |element| element.aria_label(option))
        .when(!self.passive_body, |element| {
          element.aria_selected(index == selected)
        })
        .w_full()
        .h(px(30. * scale))
        .flex_shrink_0()
        .flex()
        .items_center()
        .px(px(9.))
        .rounded(px(8.))
        .bg(fill)
        .child(div().min_w_0().flex_1().truncate().child(option))
        .when(open, |row| {
          row
            .when(!self.passive_body, |element| element.cursor_pointer())
            .when(!self.passive_body, |element| {
              element.press_motion(window, cx)
            })
            .when(!self.passive_body, |element| {
              element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
                if view.menu.open != Some(label) {
                  return;
                }
                if *on {
                  view.menu.highlighted = Some(index);
                } else if view.menu.highlighted == Some(index) {
                  view.menu.highlighted = None;
                }
                cx.notify();
              }))
            })
            .when(!self.passive_body, |element| {
              element.on_click(cx.listener(move |view, _, _, cx| {
                cx.stop_propagation();
                if view.menu.open == Some(label) {
                  view.dismiss_menu(cx);
                  select(view, index, cx);
                  cx.notify();
                }
              }))
            })
        });
      popup = popup.child(row);
    }
    container
      .on_children_prepainted(move |bounds, _, _| trigger_bounds.set(bounds.first().copied()))
      .child(
        deferred(
          anchored()
            .position_mode(AnchoredPositionMode::Local)
            // The deferred child starts below the trigger; its local origin already includes TRIGGER.
            .attach(
              Bounds::new(point(px(0.), px(0.)), size(px(width), px(0.))),
              Anchor::BottomRight,
            )
            .anchor(Anchor::TopRight)
            .offset(point(px(0.), px(4. - (1. - presence) * 2.)))
            .snap_to_window_with_margin(px(8.))
            .child(popup),
        )
        .priority(2),
      )
  }
}

#[cfg(test)]
mod tests {
  use super::MenuState;

  #[test]
  fn opening_a_different_menu_drops_the_old_highlight() {
    let mut menu = MenuState::default();
    menu.toggle("Quality");
    menu.highlighted = Some(2);
    menu.toggle("Status line");
    assert_eq!(menu.open, Some("Status line"));
    assert_eq!(menu.highlighted, None);
    menu.toggle("Status line");
    assert_eq!(menu.open, None);
  }
}
