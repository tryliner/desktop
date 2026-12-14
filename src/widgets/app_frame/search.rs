use std::{cell::Cell, rc::Rc};

use gpui::{
  Bounds, BoxShadow, Div, Entity, FocusHandle, MouseButton, Pixels, Role, Window, canvas, div,
  point, prelude::*, px, rgba, size, svg,
};
use gpui_base::{
  FocusTrapElement,
  input::{Input, InputState},
};

use crate::{
  features::navigation::{Collection, Destination, Navigation, NavigationAction},
  shared::ui::WindowColors,
};

pub(super) type Anchor = Rc<Cell<Option<Bounds<Pixels>>>>;

pub(super) fn track_anchor(anchor: Anchor) -> impl IntoElement {
  canvas(
    move |bounds, _, _| anchor.set(Some(bounds)),
    |_, (), _, _| {},
  )
  .absolute()
  .inset_0()
}

pub(super) fn destinations(query: &str) -> impl Iterator<Item = Destination> {
  let query = query.trim().to_lowercase();
  [Destination::Home, Destination::Library]
    .into_iter()
    .chain(Collection::ALL.into_iter().map(Destination::Collection))
    .filter(move |destination| destination.title().to_lowercase().contains(&query))
}

pub(super) struct SearchPopup<'a> {
  pub input: &'a Entity<InputState>,
  pub query: &'a str,
  pub navigation: &'a Entity<Navigation>,
  pub focus: &'a FocusHandle,
  pub colors: &'a WindowColors,
  pub anchor: &'a Anchor,
  pub open: bool,
  pub progress: f32,
}

impl SearchPopup<'_> {
  pub fn render(self, window: &Window) -> Div {
    let width = px(660.).min(window.viewport_size().width - px(72.));
    let left = px(58.) + (window.viewport_size().width - px(64.) - width) / 2.;
    let bar = Bounds::new(point(left, px(60.)), size(width, px(54.)));
    let results: Vec<_> = destinations(self.query).collect();
    let result_height = if results.is_empty() {
      40.
    } else {
      results.len() as f32 * 33. + 11.
    };
    let list = Bounds::new(
      point(left, bar.bottom() + px(8.)),
      size(width, px(result_height)),
    );
    let anchor = self.anchor.get().unwrap_or(bar);
    let reveal = ((self.progress - 0.40) / 0.60).clamp(0., 1.);
    let list_progress = ((self.progress - 0.17) / 0.83).clamp(0., 1.);

    let popup = div()
      .absolute()
      .inset_0()
      .child(
        div()
          .absolute()
          .inset_0()
          .bg(rgba(0x00000033))
          .opacity(self.progress),
      )
      .when(self.open, |layer| {
        let nav = self.navigation.clone();
        layer.child(
          div()
            .absolute()
            .left(px(62.))
            .right_0()
            .top(px(38.))
            .bottom_0()
            .occlude()
            .on_mouse_down(MouseButton::Left, move |_, _, cx| {
              Navigation::send(&nav, NavigationAction::Dismiss, cx);
              cx.stop_propagation();
            }),
        )
      })
      .child(
        surface(anchor, bar, self.progress, self.colors)
          .when(self.open, |panel| panel.occlude())
          .child(
            div()
              .absolute()
              .top_0()
              .left_0()
              .w(width)
              .h(px(54.))
              .flex()
              .items_center()
              .gap(px(14.))
              .px(px(18.))
              .opacity(reveal)
              .child(
                svg()
                  .path("navigation/search.svg")
                  .size(px(19.))
                  .text_color(self.colors.muted),
              )
              .child(div().flex_1().min_w_0().text_size(px(16.)).map(|field| {
                if self.open {
                  field.child(Input::new(self.input))
                } else {
                  field.child(
                    if self.query.is_empty() {
                      "Find a section"
                    } else {
                      self.query
                    }
                    .to_owned(),
                  )
                }
              })),
          ),
      )
      .child(
        surface(anchor, list, list_progress, self.colors)
          .when(self.open, |panel| panel.occlude())
          .child(
            div()
              .absolute()
              .top_0()
              .left_0()
              .w(width)
              .flex()
              .flex_col()
              .gap(px(3.))
              .p(px(6.))
              .opacity(reveal)
              .when(results.is_empty(), |panel| {
                panel.child(
                  div()
                    .px(px(10.))
                    .py(px(4.))
                    .text_color(self.colors.muted)
                    .child("No matching sections"),
                )
              })
              .children(results.into_iter().map(|destination| {
                let nav = self.navigation.clone();
                let foreground = self.colors.foreground;
                let hover = self.colors.hover;
                let row = div()
                  .h(px(30.))
                  .flex()
                  .items_center()
                  .rounded(px(6.))
                  .px(px(10.))
                  .text_size(px(14.))
                  .child(destination.title());
                if self.open {
                  row
                    .id(destination.title())
                    .role(Role::Button)
                    .tab_index(0)
                    .cursor_pointer()
                    .hover(move |style| style.bg(hover))
                    .focus_visible(move |style| style.border_1().border_color(foreground))
                    .on_click(move |_, _, cx| {
                      Navigation::send(&nav, NavigationAction::Open(destination), cx)
                    })
                    .into_any_element()
                } else {
                  row.into_any_element()
                }
              })),
          ),
      );

    if self.open {
      let dismiss = self.navigation.clone();
      div().absolute().inset_0().child(
        popup
          .on_key_down(move |event, _, cx| {
            if event.keystroke.key == "escape" {
              Navigation::send(&dismiss, NavigationAction::Dismiss, cx);
              cx.stop_propagation();
            }
          })
          .focus_trap("shell-search", self.focus),
      )
    } else {
      popup
    }
  }
}

fn surface(
  anchor: Bounds<Pixels>,
  target: Bounds<Pixels>,
  progress: f32,
  colors: &WindowColors,
) -> Div {
  let origin = anchor.origin + (target.origin - anchor.origin) * progress;
  let width = anchor.size.width + (target.size.width - anchor.size.width) * progress;
  let height = anchor.size.height + (target.size.height - anchor.size.height) * progress;
  div()
    .absolute()
    .top(origin.y)
    .left(origin.x)
    .w(width)
    .h(height)
    .opacity((progress * 3.).min(1.))
    .rounded(px(9. - progress))
    .overflow_hidden()
    .bg(colors.overlay)
    .border_1()
    .border_color(colors.line)
    .shadow(vec![
      BoxShadow::new(px(0.), px(12.), rgba(0x00000055).into()).blur_radius(px(32.)),
    ])
}
