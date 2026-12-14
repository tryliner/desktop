mod layout;
mod navigation;
mod panels;
mod search;
mod trace;

use std::{rc::Rc, time::Instant};

use gpui::{
  AnyElement, Context, Entity, FocusHandle, Modifiers, Render, Window, WindowAppearance, div,
  prelude::*, px,
};

use crate::{
  features::{
    desktop_window::{WindowControls, WindowSession, resize_handles},
    navigation::{Collection, Destination, Navigation, NavigationAction, Overlay},
  },
  shared::{
    motion::{self, Layer, Presence},
    ui::{ThemePreference, window_colors},
  },
};

type PageRenderer = dyn Fn(&Layer<Destination>) -> AnyElement;

pub struct AppFrame {
  page: Box<PageRenderer>,
  pages: Presence<Destination>,
  dialog: Presence<()>,
  controls: WindowControls,
  navigation: Entity<Navigation>,
  trace: Option<Rc<trace::FrameTrace>>,
  theme: ThemePreference,
  overlay: Option<Overlay>,
  search: Entity<search::Search>,
  search_anchor: search::Anchor,
  overlay_focus: FocusHandle,
  previous_focus: Option<FocusHandle>,
}

impl AppFrame {
  pub fn new(
    navigation: Entity<Navigation>,
    page: impl Fn(&Layer<Destination>) -> AnyElement + 'static,
    session: WindowSession,
    app_id: &'static str,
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

    let search_anchor = search::Anchor::default();
    let search = cx.new(|cx| {
      search::Search::new(
        app_id,
        navigation.clone(),
        search_anchor.clone(),
        window,
        cx,
      )
    });
    Self {
      page: Box::new(page),
      pages: Presence::new(motion::PAGE),
      dialog: Presence::new(motion::DIALOG),
      controls: WindowControls::new(session, window, cx),
      navigation,
      trace: trace::FrameTrace::from_env(),
      theme: ThemePreference::System,
      overlay: None,
      search,
      search_anchor,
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
    let current = self.navigation.read(cx).overlay();
    if current == self.overlay {
      return;
    }
    if self.overlay.is_none() {
      self.previous_focus = window.focused(cx);
    }
    let appearance = self.appearance(window);
    self.search.update(cx, |search, cx| {
      search.set_open(current == Some(Overlay::Search), appearance, window, cx);
    });
    match current {
      Some(Overlay::Settings) => self.overlay_focus.focus(window, cx),
      Some(Overlay::Search) => {}
      None => {
        if let Some(focus) = self.previous_focus.take() {
          focus.focus(window, cx);
        } else {
          window.blur(cx);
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
    let destination = state.destination();
    let overlay = state.overlay();
    let settings_open = overlay == Some(Overlay::Settings);
    let groups = match destination {
      Destination::Home => 1,
      Destination::Library => 1 + Collection::ALL.len(),
      Destination::Collection(_) => 2,
    };
    let now = Instant::now();
    let immediate = self.trace.is_some() || cx.reduce_motion();
    let page_moving = self.pages.update(Some(destination), groups, now, immediate);
    let dialog_moving = self
      .dialog
      .update(settings_open.then_some(()), 1, now, immediate);
    if page_moving || dialog_moving {
      window.request_animation_frame();
    }

    let pages = div()
      .absolute()
      .inset_0()
      .children(self.pages.layers().iter().map(|layer| {
        div()
          .absolute()
          .inset_0()
          .when(!layer.exiting, |page| page.occlude())
          .child((self.page)(layer))
      }));
    let custom_titlebar = self.controls.uses_custom_titlebar(window);
    let layout = layout::FrameLayout {
      pages,
      search_anchor: &self.search_anchor,
      controls: &self.controls,
      navigation: &self.navigation,
      colors: &colors,
      trace: self.trace.as_ref(),
    }
    .render(window, cx);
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
      .child(self.search.clone())
      .when_some(self.dialog.layers().first(), |frame, dialog| {
        let motion = dialog.frame(0);
        let dismiss = nav.clone();
        let layer = div()
          .absolute()
          .inset_0()
          .opacity(motion.opacity)
          .on_key_down(move |event, _, cx| {
            if settings_open && event.keystroke.key == "escape" {
              Navigation::send(&dismiss, NavigationAction::Dismiss, cx);
              cx.stop_propagation();
            }
          })
          .child(panels::backdrop(&nav, settings_open));
        frame.child(layer.child(panels::settings(
          self.theme,
          motion,
          settings_open.then_some(&self.overlay_focus),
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
