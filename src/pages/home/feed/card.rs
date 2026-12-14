use std::sync::Arc;

use gpui::{
  App, Div, Entity, FontWeight, ObjectFit, RenderImage, Rgba, Role, Window, div, img,
  linear_color_stop, linear_gradient, prelude::*, px, rgb, rgba, svg,
};

use crate::shared::motion::ControlMotion;

use super::{Card, Colors, Mix, POSTER, carousel::Carousel};

// Keep the original backing chip. The wide, solid E is its own mask so
// the font baseline and side bearings can't move it inside the chip.
const EXPLICIT_GLYPH: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 13 13"><path d="M3.75 3.225H9.25V4.475H5V5.875H9.25V7.125H5V8.525H9.25V9.775H3.75Z"/></svg>"#;

fn explicit_badge(colors: Colors) -> gpui::Stateful<Div> {
  div()
    .id("explicit-content")
    .role(Role::Image)
    .aria_label("Explicit")
    .flex_shrink_0()
    .size(px(13.))
    .rounded(px(2.))
    .bg(colors.fill)
    .flex()
    .items_center()
    .justify_center()
    .child(
      svg()
        .data(EXPLICIT_GLYPH)
        .size(px(13.))
        .text_color(colors.secondary),
    )
}

pub(super) fn flow_card(
  card: &Card,
  body: Div,
  interactive: bool,
  colors: Colors,
  drag: Option<Entity<Carousel>>,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let action = card.activate.clone().filter(|_| interactive);
  let title = card.title.clone();
  div().flex_shrink_0().child(
    body
      .id(card.id.clone())
      .when_some(action, |button, activate| {
        button
          .role(Role::Button)
          .aria_label(title)
          .tab_index(0)
          .cursor_pointer()
          .hover(move |style| style.bg(colors.fill))
          .press_motion(window, cx)
          .on_click(move |event, window, cx| {
            let dragged = matches!(event, gpui::ClickEvent::Mouse(_))
              && drag.as_ref().is_some_and(|handle| handle.read(cx).dragged);
            if !dragged {
              activate(window, cx);
            }
          })
      }),
  )
}

pub(super) fn art(image: Option<Arc<RenderImage>>, size: f32, background: Rgba) -> Div {
  div()
    .size(px(size))
    .rounded(px(8.))
    .overflow_hidden()
    .flex_shrink_0()
    .bg(background)
    .when_some(image, |cover, source| {
      cover.child(
        img(source)
          .size_full()
          .rounded(px(8.))
          .object_fit(ObjectFit::Cover),
      )
    })
}

pub(super) fn poster_body(card: &Card, cover: Div, colors: Colors) -> Div {
  div()
    .w(px(POSTER))
    .min_w_0()
    .flex()
    .flex_col()
    .gap(px(8.))
    // Main's zero-sized context-menu anchor still occupies one 24px line.
    // Keep that measured pacing without showing a menu with no real actions.
    .pb(px(24.))
    .child(cover)
    .child(
      div()
        .flex()
        .flex_col()
        .min_w_0()
        .child(
          div()
            .truncate()
            .text_size(px(14.))
            .line_height(px(21.))
            .font_weight(FontWeight::MEDIUM)
            .text_color(colors.primary)
            .child(card.title.clone()),
        )
        .child(
          div()
            .flex()
            .items_center()
            .min_w_0()
            .gap(px(6.))
            .when(card.explicit, |row| row.child(explicit_badge(colors)))
            .child(
              div()
                .min_w_0()
                .truncate()
                .text_size(px(13.))
                .line_height(px(19.5))
                .text_color(colors.tertiary)
                .child(card.subtitle.clone()),
            ),
        ),
    )
}

fn mix_number(title: &str, index: usize) -> String {
  let number: String = title
    .chars()
    .skip_while(|c| !c.is_ascii_digit())
    .take_while(char::is_ascii_digit)
    .collect();
  if number.is_empty() {
    (index + 1).to_string()
  } else {
    number
  }
}

fn tracked_mix_text(text: &str, tracking: f32) -> Div {
  // GPUI doesn't expose letter-spacing. The fixed MIX label and ASCII
  // digits use separate glyph boxes, each with the CSS trailing spacing.
  div().flex().children(
    text
      .chars()
      .map(|glyph| div().mr(px(tracking)).child(glyph.to_string())),
  )
}

pub(super) fn mix_art(mix: &Mix, index: usize, scale_factor: f32) -> Div {
  // GPUI measures the 45° ramp across one side of the square; CSS
  // measures across its diagonal, so expand the stop span by √2.
  const OVERHANG: f32 = (std::f32::consts::SQRT_2 - 1.) / 2.;
  let cover = if let Some(prepared) = &mix.cover {
    // The bitmap already includes the object-cover crop and CSS gradient.
    // Fill the snapped content box as Canvas does. At fractional scale,
    // a one-device-pixel width/height difference must not crop it twice.
    art(None, POSTER, rgb(0x0b0b0b)).child(
      img(prepared.at_scale(scale_factor))
        .size_full()
        .rounded(px(8.))
        .object_fit(ObjectFit::Fill),
    )
  } else {
    art(mix.card.art.clone(), POSTER, rgb(0x0b0b0b))
  };
  cover
    .relative()
    .when(mix.cover.is_none(), |art| {
      art.child(
        div()
          .absolute()
          .inset_0()
          .rounded(px(8.))
          .bg(linear_gradient(
            45.,
            linear_color_stop(mix.tint, -OVERHANG),
            linear_color_stop(rgba(0x00000033), 1. + OVERHANG),
          )),
      )
    })
    .child(
      svg()
        .path("brand/liner-mark.svg")
        .absolute()
        .top(px(12.))
        .left(px(12.))
        .w(px(22.))
        .h(px(17.))
        .text_color(mix.mark),
    )
    .child(
      div()
        .absolute()
        .bottom(px(8.))
        .left(px(10.))
        .font_family("Roboto Flex Mix Label")
        .font_weight(FontWeight(649.))
        .text_size(px(44.))
        .line_height(px(35.2))
        .text_color(rgb(0xffffff))
        .child(tracked_mix_text("MIX", -1.76)),
    )
    .child(
      div()
        .absolute()
        .bottom(px(8.))
        .right(px(10.))
        .font_family("Roboto Flex Mix Number")
        .font_weight(FontWeight(523.))
        .text_size(px(46.))
        .line_height(px(36.8))
        .text_color(rgb(0xffffff))
        .child(tracked_mix_text(&mix_number(&mix.card.title, index), -0.92)),
    )
}

fn duration(ms: u64) -> String {
  let seconds = ms / 1000;
  format!("{}:{:02}", seconds / 60, seconds % 60)
}

pub(super) fn track_row(
  card: &Card,
  colors: Colors,
  interactive: bool,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  flow_card(
    card,
    div()
      .w_full()
      .min_w_0()
      .h(px(64.))
      .p(px(8.))
      .rounded(px(8.))
      .flex()
      .items_center()
      .justify_between()
      .gap(px(16.))
      .child(
        div()
          .flex()
          .items_center()
          .min_w_0()
          .gap(px(16.))
          .child(art(card.art.clone(), 48., colors.panel))
          .child(
            div()
              .flex()
              .flex_col()
              .min_w_0()
              .gap(px(2.))
              .child(
                div()
                  .truncate()
                  .text_size(px(16.))
                  .line_height(px(19.2))
                  .text_color(colors.primary)
                  .child(card.title.clone()),
              )
              .child(
                div()
                  .flex()
                  .items_center()
                  .min_w_0()
                  .gap(px(6.))
                  .when(card.explicit, |row| row.child(explicit_badge(colors)))
                  .child(
                    div()
                      .min_w_0()
                      .truncate()
                      .text_size(px(15.))
                      .line_height(px(18.))
                      .text_color(colors.tertiary)
                      .child(card.subtitle.clone()),
                  ),
              ),
          ),
      )
      .when_some(card.duration_ms.filter(|ms| *ms > 0), |row, ms| {
        row.child(
          div()
            .flex_shrink_0()
            .text_size(px(14.))
            .line_height(px(20.))
            .text_color(colors.tertiary)
            .child(duration(ms)),
        )
      }),
    interactive,
    colors,
    None,
    window,
    cx,
  )
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn formats_content_without_manufacturing_ranks_or_durations() {
    assert_eq!(duration(184_999), "3:04");
    assert_eq!(mix_number("Mix 10", 1), "10");
    assert_eq!(mix_number("Mix", 1), "2");
  }
}
