use std::{
  collections::hash_map::DefaultHasher,
  hash::{Hash, Hasher},
  time::Duration,
};

use gpui::{
  Context, Div, Font, FontWeight, Pixels, Role, SharedString, Stateful, TextRun, Window, div,
  prelude::*, px,
};
use gpui_base::motion::{Easing, Spring, spring};

use super::Settings;
use crate::shared::motion::{
  ControlMotion, Frame, ROW_DESC_SWAP, TextSwap, color_transition, physics_spring,
};

pub(super) fn hash_str(text: &str) -> u64 {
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

pub(super) struct SegmentStyle {
  pub(super) id: &'static str,
  pub(super) selected: usize,
  pub(super) gap: f32,
  pub(super) policy: Spring,
}

pub(super) struct OptionSpec {
  pub(super) id: &'static str,
  pub(super) index: usize,
  pub(super) width: Pixels,
  pub(super) label: String,
  pub(super) active: bool,
  pub(super) enabled: bool,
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
          self
            .wave_icon(path, self.colors.secondary, |p| p.secondary)
            .size(px(18.)),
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
      div().self_start().pt(px(1.)).flex_shrink_0().child(
        self
          .wave_icon(path, self.colors.muted, |p| p.muted)
          .size(px(18.)),
      )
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
              .child(self.opening_label(title)),
          )
          .child(desc_view),
      )
      .child(control)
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
              .when(!self.passive_body, |element| element.cursor_pointer())
              .when(!self.passive_body, |element| element.tab_index(0))
              .when(!self.passive_body, |element| {
                element.on_click(cx.listener(move |view, _, _, cx| select(view, index, cx)))
              })
          }),
      );
    }
    group
  }

  pub(super) fn segments(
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

  pub(super) fn option(
    &self,
    spec: OptionSpec,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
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
      .when(!self.passive_body, |element| element.role(Role::Button))
      .when(!self.passive_body, |element| {
        element.aria_selected(spec.active)
      })
      .when(!self.passive_body, |element| {
        element.aria_label(spec.label.clone())
      })
      .flex()
      .items_center()
      .justify_center()
      .w(spec.width)
      .h(px(28.))
      .rounded(px(8.))
      .text_color(fg)
      .when(spec.enabled, |button| {
        button
          .when(!self.passive_body, |element| {
            element.press_motion(window, cx)
          })
          .when(!self.passive_body, |element| {
            element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
              if *on {
                view.hovered_option = Some((id, index));
              } else if view.hovered_option == Some((id, index)) {
                view.hovered_option = None;
              }
              cx.notify();
            }))
          })
      })
      .child(spec.label)
  }
}
