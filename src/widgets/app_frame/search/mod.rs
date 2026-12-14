mod content;

use std::{
  cell::Cell,
  rc::Rc,
  time::{Duration, Instant},
};

use gpui::{
  Bounds, Context, Div, Entity, MouseButton, Pixels, Render, Rgba, ScrollHandle, SharedString,
  Task, Window, WindowAppearance, canvas, div, linear_color_stop, linear_gradient, point,
  prelude::*, px, rgb, rgba, size,
};
use gpui_base::{
  animation::cubic_bezier,
  input::{InputEditorStyle, InputEvent, InputState},
  motion::{Transition, transition},
};

use crate::{
  features::{
    navigation::{Navigation, NavigationAction},
    search::{Filter, History},
  },
  shared::{
    motion::{Morph, TextSwitch},
    ui::window_colors,
  },
};

pub(super) type Anchor = Rc<Cell<Option<Bounds<Pixels>>>>;

pub(super) fn anchor(anchor: Anchor) -> impl IntoElement {
  canvas(
    move |bounds, _, _| anchor.set(Some(bounds)),
    |_, (), _, _| {},
  )
  .absolute()
  .inset_0()
}

#[derive(Clone, Copy)]
struct Palette {
  background: Rgba,
  border: Rgba,
  primary: Rgba,
  secondary: Rgba,
  muted: Rgba,
  highlight: Rgba,
}

impl Palette {
  fn new(appearance: WindowAppearance) -> Self {
    let dark = matches!(
      appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    Self {
      background: if dark { rgb(0x1a1a1a) } else { rgb(0xdedee3) },
      border: if dark {
        rgba(0x1a1a1a80)
      } else {
        rgba(0xe4e4e780)
      },
      primary: window_colors(appearance).foreground,
      secondary: if dark {
        rgba(0xffffffb3)
      } else {
        rgba(0x000000a6)
      },
      muted: if dark {
        rgba(0xffffff73)
      } else {
        rgba(0x00000073)
      },
      highlight: if dark {
        rgba(0xffffff14)
      } else {
        rgba(0x0000000f)
      },
    }
  }
}

pub(super) struct Search {
  navigation: Entity<Navigation>,
  anchor: Anchor,
  input: Entity<InputState>,
  last_query: SharedString,
  last_offset: Pixels,
  palette: Palette,
  open: bool,
  closed_at: Option<Instant>,
  history: History,
  history_scroll: ScrollHandle,
  filter: Filter,
  debounce: Option<Task<()>>,
}

impl Search {
  pub(super) fn new(
    app_id: &str,
    navigation: Entity<Navigation>,
    anchor: Anchor,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Self {
    let fonts = cx.text_system().clone();
    cx.background_executor()
      .spawn(async move {
        fonts.prewarm_fonts(&[gpui::font("SF Pro Text")]);
      })
      .detach();
    let input = cx.new(|cx| InputState::new(window, cx).placeholder("Search"));
    cx.subscribe(&input, |view, input, event, cx| match event {
      InputEvent::Change => view.query_changed(cx),
      InputEvent::PressEnter { .. } => {
        view.history.submit(&input.read(cx).value());
        view.debounce = None;
        cx.notify();
      }
      _ => {}
    })
    .detach();
    Self {
      navigation,
      anchor,
      input,
      last_query: SharedString::default(),
      last_offset: px(0.),
      open: false,
      closed_at: None,
      palette: Palette::new(window.appearance()),
      history: History::load(app_id),
      history_scroll: ScrollHandle::new(),
      filter: Filter::All,
      debounce: None,
    }
  }

  pub(super) fn set_open(
    &mut self,
    open: bool,
    appearance: WindowAppearance,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) {
    if self.open == open {
      return;
    }
    self.open = open;
    if open {
      let expired = self
        .closed_at
        .take()
        .is_some_and(|time| time.elapsed() >= Duration::from_secs(60));
      self.history_scroll.set_offset(Default::default());
      self.palette = Palette::new(appearance);
      self.input.update(cx, |input, cx| {
        input.set_editor_style(InputEditorStyle {
          foreground: self.palette.primary.into(),
          caret: self.palette.primary.into(),
          muted_foreground: self.palette.muted.into(),
          ..Default::default()
        });
        if expired {
          input.set_value("", window, cx);
        }
        input.focus(window, cx);
        input.select_all(window, cx);
      });
    } else {
      self.debounce = None;
      self.closed_at = Some(Instant::now());
    }
    cx.notify();
  }

  fn query_changed(&mut self, cx: &mut Context<Self>) {
    self.debounce = None;
    self.history_scroll.set_offset(Default::default());
    if self.input.read(cx).value().trim().encode_utf16().count() >= 2 {
      self.debounce = Some(cx.spawn(async |view, cx| {
        cx.background_executor()
          .timer(Duration::from_millis(320))
          .await;
        let _ = view.update(cx, |view, cx| {
          view.debounce = None;
          cx.notify();
        });
      }));
    }
    cx.notify();
  }

  fn set_query(&mut self, value: &str, window: &mut Window, cx: &mut Context<Self>) {
    self.input.update(cx, |input, cx| {
      input.set_value(value.to_owned(), window, cx);
      input.focus(window, cx);
    });
    self.query_changed(cx);
  }

  fn dismiss(&self, cx: &mut Context<Self>) {
    Navigation::send(&self.navigation, NavigationAction::Dismiss, cx);
    cx.stop_propagation();
  }
}

const BAR_HEIGHT: f32 = 54.;

fn bar_bounds(width: Pixels) -> Bounds<Pixels> {
  let bar_width = (width - px(72.)).clamp(px(0.), px(660.));
  // Electron centres the popup between its 58 px left and 6 px right insets.
  Bounds::new(
    point((width + px(52.) - bar_width) / 2., px(60.)),
    size(bar_width, px(BAR_HEIGHT)),
  )
}

fn panel(bounds: Bounds<Pixels>) -> Div {
  div()
    .absolute()
    .left(bounds.origin.x)
    .top(bounds.origin.y)
    .w(bounds.size.width)
    .h(bounds.size.height)
}

fn background(morph: &Morph, palette: Palette) -> Div {
  panel(morph.bounds)
    .opacity(morph.opacity)
    .rounded(px(8.))
    .bg(palette.background)
    .border_1()
    .border_color(palette.border)
}

impl Render for Search {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    let viewport = window.viewport_size();
    let bar = window.pixel_snap_bounds(bar_bounds(viewport.width));
    let anchor = self
      .anchor
      .get()
      .unwrap_or_else(|| Bounds::new(point(px(12.), px(104.)), size(px(44.), px(36.))));
    let query = self.input.read(cx).value();
    let switch = TextSwitch::sample("search-text", !query.is_empty(), window, cx);
    if !query.is_empty() {
      self.last_query = query.clone();
      self.last_offset = self.input.read(cx).scroll_offset().x;
    } else if switch.lower.opacity == 0. {
      self.last_query = SharedString::default();
    }
    let has_query = !query.trim().is_empty();

    let list_y = bar.bottom() + window.pixel_snap(px(8.));
    let history_height = self.history_height(window);
    let history_available = !self.history.items().is_empty();
    let show_list = self.open && (has_query || history_available);
    let height = if has_query || !history_available {
      px(500.)
    } else {
      history_height.min(px(480.))
    };
    let available_height = (viewport.height - list_y - px(6.)).max(px(0.));
    let list = Bounds::new(
      point(bar.origin.x, list_y),
      size(bar.size.width, height.min(available_height)),
    );
    let bar_motion = Morph::popup("search-bar", anchor, bar, self.open, window, cx);
    // Collapse along both axes into the middle of the input. Closing the
    // entire popup still sends both surfaces back to the sidebar trigger.
    let inset = bar.size.width * 0.22;
    let folded = Bounds::new(
      bar.origin + point(inset, px(12.)),
      size(bar.size.width - inset * 2., bar.size.height - px(24.)),
    );
    let list_motion = Morph::popup(
      "search-list",
      if self.open { folded } else { anchor },
      list,
      show_list,
      window,
      cx,
    );
    let dim = transition(
      "search-dim",
      if self.open { 1_f32 } else { 0. },
      Transition::new(Duration::from_millis(220)).ease(cubic_bezier(0.16, 1., 0.3, 1.)),
      window,
      cx,
    );

    if !self.open && bar_motion.opacity == 0. && dim == 0. {
      return div().absolute().into_any_element();
    }

    let mut popup = div()
      .absolute()
      .inset_0()
      .font_family("SF Pro Text")
      .text_color(self.palette.primary)
      .child(div().absolute().inset_0().bg(rgba(0x00000033)).opacity(dim))
      .when(self.open, |layer| {
        layer.child(
          div()
            .absolute()
            .left(px(62.))
            .right_0()
            .top(px(38.))
            .bottom_0()
            .occlude()
            .on_mouse_down(
              MouseButton::Left,
              cx.listener(|view, _, _, cx| view.dismiss(cx)),
            ),
        )
      })
      .child(background(&list_motion, self.palette));

    // Keep the outgoing results at their original layout size while the
    // surface contracts. Clipping follows the spring, including on reversal.
    if list_motion.content.opacity > 0. && list_motion.bounds.intersects(&list) {
      let mut content_motion = list_motion.content;
      let show_results = if history_available {
        let mix = if has_query || query.is_empty() {
          switch.lower.opacity
        } else {
          0.
        };
        let visibility = (mix * 2. - 1.).abs();
        content_motion.opacity *= visibility;
        content_motion.blur = content_motion.blur.max(1. - visibility);
        mix > 0.5
      } else {
        !self.last_query.is_empty()
      };
      let mut layout_bounds = list;
      if show_results {
        layout_bounds.size.height = px(500.).min(available_height);
      }
      let clip = list_motion.bounds.intersect(&layout_bounds);
      let content = if show_results {
        self.results(self.last_query.trim(), content_motion, window, cx)
      } else {
        self.recent(content_motion, cx)
      };
      let layout = div()
        .absolute()
        .left(list.origin.x - clip.origin.x)
        .top(list.origin.y - clip.origin.y)
        .w(list.size.width)
        .h(layout_bounds.size.height)
        .opacity(content_motion.opacity)
        .child(content)
        .when(
          !show_results && history_height > list.size.height,
          |panel| {
            let offset = -self.history_scroll.offset().y;
            let fade = |angle| {
              let color = self.palette.background;
              div()
                .absolute()
                .left_0()
                .right_0()
                .h(list.size.height * 0.07)
                .bg(linear_gradient(
                  angle,
                  linear_color_stop(Rgba { a: 0., ..color }, 0.),
                  linear_color_stop(color, 1.),
                ))
            };
            panel
              .when(offset > px(1.), |panel| panel.child(fade(0.).top_0()))
              .when(
                offset + list.size.height < history_height - px(1.),
                |panel| panel.child(fade(180.).bottom_0()),
              )
          },
        );
      popup = popup.child(
        panel(clip)
          .rounded(px(8.))
          .overflow_hidden()
          .when(show_list, |list| list.occlude())
          .child(layout)
          .when(!show_list || show_results != has_query, |panel| {
            panel.child(div().absolute().inset_0().occlude())
          }),
      );
    }
    popup
      .child(background(&bar_motion, self.palette))
      .child(
        panel(bar)
          .when(self.open, |bar| bar.occlude())
          .opacity(bar_motion.content.opacity)
          .child(self.field(&query, bar_motion.content, &switch, cx)),
      )
      .capture_key_down(cx.listener(|view, event: &gpui::KeyDownEvent, _, cx| {
        if view.open && event.keystroke.key == "escape" {
          view.dismiss(cx);
        }
      }))
      .into_any_element()
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn search_matches_the_desktop_insets_and_width_cap() {
    let bar = bar_bounds(px(1200.));
    assert_eq!(bar.origin, point(px(296.), px(60.)));
    assert_eq!(bar.size, size(px(660.), px(54.)));
    assert_eq!(bar_bounds(px(640.)).size.width, px(568.));
  }
}
