mod about;
mod account;
mod appearance;
mod controls;
mod dialog;
mod discord;
mod menu_select;
mod overlay;
mod playback;
mod scroll;
mod shortcuts;
mod sidebar;
mod storage;
mod switch;
mod youtube;

// Use the same family for painted labels and measured controls. On Linux,
// SF Pro otherwise resolves to a platform fallback with narrower metrics.
const SETTINGS_FONT: &str = if cfg!(target_os = "linux") {
  "Inter"
} else {
  "SF Pro Text"
};

const SETTINGS_LINE_HEIGHT: f32 = 20.;

pub(in crate::widgets) use appearance::Accent;
pub(crate) use dialog::dialog;
use std::{
  io,
  path::PathBuf,
  time::{Duration, Instant},
};

use gpui::{
  Context, Div, Entity, EventEmitter, FontWeight, PathPromptOptions, Pixels, Point, Render, Rgba,
  Role, Task, Window, WindowAppearance, div, prelude::*, px, rgb,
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
    motion::{ControlMotion, Frame, SMOOTH_EASE, color_transition},
    ui::ThemePreference,
  },
};

pub(super) struct Changed;
impl EventEmitter<Changed> for Settings {}

const DISARM_AFTER: Duration = Duration::from_secs(3);
const SETTLED_SPEED_PX_PER_MS: f32 = 0.25;
const STOPPED_AFTER: Duration = Duration::from_millis(50);
const BODY_FADE: Duration = Duration::from_millis(120);

#[derive(Clone)]
struct BodySnapshot {
  tab: Tab,
  query: String,
  scroll: gpui::ScrollHandle,
}

#[derive(Default)]
struct BodyFade {
  current: Option<BodySnapshot>,
  outgoing: Option<(BodySnapshot, Instant, f32)>,
}

fn body_old_alpha(now: Instant, started: Instant, seed: f32) -> f32 {
  let fraction = now.saturating_duration_since(started).as_secs_f32() / BODY_FADE.as_secs_f32();
  seed * (1. - fraction).max(0.).powi(2)
}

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
  accent: crate::shared::ui::AccentTones,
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
      accent: accent.full_tones(dark),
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
  pub(super) profile_entry_focus: gpui::FocusHandle,
  pub(super) reveal: super::reveal::Reveal,
  disk: Option<super::reveal::Disk>,
  accent: appearance::Accent,
  colors: Palette,
  tab: Tab,
  body_fade: BodyFade,
  passive_body: bool,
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
  scroll: scroll::Viewport,
  sidebar: Entity<sidebar::Sidebar>,
  sidebar_scroll: scroll::Viewport,
  hovered_pill: Option<&'static str>,
  hover_intent: Option<HoverIntent>,
  hovered_folder: Option<&'static str>,
  hovered_toggle: Option<&'static str>,
  pressed_toggle: Option<switch::Press>,
  hovered_option: Option<(&'static str, usize)>,
  hovered_nav: Option<&'static str>,
  hovered_theme: Option<ThemePreference>,
  hovered_close: bool,
  pub(super) opening_blur: f32,
  armed: Option<Category>,
  disarm: Option<Task<()>>,
  store: io::Result<Storage>,
  overview: Overview,
  scan: Option<Task<()>>,
  picker: Option<Task<()>>,
  screen: Screen,
}

impl Settings {
  fn heading(&self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    use crate::shared::motion::{HEADING_SWAP, TextSwap};

    let (title, description) = self.tab.header();
    // One keyed track for the pair, independent of body layers and scroll.
    // Even on reversal the outgoing subtitle belongs to its original tab.
    let layers = TextSwap::sample(
      "settings-heading-roll",
      self.tab,
      title,
      HEADING_SWAP,
      true,
      window,
      cx,
    );
    let (heading, c) = self.theme_label("settings-title");
    let headroom = -HEADING_SWAP.enter_y;
    heading
      .id("settings-heading")
      .role(Role::Heading)
      .aria_label(title)
      .aria_description(description)
      .relative()
      .flex_1()
      .min_w_0()
      // Keep the 26px line spacing throughout the roll. A shared mask
      // with headroom lets glyphs fade in whole instead of cutting them
      // at a line boundary as they enter.
      .child(
        div()
          .absolute()
          .left_0()
          .right_0()
          .top(px(-headroom))
          .bottom_0()
          .overflow_hidden()
          .children(layers.iter().flat_map(|layer| {
            let frame = self.defocus(layer.frame);
            let top = headroom + frame.y;
            [
              frame
                .label(layer.text.clone())
                .absolute()
                .left_0()
                .right_0()
                .top(px(top))
                .text_size(px(18.))
                .line_height(px(22.))
                .font_weight(FontWeight::SEMIBOLD)
                .opacity(frame.opacity),
              frame
                .label(layer.key.header().1)
                .absolute()
                .left_0()
                .right_0()
                .top(px(top + 26.))
                .text_color(c.muted)
                .line_height(px(19.))
                .opacity(frame.opacity),
            ]
          })),
      )
  }

  fn wave_icon(
    &self,
    asset: impl Into<gpui::SharedString>,
    color: Rgba,
    ink: impl Fn(Palette) -> Rgba + 'static,
  ) -> gpui::Div {
    let accent = self.accent;
    super::reveal::wave_svg(self.disk, asset, color, move |appearance| {
      ink(Palette::new(appearance, accent))
    })
  }

  fn defocus(&self, frame: Frame) -> Frame {
    Frame {
      blur: frame.blur.max(self.opening_blur),
      ..frame
    }
  }

  fn opening_label(&self, text: impl Into<gpui::SharedString>) -> gpui::AnyElement {
    let text = text.into();
    if self.opening_blur > 0.01 {
      self
        .defocus(Frame::VISIBLE)
        .label(text)
        .whitespace_nowrap()
        .into_any_element()
    } else {
      text.into_any_element()
    }
  }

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
    let fonts = cx.text_system().clone();
    cx.background_executor()
      .spawn(async move {
        let regular = gpui::font(SETTINGS_FONT);
        fonts.prewarm_fonts(&[
          gpui::Font {
            weight: FontWeight::MEDIUM,
            ..regular.clone()
          },
          gpui::Font {
            weight: FontWeight::SEMIBOLD,
            ..regular.clone()
          },
          regular,
        ]);
      })
      .detach();
    let input = cx.new(|cx| InputState::new(window, cx).placeholder("Search settings..."));
    cx.subscribe(&input, |view, _, event, cx| {
      if matches!(event, InputEvent::Change) {
        view.search_changed(cx);
      }
    })
    .detach();
    cx.observe_window_activation(window, |view, window, cx| {
      if !window.is_window_active() {
        view.cancel_switch(cx);
      }
    })
    .detach();
    let owner = cx.weak_entity();
    let accent = appearance::Accent::Mono;
    Self {
      nav,
      input,
      theme: ThemePreference::System,
      profile_entry_focus: cx.focus_handle(),
      reveal: Default::default(),
      disk: None,
      accent,
      colors: Palette::new(window.appearance(), accent),
      tab: Tab::Playback,
      body_fade: BodyFade::default(),
      passive_body: false,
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
      scroll: Default::default(),
      sidebar: cx.new(|_| sidebar::Sidebar(owner)),
      sidebar_scroll: Default::default(),
      hovered_pill: None,
      hover_intent: None,
      hovered_folder: None,
      hovered_toggle: None,
      pressed_toggle: None,
      hovered_option: None,
      hovered_nav: None,
      hovered_theme: None,
      hovered_close: false,
      opening_blur: 0.,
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

  pub(super) fn accent(&self) -> Accent {
    self.accent
  }

  pub(super) fn accent_tones(
    &self,
    appearance: WindowAppearance,
  ) -> crate::shared::ui::AccentTones {
    let dark = matches!(
      appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    self.accent.full_tones(dark)
  }

  pub(super) fn open(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    self.reveal = Default::default();
    self.clear_interactions();
    self.opened_at = Instant::now();
    self.user_interacted = false;
    self.body_fade = BodyFade::default();
    self.screen_entered_at = None;
    self.scroll.reset();
    self.sidebar_scroll.reset();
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
    self.scroll.cancel();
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

impl Settings {
  fn bind_body_scroll(
    &self,
    list: gpui::Stateful<Div>,
    owner: gpui::EntityId,
  ) -> gpui::Stateful<Div> {
    if self.passive_body {
      let snapshot = &self.body_fade.outgoing.as_ref().unwrap().0;
      list.overflow_hidden().track_scroll(&snapshot.scroll)
    } else {
      self.scroll.bind(list, owner, px(SETTINGS_LINE_HEIGHT))
    }
  }

  fn render_tab(
    &mut self,
    tab: Tab,
    query: &str,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    match tab {
      Tab::Account => self.account(query, window, cx),
      Tab::Playback => self.playback(query, window, cx),
      Tab::Shortcuts => self.shortcuts(query, window, cx),
      Tab::Appearance => self.appearance(query, window, cx),
      Tab::Overlay => self.overlay(query, window, cx),
      Tab::Youtube => self.youtube(query, window, cx),
      Tab::Discord => self.discord(query, window, cx),
      Tab::Storage => self.storage(query, window, cx),
      Tab::About => self.about(query, window, cx),
    }
  }

  fn render_body(
    &mut self,
    query: &str,
    screen_p: f32,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let now = cx.background_executor().now();
    if cx.reduce_motion() || !matches!(self.screen, Screen::Main) {
      self.body_fade.outgoing = None;
    } else if let Some(current) = &self.body_fade.current
      && current.tab != self.tab
    {
      let old = self
        .body_fade
        .outgoing
        .as_ref()
        .map(|(snapshot, started, seed)| (snapshot, body_old_alpha(now, *started, *seed)));
      self.body_fade.outgoing = match old {
        // Direct reversal preserves the original mixture on its first frame.
        Some((snapshot, alpha)) if snapshot.tab == self.tab => {
          (1. - alpha > 0.).then(|| (current.clone(), now, 1. - alpha))
        }
        // Do not turn a barely visible intermediary into a full-strength page.
        Some((snapshot, alpha)) if alpha >= 0.5 => Some((snapshot.clone(), now, 0.96)),
        _ => Some((current.clone(), now, 0.96)),
      };
    }

    let outgoing = self
      .body_fade
      .outgoing
      .as_ref()
      .and_then(|(old, started, seed)| {
        let alpha = body_old_alpha(now, *started, *seed);
        (alpha > 0.).then(|| (old.tab, old.query.clone(), alpha))
      });
    if outgoing.is_none() {
      self.body_fade.outgoing = None;
    }
    let old_alpha = outgoing.as_ref().map_or(0., |(_, _, alpha)| *alpha);
    let incoming = if matches!(self.screen, Screen::Main) {
      self.render_tab(self.tab, query, window, cx)
    } else {
      self.status(window, cx)
    };

    let old = outgoing.map(|(tab, query, alpha)| {
      self.passive_body = true;
      let body = self.render_tab(tab, &query, window, cx);
      self.passive_body = false;
      window.request_animation_frame();
      div()
        .id("passive-tab-body")
        .absolute()
        .inset_0()
        .overflow_hidden()
        .flex()
        .flex_col()
        .opacity(alpha)
        .child(body)
    });

    let current = self.body_fade.current.get_or_insert_with(|| BodySnapshot {
      tab: self.tab,
      query: String::new(),
      scroll: gpui::ScrollHandle::new(),
    });
    if current.tab != self.tab {
      current.tab = self.tab;
      current.scroll = gpui::ScrollHandle::new();
    }
    if current.query != query {
      query.clone_into(&mut current.query);
    }
    let scroll = current.scroll.clone();
    let active_scroll = self.scroll.handle.clone();
    let mut body = div()
      .relative()
      .flex_1()
      .min_h_0()
      .flex()
      .flex_col()
      .opacity(screen_p)
      .on_children_prepainted(move |_, _, _| scroll.set_offset(active_scroll.offset()));
    if let Some(old) = old {
      body = body.child(old);
    }
    body.child(
      div()
        .relative()
        .flex_1()
        .min_h_0()
        .flex()
        .flex_col()
        .opacity(1. - old_alpha)
        .child(incoming),
    )
  }
}

impl Render for Settings {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    self.colors = Palette::new(self.theme.resolve(window.appearance()), self.accent);
    self.scroll.sample(window, cx);
    self.disk = self
      .reveal
      .sample(self.theme.resolve(window.appearance()), window, cx);
    if self.disk.is_none() {
      self.reveal = Default::default();
    }
    let c = self.colors;
    let query = self.input.read(cx).value().trim().to_lowercase();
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
    let hovered_close = self.hovered_close;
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
      .child(self.heading(window, cx))
      .child(
        div()
          .id("close-settings")
          .press_motion(window, cx)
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
          .child(
            self
              .wave_icon("settings/close.svg", close_fg, move |p| {
                if hovered_close { p.primary } else { p.muted }
              })
              .size(px(17.)),
          ),
      );

    let screen_p = Self::sample_enter(&mut self.screen_entered_at, SCREEN_TRANSITION, window, cx);
    let main = self.render_body(&query, screen_p, window, cx);

    div()
      .size_full()
      .flex()
      .bg(c.canvas)
      .rounded(px(20.))
      .when_some(self.disk, |frame, d| {
        d.paint(frame, |a| Palette::new(a, self.accent).canvas)
      })
      .font_family(SETTINGS_FONT)
      .text_color(c.primary)
      .text_size(px(13.))
      .line_height(px(SETTINGS_LINE_HEIGHT))
      // While the theme moves, every sidebar label needs the live disk.
      // Keep scroll-time paint reuse for the settled palette only.
      .child(if self.disk.is_some() || self.opening_blur > 0.01 {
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
            d.paint(panel, |a| Palette::new(a, self.accent).surface)
          })
          .child(header)
          .child(main),
      )
      .children(self.account_overlay(window, cx))
  }
}
