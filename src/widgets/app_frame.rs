mod layout;
mod navigation;
mod panels;
mod trace;

use std::rc::Rc;

use gpui::{
  AnyElement, Context, Entity, FocusHandle, Modifiers, Render, Window, WindowAppearance, div,
  prelude::*, px,
};

use crate::{
  features::{
    desktop_window::{WindowControls, WindowSession, resize_handles},
    navigation::{Destination, Navigation, NavigationAction},
  },
  shared::ui::{ThemePreference, window_colors},
};

pub struct AppFrame {
  page: Box<dyn Fn(Destination) -> AnyElement>,
  controls: WindowControls,
  navigation: Entity<Navigation>,
  trace: Option<Rc<trace::FrameTrace>>,
  theme: ThemePreference,
  settings_open: bool,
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
    cx.observe_window_appearance(window, |_, _, cx| cx.notify())
      .detach();

    let close_session = Rc::clone(&session);
    window.on_window_should_close(cx, move |window, _| {
      close_session.save(window);
      true
    });

    cx.observe_in(&navigation, window, |view, _, window, cx| {
      view.update_overlay_focus(window, cx);
      cx.notify();
    })
    .detach();

    Self {
      page: Box::new(page),
      controls: WindowControls::new(session, window, cx),
      navigation,
      trace: trace::FrameTrace::from_env(),
      theme: ThemePreference::System,
      settings_open: false,
      overlay_focus: cx.focus_handle(),
      previous_focus: None,
    }
  }

  fn appearance(&self, window: &Window) -> WindowAppearance {
    if self.trace.is_some() {
      WindowAppearance::Dark
    } else {
      self.theme.resolve(window.appearance())
    }
  }

  fn update_overlay_focus(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    let open = self.navigation.read(cx).settings_open();
    if open == self.settings_open {
      return;
    }
    if open {
      self.previous_focus = window.focused(cx);
      self.overlay_focus.focus(window, cx);
    } else if let Some(focus) = self.previous_focus.take() {
      focus.focus(window, cx);
    }
    self.settings_open = open;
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
      controls: &self.controls,
      navigation: &self.navigation,
      colors: &colors,
      trace: self.trace.as_ref(),
    }
    .render(window, cx);
    let settings_open = state.settings_open();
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
      .when(settings_open, |frame| {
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
          move |theme, _, cx| {
            theme_view
              .update(cx, |view, cx| {
                view.theme = theme;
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
          ("left", modifiers)
            if !settings_open
              && modifiers
                == (Modifiers {
                  alt: true,
                  ..Default::default()
                }) =>
          {
            NavigationAction::Back
          }
          ("right", modifiers)
            if !settings_open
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
