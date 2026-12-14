mod about;
mod account;
mod appearance;
mod controls;
mod dialog;
mod discord;
mod menu_select;
mod overlay;
mod playback;
mod shortcuts;
mod sidebar;
mod storage;
mod youtube;

// Use the same family for painted labels and measured controls. On Linux,
// SF Pro otherwise resolves to a platform fallback with narrower metrics.
const SETTINGS_FONT: &str = if cfg!(target_os = "linux") {
  "Inter"
} else {
  "SF Pro Text"
};

pub(crate) use dialog::dialog;
use std::{
  io,
  path::PathBuf,
  time::{Duration, Instant},
};

use gpui::{
  Context, Entity, EventEmitter, FontWeight, PathPromptOptions, Pixels, Point, Render, Rgba, Role,
  ScrollHandle, Task, Window, WindowAppearance, div, prelude::*, px, rgb, svg,
};
use gpui_base::{
  input::{InputEditorStyle, InputEvent, InputState},
  motion::Easing,
};

use crate::{
  features::{
    navigation::{Navigation, NavigationAction},
    storage::{Category, Overview, Preferences, Storage, format_bytes},
  },
  shared::{
    motion::{self, Frame, Presence, Preset, SMOOTH_EASE, color_transition},
    ui::ThemePreference,
  },
};

pub(super) struct Changed;
impl EventEmitter<Changed> for Settings {}

const DISARM_AFTER: Duration = Duration::from_secs(3);
const SETTLED_SPEED_PX_PER_MS: f32 = 0.25;
const STOPPED_AFTER: Duration = Duration::from_millis(50);
// Use the same reversible timeline as page navigation. The dialog owns its own
// entrance; a newly selected settings page travels just six logical pixels.
const TAB_MOTION: Preset = Preset {
  initial: Frame {
    y: 6.,
    ..motion::PAGE.initial
  },
  enter_duration: Duration::from_millis(160),
  ..motion::PAGE
};
const SCREEN_TRANSITION: Duration = Duration::from_millis(320);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Tab {
  Account,
  Playback,
  Shortcuts,
  Appearance,
  Overlay,
  Youtube,
  Discord,
  Storage,
  About,
}

impl Tab {
  fn header(self) -> (&'static str, &'static str) {
    match self {
      Self::Account => (
        "Account",
        "Your email, password and the devices signed in to Liner.",
      ),
      Self::Playback => (
        "Playback",
        "Queue behavior, click actions and audio output.",
      ),
      Self::Shortcuts => (
        "Shortcuts",
        "Customize global system-wide and player keyboard shortcuts.",
      ),
      Self::Appearance => ("Appearance", "Choose the overall appearance of the app."),
      Self::Overlay => (
        "Overlay",
        "Desktop overlay behavior, global shortcut and position settings.",
      ),
      Self::Youtube => (
        "YouTube",
        "Sign in to your YouTube account to prevent playback errors.",
      ),
      Self::Discord => (
        "Discord RPC",
        "Show what you're listening to on Discord with album art, artist badge and progress bar.",
      ),
      Self::Storage => (
        "Cache & Storage",
        "Storage breakdown, local cache analytics and media files.",
      ),
      Self::About => (
        "About",
        "Modern desktop music streaming player with syllable-synced lyrics",
      ),
    }
  }
}

enum Screen {
  Main,
  Choosing,
  Move(Option<PathBuf>),
  Working(&'static str),
  Done(String, String),
  Error(String),
}

struct HoverIntent {
  id: &'static str,
  last: Option<(Point<Pixels>, Instant)>,
  _timer: Task<()>,
}

#[derive(Clone, Copy)]
struct Palette {
  dark: bool,
  canvas: Rgba,
  surface: Rgba,
  primary: Rgba,
  secondary: Rgba,
  muted: Rgba,
  fill: Rgba,
  hover: Rgba,
  border_alpha: Rgba,
  track_off: Rgba,
  track_off_hover: Rgba,
  knob_off: Rgba,
  accent_fill: Rgba,
  accent_ink: Rgba,
  danger_tint: Rgba,
  danger_text: Rgba,
  danger_fill: Rgba,
}

impl Palette {
  fn new(appearance: WindowAppearance, accent: appearance::Accent) -> Self {
    let dark = matches!(
      appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    let primary = rgb(if dark { 0xffffff } else { 0x18181b });
    let ink = rgb(if dark { 0xffffff } else { 0 });
    let alpha = |a| Rgba { a, ..ink };
    let (accent_fill, accent_ink) = accent.tones(dark);
    Self {
      dark,
      canvas: rgb(if dark { 0 } else { 0xe4e4e7 }),
      surface: rgb(if dark { 0x141414 } else { 0xffffff }),
      primary,
      secondary: alpha(if dark { 0.7 } else { 0.65 }),
      muted: alpha(0.45),
      fill: alpha(if dark { 0.07 } else { 0.05 }),
      hover: alpha(if dark { 0.1 } else { 0.08 }),
      border_alpha: alpha(if dark { 0.08 } else { 0.06 }),
      track_off: alpha(0.1),
      track_off_hover: alpha(0.14),
      knob_off: if dark {
        Rgba {
          a: 0.5,
          ..rgb(0xffffff)
        }
      } else {
        rgb(0xffffff)
      },
      accent_fill,
      accent_ink,
      danger_tint: Rgba {
        r: 1.,
        g: 59. / 255.,
        b: 48. / 255.,
        a: 0.12,
      },
      danger_text: rgb(if dark { 0xff453a } else { 0xff3b30 }),
      danger_fill: rgb(if dark { 0xff453a } else { 0xff3b30 }),
    }
  }
}

pub(super) struct Settings {
  nav: Entity<Navigation>,
  pub(super) theme: ThemePreference,
  pub(super) reveal: super::reveal::Reveal,
  disk: Option<super::reveal::Disk>,
  accent: appearance::Accent,
  colors: Palette,
  tab: Tab,
  tabs: Presence<Tab>,
  playback_state: playback::PlaybackState,
  youtube_ui: youtube::YoutubeUi,
  overlay_state: overlay::OverlayState,
  discord: discord::DiscordUi,
  shortcut_editor: shortcuts::Editor,
  menu: menu_select::MenuState,
  about_state: about::AboutState,
  appearance_preview: appearance::Preview,
  account_dialog: account::Dialog,
  screen_entered_at: Option<Instant>,
  opened_at: Instant,
  user_interacted: bool,
  input: Entity<InputState>,
  scroll: ScrollHandle,
  sidebar: Entity<sidebar::Sidebar>,
  sidebar_scroll: ScrollHandle,
  hovered_pill: Option<&'static str>,
  hover_intent: Option<HoverIntent>,
  hovered_folder: Option<&'static str>,
  hovered_toggle: Option<&'static str>,
  pressed_toggle: Option<&'static str>,
  hovered_option: Option<(&'static str, usize)>,
  hovered_nav: Option<&'static str>,
  hovered_theme: Option<ThemePreference>,
  hovered_close: bool,
  armed: Option<Category>,
  disarm: Option<Task<()>>,
  store: io::Result<Storage>,
  overview: Overview,
  scan: Option<Task<()>>,
  picker: Option<Task<()>>,
  screen: Screen,
}

impl Settings {
  fn theme_label(&self, id: &'static str) -> (gpui::Div, Palette) {
    let (node, theme) = self.reveal.label(id, self.disk);
    let colors = theme.map_or(self.colors, |a| Palette::new(a, self.accent));
    (node.text_color(colors.primary), colors)
  }

  pub(super) fn new(
    app_id: &'static str,
    nav: Entity<Navigation>,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Self {
    let input = cx.new(|cx| InputState::new(window, cx).placeholder("Search settings..."));
    cx.subscribe(&input, |view, _, event, cx| {
      if matches!(event, InputEvent::Change) {
        view.search_changed(cx);
      }
    })
    .detach();
    let owner = cx.weak_entity();
    let accent = appearance::Accent::Mono;
    Self {
      nav,
      input,
      theme: ThemePreference::System,
      reveal: Default::default(),
      disk: None,
      accent,
      colors: Palette::new(window.appearance(), accent),
      tab: Tab::Playback,
      tabs: Presence::new(TAB_MOTION),
      playback_state: Default::default(),
      youtube_ui: Default::default(),
      overlay_state: Default::default(),
      discord: Default::default(),
      shortcut_editor: shortcuts::Editor::new(app_id, window, cx),
      menu: Default::default(),
      about_state: Default::default(),
      appearance_preview: Default::default(),
      account_dialog: Default::default(),
      screen_entered_at: None,
      opened_at: Instant::now(),
      user_interacted: false,
      scroll: ScrollHandle::new(),
      sidebar: cx.new(|_| sidebar::Sidebar(owner)),
      sidebar_scroll: ScrollHandle::new(),
      hovered_pill: None,
      hover_intent: None,
      hovered_folder: None,
      hovered_toggle: None,
      pressed_toggle: None,
      hovered_option: None,
      hovered_nav: None,
      hovered_theme: None,
      hovered_close: false,
      armed: None,
      disarm: None,
      store: Storage::load(app_id),
      overview: Overview::default(),
      scan: None,
      picker: None,
      screen: Screen::Main,
    }
  }

  pub(super) fn show_cached(&self) -> bool {
    self.store.as_ref().map_or(true, |s| s.prefs().show_cached)
  }

  pub(super) fn open(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    self.reveal = Default::default();
    self.clear_interactions();
    self.opened_at = Instant::now();
    self.user_interacted = false;
    self.tabs = Presence::new(TAB_MOTION);
    self.screen_entered_at = None;
    self.scroll.set_offset(Default::default());
    self.sidebar_scroll.set_offset(Default::default());
    self.invalidate_sidebar(cx);
    self.colors = Palette::new(self.theme.resolve(window.appearance()), self.accent);
    self.sync_editor_style(window, cx, true);
    self.picker = None;
    if !matches!(self.screen, Screen::Working(_)) {
      self.screen = Screen::Main;
      // Storage::overview prepares media directories. A preview-only tab must
      // not create them simply because the settings dialog was opened.
      if self.tab == Tab::Storage {
        self.refresh(cx);
      }
    }
    cx.notify();
  }

  fn clear_interactions(&mut self) {
    self.shortcut_editor.cancel();
    self.menu = Default::default();
    self.appearance_preview.dismiss();
    self.account_dialog.dismiss();
    self.hovered_pill = None;
    self.hover_intent = None;
    self.hovered_folder = None;
    self.hovered_toggle = None;
    self.pressed_toggle = None;
    self.hovered_option = None;
    self.hovered_nav = None;
    self.hovered_theme = None;
    self.hovered_close = false;
    self.armed = None;
    self.disarm = None;
  }

  fn sync_editor_style(&mut self, window: &mut Window, cx: &mut Context<Self>, clear: bool) {
    let colors = self.colors;
    self.input.update(cx, |input, cx| {
      if clear {
        input.set_value("", window, cx);
      }
      input.set_editor_style(InputEditorStyle {
        foreground: colors.primary.into(),
        caret: colors.primary.into(),
        muted_foreground: colors.muted.into(),
        ..Default::default()
      });
    });
  }

  fn set_screen(&mut self, screen: Screen) {
    self.screen = screen;
    self.screen_entered_at = Some(Instant::now());
  }

  fn animate_descriptions(&self) -> bool {
    self.user_interacted || self.opened_at.elapsed() > Duration::from_millis(1200)
  }

  fn pill_settle(&mut self, id: &'static str, cx: &mut Context<Self>) {
    self.hover_intent = None;
    if self.hovered_pill != Some(id) {
      self.hovered_pill = Some(id);
      cx.notify();
    }
  }

  fn schedule_pill_intent(
    &mut self,
    id: &'static str,
    last: Option<(Point<Pixels>, Instant)>,
    cx: &mut Context<Self>,
  ) {
    let timer = cx.spawn(async move |view, cx| {
      cx.background_executor().timer(STOPPED_AFTER).await;
      let _ = view.update(cx, |view, cx| {
        if view.hover_intent.as_ref().is_some_and(|i| i.id == id) {
          view.pill_settle(id, cx);
        }
      });
    });
    self.hover_intent = Some(HoverIntent {
      id,
      last,
      _timer: timer,
    });
  }

  fn pill_enter(&mut self, id: &'static str, cx: &mut Context<Self>) {
    if self.hovered_pill == Some(id) {
      return;
    }
    self.schedule_pill_intent(id, None, cx);
  }

  fn pill_move(&mut self, id: &'static str, position: Point<Pixels>, cx: &mut Context<Self>) {
    if self.hovered_pill == Some(id) {
      return;
    }
    let now = Instant::now();
    if let Some(intent) = &self.hover_intent
      && intent.id == id
      && let Some((prev_pos, prev_t)) = intent.last
    {
      let dt_ms = (now.saturating_duration_since(prev_t).as_secs_f32() * 1000.).max(1.);
      let dx = f32::from(position.x - prev_pos.x);
      let dy = f32::from(position.y - prev_pos.y);
      if dx.hypot(dy) / dt_ms < SETTLED_SPEED_PX_PER_MS {
        self.pill_settle(id, cx);
        return;
      }
    }
    self.schedule_pill_intent(id, Some((position, now)), cx);
  }

  fn pill_leave(&mut self, id: &'static str, disarm: Option<Category>, cx: &mut Context<Self>) {
    if self.hover_intent.as_ref().is_some_and(|i| i.id == id) {
      self.hover_intent = None;
    }
    let mut changed = false;
    if self.hovered_pill == Some(id) {
      self.hovered_pill = None;
      changed = true;
    }
    if disarm.is_some() && self.armed == disarm {
      self.armed = None;
      self.disarm = None;
      changed = true;
    }
    if changed {
      cx.notify();
    }
  }

  fn refresh(&mut self, cx: &mut Context<Self>) {
    let Ok(store) = &self.store else { return };
    let store = store.clone();
    self.scan = Some(cx.spawn(async move |view, cx| {
      let result = cx
        .background_executor()
        .spawn(async move { store.overview() })
        .await;
      let _ = view.update(cx, |view, cx| {
        view.scan = None;
        match result {
          Ok(overview) => view.overview = overview,
          Err(e) => view.error(e),
        }
        cx.notify();
      });
    }));
  }

  fn error(&mut self, err: impl std::fmt::Display) {
    self.set_screen(Screen::Error(err.to_string()));
  }

  fn change(&mut self, edit: impl FnOnce(&mut Preferences), cx: &mut Context<Self>) {
    let Ok(store) = &mut self.store else { return };
    self.user_interacted = true;
    let mut prefs = store.prefs().clone();
    edit(&mut prefs);
    let trim = prefs.cache_limit != store.prefs().cache_limit
      && prefs.cache_limit > 0
      && (self.scan.is_some() || self.overview.cache.bytes > prefs.cache_limit);
    match store.save(prefs) {
      Ok(()) => {
        cx.emit(Changed);
        if trim {
          self.run(
            "Updating cache…",
            |store| {
              store.trim_cache()?;
              Ok(Screen::Main)
            },
            cx,
          );
        }
      }
      Err(e) => self.error(e),
    }
    cx.notify();
  }

  fn run(
    &mut self,
    title: &'static str,
    work: impl FnOnce(&mut Storage) -> io::Result<Screen> + Send + 'static,
    cx: &mut Context<Self>,
  ) {
    let Ok(store) = &self.store else { return };
    let mut store = store.clone();
    self.scan = None;
    self.set_screen(Screen::Working(title));
    self.armed = None;
    self.disarm = None;
    cx.notify();
    cx.spawn(async move |view, cx| {
      let (store, result) = cx
        .background_executor()
        .spawn(async move {
          let result = work(&mut store);
          (store, result)
        })
        .await;
      let _ = view.update(cx, |view, cx| {
        view.store = Ok(store);
        match result {
          Ok(screen) => view.set_screen(screen),
          Err(e) => view.error(e),
        }
        view.refresh(cx);
        cx.notify();
      });
    })
    .detach();
  }

  fn confirm_clear(&mut self, category: Category, cx: &mut Context<Self>) {
    self.pill_settle(category.folder(), cx);
    if self.armed != Some(category) {
      self.armed = Some(category);
      self.disarm = Some(cx.spawn(async move |view, cx| {
        cx.background_executor().timer(DISARM_AFTER).await;
        let _ = view.update(cx, |view, cx| {
          if view.armed == Some(category) {
            view.armed = None;
            cx.notify();
          }
        });
      }));
      cx.notify();
      return;
    }
    self.armed = None;
    self.disarm = None;
    let cache = category == Category::Cache;
    self.run(
      if cache {
        "Clearing cache…"
      } else {
        "Removing downloads…"
      },
      move |store| {
        let freed = store.clear(category)?;
        let note = match category {
          Category::Cache => "Your downloads are still on this device.",
          Category::Imported => "Your original files are untouched.",
          _ => "Your library is unchanged.",
        };
        Ok(Screen::Done(
          format!("{} freed", format_bytes(freed)),
          note.into(),
        ))
      },
      cx,
    );
  }

  fn pick(&mut self, cx: &mut Context<Self>) {
    self.pill_settle("location", cx);
    let paths = cx.prompt_for_paths(PathPromptOptions {
      files: false,
      directories: true,
      multiple: false,
      prompt: Some("Choose storage folder".into()),
    });
    self.set_screen(Screen::Choosing);
    cx.notify();
    self.picker = Some(cx.spawn(async move |view, cx| {
      let result = paths.await;
      let _ = view.update(cx, |view, cx| {
        view.set_screen(Screen::Main);
        match result {
          Ok(Ok(Some(mut paths))) => {
            if let Some(path) = paths.pop() {
              view.set_screen(Screen::Move(Some(path)));
            }
          }
          Ok(Err(err)) => view.error(err),
          Err(err) => view.error(err),
          _ => {}
        }
        cx.notify();
      });
    }));
  }

  fn sample_enter(
    started: &mut Option<Instant>,
    duration: Duration,
    window: &mut Window,
    cx: &gpui::App,
  ) -> f32 {
    let Some(at) = *started else {
      return 1.;
    };
    if cx.reduce_motion() {
      *started = None;
      return 1.;
    }
    let elapsed = at.elapsed();
    if elapsed >= duration {
      *started = None;
      return 1.;
    }
    window.request_animation_frame();
    SMOOTH_EASE.sample(elapsed.as_secs_f32() / duration.as_secs_f32())
  }
}

impl Render for Settings {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    self.colors = Palette::new(self.theme.resolve(window.appearance()), self.accent);
    self.disk = self
      .reveal
      .sample(self.theme.resolve(window.appearance()), window, cx);
    if self.disk.is_none() {
      self.reveal = Default::default();
    }
    let c = self.colors;
    let query = self.input.read(cx).value().trim().to_lowercase();
    if self
      .tabs
      .update(Some(self.tab), Instant::now(), cx.reduce_motion())
    {
      window.request_animation_frame();
    }
    let tab_frame = self.tabs.layers().last().unwrap().frame();
    let close_bg = color_transition(
      ("close-settings", "bg"),
      if self.hovered_close {
        c.fill
      } else {
        Rgba { a: 0., ..c.fill }
      },
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    let close_fg = color_transition(
      ("close-settings", "fg"),
      if self.hovered_close {
        c.primary
      } else {
        c.muted
      },
      Duration::from_millis(150),
      Easing::EaseOut,
      window,
      cx,
    );
    let nav = self.nav.clone();
    let header = div()
      .flex()
      .justify_between()
      .px(px(20.))
      .pt(px(20.))
      .h(px(81.))
      .gap(px(12.))
      .flex_shrink_0()
      .child(
        div()
          .relative()
          .flex_1()
          .min_w_0()
          .children(self.tabs.layers().iter().map(|layer| {
            let frame = layer.frame();
            let (title, desc) = layer.key.header();
            let (heading, c) = self.theme_label("settings-title");
            heading
              .absolute()
              .left_0()
              .right_0()
              .top(px(frame.y))
              .opacity(frame.opacity)
              .flex()
              .flex_col()
              .gap(px(4.))
              .child(
                div()
                  .text_size(px(18.))
                  .line_height(px(22.))
                  .font_weight(FontWeight::SEMIBOLD)
                  .child(frame.label(title)),
              )
              .child(div().text_color(c.muted).line_height(px(19.)).child(desc))
          })),
      )
      .child(
        div()
          .id("close-settings")
          .role(Role::Button)
          .aria_label("Close settings")
          .tab_index(0)
          .cursor_pointer()
          .size(px(30.))
          .rounded(px(8.))
          .mt(px(-2.))
          .mr(px(-6.))
          .flex()
          .items_center()
          .justify_center()
          .bg(close_bg)
          .text_color(close_fg)
          .on_hover(cx.listener(|view, on: &bool, _, cx| {
            view.hovered_close = *on;
            cx.notify();
          }))
          .on_click(move |_, _, cx| Navigation::send(&nav, NavigationAction::Dismiss, cx))
          .child(svg().path("settings/close.svg").size(px(17.))),
      );

    let screen_p = Self::sample_enter(&mut self.screen_entered_at, SCREEN_TRANSITION, window, cx);
    // Only the active page owns focus, the scroll handle, and deferred popups.
    // The title can crossfade, but outgoing controls must never catch clicks.
    let main_content = if !matches!(self.screen, Screen::Main) {
      self.status(window, cx)
    } else {
      match self.tab {
        Tab::Account => self.account(&query, window, cx),
        Tab::Playback => self.playback(&query, window, cx),
        Tab::Shortcuts => self.shortcuts(&query, window, cx),
        Tab::Appearance => self.appearance(&query, window, cx),
        Tab::Overlay => self.overlay(&query, window, cx),
        Tab::Youtube => self.youtube(&query, window, cx),
        Tab::Discord => self.discord(&query, window, cx),
        Tab::Storage => self.storage(&query, window, cx),
        Tab::About => self.about(&query, window, cx),
      }
    };
    let main = div()
      .relative()
      .flex_1()
      .min_h_0()
      .flex()
      .flex_col()
      .top(px(tab_frame.y))
      .opacity((tab_frame.opacity * screen_p).clamp(0., 1.))
      .child(main_content);

    div()
      .size_full()
      .flex()
      .bg(c.canvas)
      .when_some(self.disk, |frame, d| {
        d.paint(frame, 20., |a| Palette::new(a, self.accent).canvas)
      })
      .rounded(px(20.))
      .font_family(SETTINGS_FONT)
      .text_color(c.primary)
      .text_size(px(13.))
      .line_height(px(20.))
      // While the theme moves, every sidebar label needs the live disk.
      // Keep scroll-time paint reuse for the settled palette only.
      .child(if self.disk.is_some() {
        self.sidebar.clone().into_element()
      } else {
        self.sidebar.clone().cached(
          gpui::StyleRefinement::default()
            .w(px(240.))
            .h_full()
            .flex_shrink_0(),
        )
      })
      .child(
        div()
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .my(px(8.))
          .mr(px(8.))
          .rounded(px(14.))
          .rounded_l(px(8.))
          .overflow_hidden()
          .bg(c.surface)
          .when_some(self.disk, |panel, d| {
            d.paint(panel, 14., |a| Palette::new(a, self.accent).surface)
          })
          .child(header)
          .child(main),
      )
      .children(self.account_overlay(window, cx))
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn settings_transition_reverses_without_reset_and_stops() {
    let mut tabs = Presence::new(TAB_MOTION);
    let at = Instant::now();
    assert!(!tabs.update(Some(Tab::Playback), at, false));
    assert!(tabs.update(Some(Tab::Overlay), at, false));
    let reverse = at + Duration::from_millis(32);
    tabs.update(Some(Tab::Overlay), reverse, false);
    let sampled = tabs.layers()[0].frame();
    assert!(sampled.opacity > 0. && sampled.opacity < 1.);
    assert!(tabs.update(Some(Tab::Playback), reverse, false));
    assert_eq!(tabs.layers().last().unwrap().frame(), sampled);
    assert!(!tabs.update(
      Some(Tab::Playback),
      reverse + TAB_MOTION.enter_duration,
      false
    ));
    assert_eq!(tabs.layers().len(), 1);
    assert_eq!(tabs.layers()[0].frame(), Frame::VISIBLE);
    assert!(!tabs.update(Some(Tab::Shortcuts), reverse + Duration::from_secs(1), true));
    assert_eq!(tabs.layers().len(), 1);
    assert_eq!(tabs.layers()[0].key, Tab::Shortcuts);
    assert_eq!(tabs.layers()[0].frame(), Frame::VISIBLE);
  }
}
