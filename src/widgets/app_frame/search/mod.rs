mod content;

use std::{
  cell::Cell,
  rc::Rc,
  time::{Duration, Instant},
};

use gpui::{
  Bounds, Context, Div, Entity, MouseButton, Pixels, Render, Rgba, ScrollHandle, SharedString,
  Task, Window, WindowAppearance, canvas, div, point, prelude::*, px, rgb, rgba, size,
};
use gpui_base::input::{InputEditorStyle, InputEvent, InputState};

use crate::{
  features::{
    navigation::{Collection, Navigation, NavigationAction},
    search::{Filter, History},
  },
  shared::{
    motion::{Frame, Morph, TextSwitch},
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

  fn local_matches(&self, query: &str) -> impl Iterator<Item = Collection> {
    let lower = query.trim().to_lowercase();
    Collection::ALL.into_iter().filter(move |kind| {
      matches!(self.filter, Filter::All | Filter::Playlists)
        && kind.title().to_lowercase().contains(&lower)
    })
  }

  fn query_changed(&mut self, cx: &mut Context<Self>) {
    self.debounce = None;
    self.history_scroll.set_offset(Default::default());
    // Reveal local matches with the panel. Only debounce the empty state
    // so it does not flash between keystrokes.
    let query = self.input.read(cx).value();
    if query.trim().encode_utf16().count() >= 2 && self.local_matches(&query).next().is_none() {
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

// Clip in the moving panel's local coordinates. Its children keep their natural
// font and icon sizes, including when a transition changes direction.
fn surface(bounds: Bounds<Pixels>, palette: Palette) -> Div {
  panel(bounds).rounded(px(8.)).overflow_hidden().child(
    div()
      .absolute()
      .inset_0()
      .rounded(px(8.))
      .bg(palette.background)
      .border_1()
      .border_color(palette.border),
  )
}

// The results spring travels with the list when there is no history. In that
// case all visible space belongs to results, even halfway through closing.
fn results_share(list: f32, results: f32) -> f32 {
  if list == 0. {
    0.
  } else {
    (results / list).clamp(0., 1.)
  }
}

fn layer_weight(share: f32) -> f32 {
  // Keep the text legible outside the brief crossing at half height.
  let t = ((share - 0.2) / 0.6).clamp(0., 1.);
  t * t * (3. - 2. * t)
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
    let has_query = !query.trim().is_empty();
    let history_available = !self.history.items().is_empty();
    let switch = TextSwitch::sample("search-text", !query.is_empty(), window, cx);
    let popup_motion = Morph::popup("search-popup", self.open, window, cx);
    let list_motion = Morph::popup("search-list", has_query || history_available, window, cx);
    let results_motion = Morph::popup("search-results-mode", has_query, window, cx);
    if !query.is_empty() {
      self.last_query = query.clone();
      self.last_offset = self.input.read(cx).scroll_offset().x;
    } else if switch.lower.opacity == 0. && results_motion.progress == 0. {
      self.last_query = SharedString::default();
    }

    let history_height = self.history_height(window);
    let list_y = bar.bottom() + window.pixel_snap(px(8.));
    let available = (viewport.height - list_y - px(6.)).max(px(0.));
    let history_size = Morph::resize(
      "search-history-height",
      history_height.min(px(480.)).min(available),
      self.open,
      window,
      cx,
    );
    if !self.open && popup_motion.progress == 0. {
      return div().absolute().into_any_element();
    }

    let frame = popup_motion.frame();
    let field_bounds = popup_motion.bounds(anchor, bar);
    let list_area = |height| Bounds::new(point(bar.left(), list_y), size(bar.size.width, height));
    let results_height = px(500.).min(available);

    let share = results_share(list_motion.progress, results_motion.progress);
    let list_height = if cx.reduce_motion() {
      if has_query {
        results_height
      } else {
        history_size
      }
    } else {
      history_size + (results_height - history_size) * share
    };
    // A list can expand from the field while the entire search is still
    // opening from the sidebar. Compose the two motions in that order.
    let inset = bar.size.width * 0.22;
    let folded = Bounds::new(
      bar.origin + point(inset, px(12.)),
      size(bar.size.width - inset * 2., bar.size.height - px(24.)),
    );
    let list_bounds = popup_motion.bounds(
      Bounds::new(
        point(anchor.left(), anchor.bottom()),
        size(anchor.size.width, px(0.)),
      ),
      list_motion.bounds(folded, list_area(list_height)),
    );
    let mut popup = div()
      .absolute()
      .inset_0()
      .opacity(frame.opacity)
      .font_family("SF Pro Text")
      .text_color(self.palette.primary)
      .child(div().absolute().inset_0().bg(rgba(0x00000033)))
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
      });

    if list_motion.progress > 0. && list_bounds.size.height > px(0.) {
      let reveal = list_motion.frame();
      let mut list = surface(list_bounds, self.palette)
        .opacity(reveal.opacity)
        .when(self.open, |panel| panel.occlude());

      // History and results share the same blend as the panel's height.
      // Keep the outgoing layer underneath the active one on reversal.
      let mix = layer_weight(share);
      for show_results in [!has_query, has_query] {
        let weight = if show_results { mix } else { 1. - mix };
        if weight == 0. || (show_results && self.last_query.is_empty()) {
          continue;
        }
        let offset = if show_results { 1. - share } else { -share };
        let motion = Frame {
          opacity: weight,
          blur: if cx.reduce_motion() {
            0.
          } else {
            frame.blur.max(reveal.blur).max(1. - weight)
          },
          y: if cx.reduce_motion() { 0. } else { offset * 10. },
          ..frame
        };
        let height = if show_results {
          results_height
        } else {
          history_size
        };
        let mut layer = div()
          .absolute()
          .left_0()
          .top(px(motion.y))
          .w(bar.size.width)
          .h(height)
          .opacity(motion.opacity);
        if show_results {
          layer = layer.child(self.results(self.last_query.trim(), motion, window, cx));
        } else {
          layer = layer.child(self.history_panel(height, history_height, motion, cx));
        }
        list = list
          .child(layer)
          .when(!self.open || show_results != has_query, |panel| {
            panel.child(div().absolute().inset_0().occlude())
          });
      }
      popup = popup.child(list);
    }
    popup
      .child(
        surface(field_bounds, self.palette)
          .when(self.open, |bar| bar.occlude())
          .child(self.field(&query, frame, &switch, window, cx)),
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
  fn list_reveal_preserves_content_until_history_takes_its_place() {
    for expansion in [0.05, 0.5, 1.] {
      assert_eq!(results_share(expansion, expansion), 1.);
      assert_eq!(results_share(expansion, 0.), 0.);
      assert_eq!(results_share(expansion, expansion * 0.5), 0.5);
    }
    assert_eq!(results_share(0., 0.), 0.);
    for share in [0., 0.2, 0.4, 0.5, 0.75, 1.] {
      assert!((layer_weight(share) + layer_weight(1. - share) - 1.).abs() < 0.00001);
    }
  }

  #[test]
  fn search_matches_the_desktop_insets_and_width_cap() {
    let bar = bar_bounds(px(1200.));
    assert_eq!(bar.origin, point(px(296.), px(60.)));
    assert_eq!(bar.size, size(px(660.), px(54.)));
    assert_eq!(bar_bounds(px(640.)).size.width, px(568.));
  }
}
