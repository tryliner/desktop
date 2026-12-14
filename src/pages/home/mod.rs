mod backdrop;
pub(crate) mod feed;
mod glyph;
mod hint;
mod mix_art;
mod modal;

use std::{
  cell::{Cell, RefCell},
  rc::Rc,
  time::Duration,
};

use gpui::{
  App, Bounds, Context, Entity, FocusHandle, IntoElement, MouseButton, Pixels, RenderOnce, Rgba,
  Role, Window, canvas, div, prelude::*, px, rgb, svg,
};
use gpui_base::motion::{Easing, Transition, transition};

use crate::shared::{
  motion::{
    ControlMotion, Frame, Morph, PILL_SWAP_DOWN, ScrollViewport, color_transition, state_switch,
  },
  ui::{PageContext, WAVE_FONT_FAMILY, spinner},
};

pub(super) const UI_FONT: &str = if cfg!(target_os = "linux") {
  "Inter"
} else {
  "SF Pro Text"
};

const TITLE_TOP_SIZE: f32 = 50.;
const TITLE_BOTTOM_SIZE: f32 = 80.;
const TITLE_LINE_HEIGHT: f32 = 0.93;
const PLAY_BTN_WIDTH: f32 = 132.;
const PLAY_BTN_HEIGHT: f32 = 32.;
pub(super) const SETTINGS_BTN_WIDTH: f32 = 52.;
pub(super) const SETTINGS_BTN_HEIGHT: f32 = 32.;
pub(super) const HERO_BTN_RADIUS: f32 = 9.;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum WaveDiscovery {
  Familiar,
  #[default]
  Balanced,
  Fresh,
}

impl WaveDiscovery {
  pub(super) const ALL: [Self; 3] = [Self::Familiar, Self::Balanced, Self::Fresh];

  pub(super) fn index(self) -> usize {
    match self {
      Self::Familiar => 0,
      Self::Balanced => 1,
      Self::Fresh => 2,
    }
  }

  pub(super) fn id(self) -> &'static str {
    match self {
      Self::Familiar => "familiar",
      Self::Balanced => "balanced",
      Self::Fresh => "fresh",
    }
  }

  pub(super) fn label(self) -> &'static str {
    match self {
      Self::Familiar => "Familiar",
      Self::Balanced => "Balanced",
      Self::Fresh => "Fresh",
    }
  }

  pub(super) fn caption(self) -> &'static str {
    match self {
      Self::Familiar => "~10% new",
      Self::Balanced => "Your pace",
      Self::Fresh => "~70% new",
    }
  }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ModalMount {
  Cold,
  Preparing,
  Ready,
}

pub struct HomeState {
  feed: feed::Feed,
  playing: bool,
  starting: bool,
  settings_open: bool,
  style_id: Option<&'static str>,
  discovery: WaveDiscovery,
  pub(super) draft_style_id: Option<&'static str>,
  pub(super) draft_discovery: WaveDiscovery,
  hovered_play: bool,
  hovered_settings: bool,
  hovered_glyph: bool,
  pressed_glyph: bool,
  glyph: glyph::Glyph,
  hint: Rc<RefCell<hint::Hint>>,
  pub(super) hovered_modal_close: bool,
  pub(super) hovered_modal_cancel: bool,
  pub(super) hovered_modal_play: bool,
  pub(super) hovered_chip: Option<usize>,
  pub(super) hovered_discovery: Option<WaveDiscovery>,
  pub(super) settings_anchor: Rc<Cell<Option<Bounds<Pixels>>>>,
  pub(super) glyph_anchor: Rc<Cell<Option<Bounds<Pixels>>>>,
  pub(super) modal_from_glyph: bool,
  modal_mount: ModalMount,
  pub(super) modal_height: Rc<Cell<Option<Pixels>>>,
  pub(super) modal_focus: FocusHandle,
  scroll: ScrollViewport,
}

impl HomeState {
  pub fn new(cx: &mut Context<Self>) -> Self {
    Self {
      feed: feed::mock_feed(),
      playing: false,
      starting: false,
      settings_open: false,
      style_id: None,
      discovery: WaveDiscovery::Balanced,
      draft_style_id: None,
      draft_discovery: WaveDiscovery::Balanced,
      hovered_play: false,
      hovered_settings: false,
      hovered_glyph: false,
      pressed_glyph: false,
      glyph: Default::default(),
      hint: Rc::new(RefCell::new(hint::Hint::load())),
      hovered_modal_close: false,
      hovered_modal_cancel: false,
      hovered_modal_play: false,
      hovered_chip: None,
      hovered_discovery: None,
      settings_anchor: Rc::new(Cell::new(None)),
      glyph_anchor: Rc::new(Cell::new(None)),
      modal_from_glyph: false,
      modal_mount: ModalMount::Cold,
      modal_height: Rc::new(Cell::new(None)),
      modal_focus: cx.focus_handle(),
      scroll: ScrollViewport::default(),
    }
  }

  /// A future catalog/history provider owns loading and supplies only real actions.
  #[allow(
    dead_code,
    reason = "a connected Home provider is not part of this port"
  )]
  pub(crate) fn update_feed(&mut self, feed: feed::Feed, cx: &mut Context<Self>) {
    self.feed = feed;
    cx.notify();
  }

  fn toggle_play(&mut self, cx: &mut Context<Self>) {
    self.playing = !self.playing;
    cx.notify();
  }

  pub(super) fn open_settings(
    &mut self,
    from_glyph: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) {
    self.hint.borrow_mut().note_configure();
    self.modal_from_glyph = from_glyph;
    self.draft_style_id = self.style_id;
    self.draft_discovery = self.discovery;
    self.hovered_modal_close = false;
    self.hovered_modal_cancel = false;
    self.hovered_modal_play = false;
    self.hovered_chip = None;
    self.hovered_discovery = None;
    self.settings_open = true;
    self.modal_focus.focus(window, cx);
    cx.notify();
  }

  pub(super) fn close_settings(&mut self, cx: &mut Context<Self>) {
    if self.settings_open {
      self.settings_open = false;
      cx.notify();
    }
  }

  pub(super) fn apply_settings(&mut self, cx: &mut Context<Self>) {
    self.style_id = self.draft_style_id;
    self.discovery = self.draft_discovery;
    self.playing = true;
    self.settings_open = false;
    cx.notify();
  }
}

#[derive(IntoElement)]
pub struct HomePage {
  pub state: Entity<HomeState>,
  pub exiting: bool,
  pub motion: Frame,
  pub context: PageContext,
}

impl RenderOnce for HomePage {
  fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
    self.state.read(cx).scroll.sample(window, cx);
    let dark = self.context.dark();
    let home_feed = self.state.read(cx).feed.clone();
    let layout = home_feed.layout();
    let loading = matches!(layout, feed::Layout::Skeleton);
    let skeleton = feed::skeleton(self.context, loading, window, cx);
    let offline = matches!(layout, feed::Layout::Offline);
    let sections = match layout {
      feed::Layout::Populated(sections) => Some(feed::lanes(
        sections,
        self.context,
        !self.exiting,
        window,
        cx,
      )),
      feed::Layout::Empty(retry) => {
        Some(feed::empty(retry, self.context, !self.exiting, window, cx))
      }
      _ => None,
    };
    let show_hero = matches!(layout, feed::Layout::Offline | feed::Layout::Populated(_));
    let accent = self.context.accent;

    let (playing, starting, settings_open, hovered_play, hovered_settings, settings_anchor_cell) = {
      let state = self.state.read(cx);
      (
        state.playing,
        state.starting,
        state.settings_open,
        state.hovered_play,
        state.hovered_settings,
        state.settings_anchor.clone(),
      )
    };

    let modal_ready = self.state.update(cx, |state, cx| {
      if !state.settings_open {
        return state.modal_mount == ModalMount::Ready;
      }
      if cx.reduce_motion() {
        state.modal_mount = ModalMount::Ready;
        return true;
      }
      if state.modal_mount == ModalMount::Cold {
        state.modal_mount = ModalMount::Preparing;
        cx.on_next_frame(window, |state, _, cx| {
          state.modal_mount = ModalMount::Ready;
          cx.notify();
        });
      }
      state.modal_mount == ModalMount::Ready
    });
    let modal_morph = Morph::popup(
      "wave-settings-popup",
      settings_open && modal_ready,
      window,
      cx,
    );
    let show_modal = settings_open || modal_morph.progress > 0.;

    let primary = rgb(if dark { 0xffffff } else { 0x18181b });
    let accent_text = color_transition(
      "wave-accent-text",
      accent.text,
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );
    let play_bg = color_transition(
      "wave-play-bg",
      Rgba {
        a: if hovered_play && !self.exiting {
          0.9
        } else {
          1.
        },
        ..accent.fill
      },
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    let play_ink = color_transition(
      "wave-play-ink",
      accent.ink,
      Duration::from_millis(300),
      Easing::EaseOut,
      window,
      cx,
    );

    let settings_bg_target = if dark {
      Rgba {
        r: 1.,
        g: 1.,
        b: 1.,
        a: if hovered_settings && !self.exiting {
          0.16
        } else {
          0.10
        },
      }
    } else {
      Rgba {
        r: 0.,
        g: 0.,
        b: 0.,
        a: if hovered_settings && !self.exiting {
          0.09
        } else {
          0.05
        },
      }
    };
    let settings_bg = color_transition(
      "wave-settings-bg",
      settings_bg_target,
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );

    let play_layers = state_switch(
      "my-wave-play-swap",
      playing,
      if playing { "Pause" } else { "Play" },
      px(PLAY_BTN_HEIGHT),
      PILL_SWAP_DOWN,
      window,
      cx,
      |layer| {
        let icon = if layer.key {
          "home/pause.svg"
        } else {
          "home/play.svg"
        };
        div()
          .w_full()
          .px(px(22.))
          .flex()
          .items_center()
          .justify_center()
          .gap(px(7.))
          .child(
            svg()
              .path(icon)
              .size(px(16.))
              .flex_shrink_0()
              .text_color(play_ink),
          )
          .child(div().whitespace_nowrap().child(layer.text))
      },
    );

    let backdrop_tint = if dark { accent.fill } else { accent.text };
    let motion = self.motion;

    let play_hover_state = self.state.clone();
    let play_click_state = self.state.clone();
    let play_button = div()
      .id("my-wave-play")
      .relative()
      .h(px(PLAY_BTN_HEIGHT))
      .min_w(px(PLAY_BTN_WIDTH))
      .rounded(px(HERO_BTN_RADIUS))
      .overflow_hidden()
      .bg(play_bg)
      .text_color(play_ink)
      .text_size(px(14.))
      .line_height(px(16.))
      .when(!self.exiting, |btn| {
        btn
          .press_motion(window, cx)
          .role(Role::Button)
          .aria_label(if playing { "Pause" } else { "Play" })
          .tab_index(0)
          .cursor_pointer()
          .on_hover(move |on: &bool, _, cx| {
            play_hover_state.update(cx, |s, cx| {
              s.hovered_play = *on;
              cx.notify();
            });
          })
          .on_click(move |_, _, cx| {
            play_click_state.update(cx, |s, cx| s.toggle_play(cx));
          })
      })
      .child(
        div()
          .relative()
          .size_full()
          .opacity(if starting { 0.3 } else { 1. })
          .children(play_layers),
      )
      .when(starting, |btn| {
        btn.child(
          div()
            .absolute()
            .inset_0()
            .flex()
            .items_center()
            .justify_center()
            .child(spinner(
              "my-wave-spinner",
              px(14.),
              1.8,
              play_ink,
              window,
              cx,
            )),
        )
      });

    let settings_hover_state = self.state.clone();
    let settings_click_state = self.state.clone();
    let anchor_recorder = settings_anchor_cell;
    let settings_button = div()
      .id("my-wave-settings")
      .relative()
      .w(px(SETTINGS_BTN_WIDTH))
      .h(px(SETTINGS_BTN_HEIGHT))
      .rounded(px(HERO_BTN_RADIUS))
      .flex()
      .items_center()
      .justify_center()
      .bg(settings_bg)
      .when(!self.exiting, |btn| {
        btn
          .press_motion(window, cx)
          .role(Role::Button)
          .aria_label("Configure My Wave")
          .aria_expanded(settings_open)
          .tab_index(0)
          .cursor_pointer()
          .on_hover(move |on: &bool, _, cx| {
            settings_hover_state.update(cx, |s, cx| {
              s.hovered_settings = *on;
              cx.notify();
            });
          })
          .on_click(move |_, window, cx| {
            settings_click_state.update(cx, |s, cx| s.open_settings(false, window, cx));
          })
      })
      .child(
        canvas(
          move |bounds, _, _| anchor_recorder.set(Some(bounds)),
          |_, (), _, _| {},
        )
        .absolute()
        .inset_0(),
      )
      .child(
        svg()
          .path("home/settings.svg")
          .size(px(16.))
          .flex_shrink_0()
          .text_color(primary),
      );

    let home = self.state.read(cx);
    let wave = home.glyph.clone();
    let hovered_glyph = home.hovered_glyph;
    let glyph_anchor_recorder = home.glyph_anchor.clone();
    let glyph_target = if home.pressed_glyph && !self.exiting {
      0.97
    } else {
      1.
    };
    let hint_state = home.hint.clone();
    let hint = hint_state.borrow_mut().frame(window, cx);
    let glyph_scale = transition(
      "my-wave-glyph-scale",
      glyph_target,
      Transition::new(Duration::from_millis(200)).easing(Easing::CubicBezier {
        x1: 0.4,
        y1: 0.,
        x2: 0.2,
        y2: 1.,
      }),
      window,
      cx,
    );
    let glyph_hover = self.state.clone();
    let glyph_press = self.state.clone();
    let glyph_release = self.state.clone();
    let glyph_cancel = self.state.clone();
    let glyph_click = self.state.clone();
    let wave = div()
      .absolute()
      .right(px(24.))
      .top_0()
      .h_full()
      .aspect_ratio(1.85)
      .max_w(gpui::relative(0.56))
      .child(
        div()
          .id("my-wave-glyph")
          .size_full()
          .rounded_full()
          .when(!self.exiting, |button| {
            button
              .role(Role::Button)
              .aria_label("Configure your wave")
              .aria_expanded(settings_open)
              .tab_index(0)
              .cursor_pointer()
              .focus_visible(|style| style.border_2().border_color(Rgba { a: 0.5, ..primary }))
              .on_hover(move |on: &bool, _, cx| {
                glyph_hover.update(cx, |s, cx| {
                  s.hovered_glyph = *on;
                  cx.notify();
                });
              })
              .on_mouse_down(MouseButton::Left, move |_, _, cx| {
                glyph_press.update(cx, |s, cx| {
                  s.pressed_glyph = true;
                  cx.notify();
                });
              })
              .on_mouse_up(MouseButton::Left, move |_, _, cx| {
                glyph_release.update(cx, |s, cx| {
                  s.pressed_glyph = false;
                  cx.notify();
                });
              })
              .on_mouse_up_out(MouseButton::Left, move |_, _, cx| {
                glyph_cancel.update(cx, |s, cx| {
                  if s.pressed_glyph {
                    s.pressed_glyph = false;
                    cx.notify();
                  }
                });
              })
              .on_click(move |_, window, cx| {
                glyph_click.update(cx, |s, cx| s.open_settings(true, window, cx));
              })
          })
          .child(
            canvas(
              move |bounds, _, _| glyph_anchor_recorder.set(Some(bounds)),
              |_, (), _, _| {},
            )
            .absolute()
            .inset_0(),
          )
          .child(
            glyph::element(
              wave,
              dark,
              accent.text,
              playing,
              hovered_glyph,
              !self.exiting,
              glyph_scale,
            )
            .size_full(),
          ),
      )
      .child(hint::element(
        hint,
        &self.state,
        dark,
        accent.text,
        self.exiting,
      ));

    let hero = div()
      .relative()
      .w_full()
      .flex()
      .items_center()
      .justify_between()
      .gap(px(24.))
      .px(px(24.))
      .pt(px(24.))
      .pb(px(14.))
      .child(wave)
      .child(
        div()
          .flex()
          .flex_col()
          .items_start()
          .child(
            div()
              .id("my-wave-title")
              .role(Role::Heading)
              .aria_level(1)
              .flex()
              .flex_col()
              .font_family(WAVE_FONT_FAMILY)
              .child(
                div()
                  .text_size(px(TITLE_TOP_SIZE))
                  .line_height(px(TITLE_TOP_SIZE * TITLE_LINE_HEIGHT))
                  .text_color(primary)
                  .child(motion.label("My")),
              )
              .child(
                div()
                  .text_size(px(TITLE_BOTTOM_SIZE))
                  .line_height(px(TITLE_BOTTOM_SIZE * TITLE_LINE_HEIGHT))
                  .text_color(accent_text)
                  .child(motion.label("Wave")),
              ),
          )
          .child(
            div()
              .mt(px(20.))
              .flex()
              .items_center()
              .gap(px(8.))
              .font_family(UI_FONT)
              .child(play_button)
              .child(settings_button),
          ),
      );

    div()
      .id("home-page")
      .relative()
      .size_full()
      .map(|page| {
        self
          .state
          .read(cx)
          .scroll
          .bind(page, self.state.entity_id(), px(20.))
      })
      .pt(px(10.))
      .pb(px(16.))
      .min_w_0()
      .when(show_hero, |page| {
        page
          .child(backdrop::my_wave_backdrop(dark, backdrop_tint, window))
          .child(hero)
      })
      .when(offline, |page| page.child(feed::offline(self.context)))
      .children(sections)
      .child(skeleton)
      .when(show_modal, |page| {
        page.child(modal::wave_settings_modal(
          &self.state,
          dark,
          accent,
          modal_morph,
          settings_open,
          window,
          cx,
        ))
      })
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn discovery_modes_match_electron_copy_and_order() {
    let items: Vec<_> = WaveDiscovery::ALL
      .into_iter()
      .map(|m| (m.index(), m.id(), m.label(), m.caption()))
      .collect();
    assert_eq!(
      items,
      vec![
        (0, "familiar", "Familiar", "~10% new"),
        (1, "balanced", "Balanced", "Your pace"),
        (2, "fresh", "Fresh", "~70% new"),
      ]
    );
  }

  #[test]
  fn title_line_heights_match_electron_leading_093() {
    assert!((TITLE_TOP_SIZE * TITLE_LINE_HEIGHT - 46.5).abs() < 0.001);
    assert!((TITLE_BOTTOM_SIZE * TITLE_LINE_HEIGHT - 74.4).abs() < 0.001);
  }
}
