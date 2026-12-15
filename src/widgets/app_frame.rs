mod layout;
pub(crate) mod mini_player;
mod navigation;
mod overlay_anchor;
mod profile;
mod reveal;
mod search;
mod settings;
mod settings_motion;
mod trace;

use std::rc::Rc;

use gpui::{
  AnyElement, Context, Entity, FocusHandle, Modifiers, Render, Window, WindowAppearance, div,
  prelude::*, px,
};

use crate::{
  features::{
    desktop_window::{WindowControls, WindowSession, resize_handles},
    navigation::{Destination, Navigation, NavigationAction, Overlay},
  },
  shared::{
    motion::{self, Layer, Presence},
    ui::{PageContext, window_colors},
  },
};

type PageRenderer = dyn Fn(&Layer<Destination>, PageContext) -> AnyElement;

pub struct AppFrame {
  page: Box<PageRenderer>,
  mini_player: Option<mini_player::Snapshot>,
  backdrop: Entity<Backdrop>,
  pages: Presence<Destination>,
  dialog: settings_motion::SettingsMotion,
  controls: WindowControls,
  navigation: Entity<Navigation>,
  trace: Option<Rc<trace::FrameTrace>>,
  settings: Entity<settings::Settings>,
  profile: Entity<profile::Profile>,
  profile_focus: FocusHandle,
  overlay: Option<Overlay>,
  search: Entity<search::Search>,
  anchors: overlay_anchor::OverlayAnchors,
  overlay_focus: FocusHandle,
  previous_focus: Option<FocusHandle>,
}

impl AppFrame {
  pub fn new(
    navigation: Entity<Navigation>,
    page: impl Fn(&Layer<Destination>, PageContext) -> AnyElement + 'static,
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
      view.sync_overlay(window, cx);
      cx.notify();
    })
    .detach();

    let settings = cx.new(|cx| settings::Settings::new(app_id, navigation.clone(), window, cx));
    cx.subscribe(&settings, |view, _, _: &settings::Changed, cx| {
      view.backdrop.update(cx, |_, cx| cx.notify());
      cx.notify();
    })
    .detach();
    let anchors = overlay_anchor::OverlayAnchors::default();
    let search = cx.new(|cx| {
      search::Search::new(
        app_id,
        navigation.clone(),
        anchors.search.clone(),
        window,
        cx,
      )
    });
    let overlay_focus = cx.focus_handle();
    let profile_focus = cx.focus_handle();
    let profile = cx.new(|cx| {
      profile::Profile::new(
        app_id,
        navigation.clone(),
        profile_focus.clone(),
        window,
        cx,
      )
    });
    cx.observe(&profile, |_, _, cx| cx.notify()).detach();
    let owner = cx.weak_entity();
    Self {
      page: Box::new(page),
      mini_player: None,
      backdrop: cx.new(|_| Backdrop(owner)),
      pages: Presence::new(motion::PAGE),
      dialog: settings_motion::SettingsMotion::new(),
      controls: WindowControls::new(session, window, cx),
      navigation,
      trace: trace::FrameTrace::from_env(),
      settings,
      profile,
      profile_focus,
      overlay: None,
      search,
      anchors,
      overlay_focus,
      previous_focus: None,
    }
  }

  #[allow(dead_code, reason = "No native playback controller on this branch")]
  pub(crate) fn set_mini_player(
    &mut self,
    snapshot: Option<mini_player::Snapshot>,
    cx: &mut Context<Self>,
  ) {
    self.mini_player = snapshot;
    self.backdrop.update(cx, |_, cx| cx.notify());
    cx.notify();
  }

  fn appearance(&self, window: &Window, cx: &gpui::App) -> WindowAppearance {
    if self.trace.is_some() {
      WindowAppearance::Dark
    } else {
      self.settings.read(cx).theme.resolve(window.appearance())
    }
  }

  fn sync_overlay(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    let current = self.navigation.read(cx).overlay();
    if current == self.overlay {
      return;
    }
    if self.overlay.is_none() {
      self.previous_focus = window.focused(cx);
    }
    let appearance = self.appearance(window, cx);
    self.search.update(cx, |search, cx| {
      search.set_open(current == Some(Overlay::Search), appearance, window, cx);
    });
    if self.overlay == Some(Overlay::Settings) {
      self
        .settings
        .update(cx, |settings, cx| settings.cancel_switch(cx));
    }
    if current == Some(Overlay::Profile) {
      self
        .profile
        .update(cx, |profile, cx| profile.open(appearance, cx));
    } else if self.overlay == Some(Overlay::Profile) {
      self.profile.update(cx, |profile, cx| {
        profile.close();
        cx.notify();
      });
    }
    let returning = self.overlay == Some(Overlay::Profile) && current == Some(Overlay::Settings);
    if current == Some(Overlay::Settings) && !returning {
      self
        .settings
        .update(cx, |settings, cx| settings.open(window, cx));
    }
    match current {
      Some(Overlay::Settings) if returning => {
        let focus = self.settings.read(cx).profile_entry_focus.clone();
        focus.focus(window, cx);
      }
      Some(Overlay::Settings) => self.overlay_focus.focus(window, cx),
      Some(Overlay::Profile) => self.profile_focus.focus(window, cx),
      Some(Overlay::Search) => {}
      None => {
        if let Some(focus) = self.previous_focus.take() {
          focus.focus(window, cx);
        } else {
          window.blur(cx);
        }
      }
    }
    self.backdrop.update(cx, |_, cx| cx.notify());
    self.overlay = current;
  }
}

// Cache the page behind Settings, but not during a page or theme transition.
struct Backdrop(gpui::WeakEntity<AppFrame>);
impl Render for Backdrop {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    let Some(owner) = self.0.upgrade() else {
      return div();
    };
    let frame = owner.read(cx);
    let colors = window_colors(frame.appearance(window, cx));
    frame.layout(window, cx, &colors, None)
  }
}

impl AppFrame {
  fn layout(
    &self,
    window: &Window,
    cx: &gpui::App,
    colors: &crate::shared::ui::WindowColors,
    disk: Option<reveal::Disk>,
  ) -> gpui::Div {
    let appearance = self.appearance(window, cx);
    let settings = self.settings.read(cx);
    let show_cached = settings.show_cached();
    let page_ctx = PageContext {
      show_cached,
      appearance,
      accent: settings.accent_tones(appearance),
    };
    let pages = div()
      .absolute()
      .inset_0()
      .children(self.pages.layers().iter().map(|layer| {
        let motion = layer.frame();
        div()
          .absolute()
          .left_0()
          .top(px(motion.y))
          .size_full()
          .opacity(motion.opacity)
          .when(!layer.exiting, |page| page.occlude())
          .child((self.page)(layer, page_ctx))
      }));
    layout::FrameLayout {
      accent: settings.accent(),
      appearance,
      pages,
      mini_player: self
        .mini_player
        .clone()
        .map(|snapshot| mini_player::MiniPlayer {
          snapshot,
          page: page_ctx,
        }),
      show_cached,
      anchors: &self.anchors,
      controls: &self.controls,
      navigation: &self.navigation,
      profile: &self.profile,
      colors,
      disk,
      trace: self.trace.as_ref(),
    }
    .render(window, cx)
  }
}

impl Render for AppFrame {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    let appearance = self.appearance(window, cx);
    let profile_anchor = self.anchors.profile.get();
    self
      .profile
      .update(cx, |view, _| view.set_anchor(profile_anchor));
    if self.profile.read(cx).needs_appearance(appearance) {
      self
        .profile
        .update(cx, |view, cx| view.sync_appearance(appearance, cx));
    }
    let colors = window_colors(appearance);
    let disk = self
      .settings
      .read(cx)
      .reveal
      .clone()
      .sample(appearance, window, cx);
    let state = self.navigation.read(cx);
    let destination = state.destination();
    let overlay = state.overlay();
    let settings_open = overlay == Some(Overlay::Settings);
    let now = cx.background_executor().now();
    let immediate = self.trace.is_some() || cx.reduce_motion();
    let page_moving = self.pages.update(Some(destination), now, immediate);
    let dialog = self.dialog.sample(settings_open, window, cx);
    if page_moving {
      window.request_animation_frame();
    }
    let blur = dialog.map_or(0., |motion| motion.frame().blur);
    if self.settings.read(cx).opening_blur != blur {
      self.settings.update(cx, |settings, cx| {
        settings.opening_blur = blur;
        cx.notify();
      });
    }
    let custom_titlebar = self.controls.uses_custom_titlebar(window);
    let layout = if settings_open
      && dialog.is_some()
      && !page_moving
      && disk.is_none()
      && self.trace.is_none()
    {
      self
        .backdrop
        .clone()
        .cached(gpui::StyleRefinement::default().size_full())
        .into_any_element()
    } else {
      self.layout(window, cx, &colors, disk).into_any_element()
    };
    let nav = self.navigation.clone();
    let shortcuts = nav.clone();

    div()
      .relative()
      .size_full()
      .bg(colors.canvas)
      .text_color(colors.foreground)
      .when(!window.is_maximized() && !window.is_fullscreen(), |frame| {
        frame.rounded(px(12.)).overflow_hidden()
      })
      .when_some(disk, |frame, d| d.paint(frame, |a| window_colors(a).canvas))
      .child(layout)
      .child(self.search.clone())
      .when_some(dialog, |frame, motion| {
        frame.child(settings::dialog(
          self.settings.clone(),
          &nav,
          settings_open.then_some(&self.overlay_focus),
          motion,
          self.anchors.settings.get(),
          window,
        ))
      })
      .when(overlay == Some(Overlay::Profile), |frame| {
        let keys = self.profile.clone();
        frame.capture_key_down(move |event, window, cx| {
          if event.keystroke.key == "escape" {
            keys.update(cx, |profile, cx| profile.back_or_dismiss(window, cx));
            window.prevent_default();
            cx.stop_propagation();
          }
        })
      })
      .child(self.profile.clone())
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
