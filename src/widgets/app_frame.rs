mod layout;
mod navigation;
mod panels;
mod search;
mod trace;

use std::{rc::Rc, time::Instant};

use gpui::{
  AnyElement, Context, Entity, FocusHandle, Modifiers, Render, SpringConfig, Window,
  WindowAppearance, div, prelude::*, px,
};
use gpui_base::input::{InputEvent, InputState};

use crate::{
  features::{
    desktop_window::{WindowControls, WindowSession, resize_handles},
    navigation::{Destination, Navigation, NavigationAction, Overlay},
  },
  shared::ui::{ThemePreference, motion::SpringPresence, window_colors},
};

pub struct AppFrame {
  page: Box<dyn Fn(Destination) -> AnyElement>,
  controls: WindowControls,
  navigation: Entity<Navigation>,
  search: Entity<InputState>,
  search_anchor: search::Anchor,
  search_motion: SpringPresence,
  trace: Option<Rc<trace::FrameTrace>>,
  theme: ThemePreference,
  overlay: Option<Overlay>,
  overlay_focus: FocusHandle,
  previous_focus: Option<FocusHandle>,
}

impl AppFrame {
  pub fn new(
    navigation: Entity<Navigation>,
    page: impl Fn(Destination) -> AnyElement + 'static,
    session: WindowSession,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Self {
    let session = Rc::new(session);
    session.observe(window);
    let observer = Rc::clone(&session);
    cx.observe_window_bounds(window, move |_, window, cx| {
      observer.observe(window);
      cx.notify();
    })
    .detach();
    cx.observe_window_appearance(window, |view, window, cx| {
      view.update_input_theme(window, cx);
      cx.notify();
    })
    .detach();

    let close_session = Rc::clone(&session);
    window.on_window_should_close(cx, move |window, _| {
      close_session.save(window);
      true
    });

    let search = cx.new(|cx| InputState::new(window, cx).placeholder("Find a section"));
    cx.subscribe_in(&search, window, |view, input, event, _, cx| match event {
      InputEvent::Change => cx.notify(),
      InputEvent::PressEnter { .. } => {
        if let Some(destination) = search::destinations(&input.read(cx).value()).next() {
          Navigation::send(&view.navigation, NavigationAction::Open(destination), cx);
        }
      }
      _ => {}
    })
    .detach();
    cx.observe_in(&navigation, window, |view, _, window, cx| {
      view.update_overlay_focus(window, cx);
      cx.notify();
    })
    .detach();

    let view = Self {
      page: Box::new(page),
      controls: WindowControls::new(session, window, cx),
      navigation,
      search,
      search_anchor: Default::default(),
      search_motion: SpringPresence::new(SpringConfig::new(520., 41., 0.8)),
      trace: trace::FrameTrace::from_env(),
      theme: ThemePreference::System,
      overlay: None,
      overlay_focus: cx.focus_handle(),
      previous_focus: None,
    };
    view.update_input_theme(window, cx);
    view
  }

  fn appearance(&self, window: &Window) -> WindowAppearance {
    if self.trace.is_some() {
      WindowAppearance::Dark
    } else {
      self.theme.resolve(window.appearance())
    }
  }

  fn update_input_theme(&self, window: &Window, cx: &mut gpui::App) {
    use gpui_base::{Theme, ThemeAppearance, theme_tokens::ColorTokens};
    let (appearance, colors) = match self.appearance(window) {
      WindowAppearance::Dark | WindowAppearance::VibrantDark => {
        (ThemeAppearance::Dark, ColorTokens::dark())
      }
      _ => (ThemeAppearance::Light, ColorTokens::light()),
    };
    let theme = Theme::global_mut(cx);
    theme.appearance = appearance;
    theme.tokens.colors = colors;
  }

  fn update_overlay_focus(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    let current = self.navigation.read(cx).overlay();
    if current == self.overlay {
      return;
    }
    self
      .search_motion
      .retarget(current == Some(Overlay::Search), Instant::now());
    if self.overlay.is_none() {
      self.previous_focus = window.focused(cx);
    }
    match current {
      Some(Overlay::Search) => self.search.update(cx, |input, cx| {
        input.set_value("", window, cx);
        input.focus(window, cx);
      }),
      Some(Overlay::Settings) => self.overlay_focus.focus(window, cx),
      None => {
        if let Some(focus) = self.previous_focus.take() {
          focus.focus(window, cx);
        }
      }
    }
    self.overlay = current;
  }
}

impl Render for AppFrame {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    let colors = window_colors(self.appearance(window));
    let state = self.navigation.read(cx);
    let custom_titlebar = self.controls.uses_custom_titlebar(window);
    let layout = layout::FrameLayout {
      page: (self.page)(state.destination()),
      page_revision: state.page_revision(),
      search_anchor: &self.search_anchor,
      controls: &self.controls,
      navigation: &self.navigation,
      colors: &colors,
      trace: self.trace.as_ref(),
    }
    .render(window, cx);
    let overlay = state.overlay();
    let search_open = overlay == Some(Overlay::Search);
    let (progress, moving) = self
      .search_motion
      .sample(Instant::now(), cx.reduce_motion());
    let show_search = overlay != Some(Overlay::Settings) && (search_open || progress > 0.);
    if show_search && moving {
      window.request_animation_frame();
    }
    let nav = self.navigation.clone();
    let shortcuts = nav.clone();
    let theme_view = cx.weak_entity();

    div()
      .relative()
      .size_full()
      .bg(colors.canvas)
      .text_color(colors.foreground)
      .when(!window.is_maximized() && !window.is_fullscreen(), |frame| {
        frame.rounded(px(12.)).overflow_hidden()
      })
      .child(layout)
      .when(show_search, |frame| {
        frame.child(
          search::SearchPopup {
            input: &self.search,
            query: &self.search.read(cx).value(),
            navigation: &nav,
            focus: &self.overlay_focus,
            colors: &colors,
            anchor: &self.search_anchor,
            open: search_open,
            progress,
          }
          .render(window),
        )
      })
      .when(overlay == Some(Overlay::Settings), |frame| {
        let dismiss = nav.clone();
        let layer = div()
          .absolute()
          .inset_0()
          .on_key_down(move |event, _, cx| {
            if event.keystroke.key == "escape" {
              Navigation::send(&dismiss, NavigationAction::Dismiss, cx);
              cx.stop_propagation();
            }
          })
          .child(panels::backdrop(&nav));
        frame.child(layer.child(panels::settings(
          self.theme,
          &self.overlay_focus,
          &colors,
          &nav,
          move |theme, window, cx| {
            theme_view
              .update(cx, |view, cx| {
                view.theme = theme;
                view.update_input_theme(window, cx);
                cx.notify();
              })
              .ok();
          },
        )))
      })
      .children(resize_handles(window, custom_titlebar))
      .map(|frame| self.controls.with_shortcuts(frame))
      .on_key_down(move |event, _, cx| {
        let action = match (event.keystroke.key.as_str(), event.keystroke.modifiers) {
          ("/" | "slash", modifiers) if modifiers == Modifiers::default() && overlay.is_none() => {
            NavigationAction::Toggle(Overlay::Search)
          }
          ("left", modifiers)
            if overlay.is_none()
              && modifiers
                == (Modifiers {
                  alt: true,
                  ..Default::default()
                }) =>
          {
            NavigationAction::Back
          }
          ("right", modifiers)
            if overlay.is_none()
              && modifiers
                == (Modifiers {
                  alt: true,
                  ..Default::default()
                }) =>
          {
            NavigationAction::Forward
          }
          _ => return,
        };
        Navigation::send(&shortcuts, action, cx);
        cx.stop_propagation();
      })
  }
}
