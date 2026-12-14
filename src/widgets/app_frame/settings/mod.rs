mod controls;
mod dialog;
mod sidebar;
mod storage;

pub(crate) use dialog::dialog;
use std::{io, path::PathBuf, time::Duration};

use gpui::{
  Context, Entity, EventEmitter, FontWeight, PathPromptOptions, Render, Rgba, Role, ScrollHandle,
  Task, Window, WindowAppearance, div, prelude::*, px, rgb, svg,
};
use gpui_base::input::{InputEditorStyle, InputEvent, InputState};

use crate::{
  features::{
    navigation::{Navigation, NavigationAction},
    storage::{Category, Overview, Preferences, Storage, format_bytes},
  },
  shared::ui::ThemePreference,
};

pub(super) struct Changed;
impl EventEmitter<Changed> for Settings {}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tab {
  Storage,
  Appearance,
}

enum Screen {
  Main,
  Choosing,
  Move(Option<PathBuf>),
  Working(&'static str),
  Done(String, String),
  Error(String),
}

#[derive(Clone, Copy)]
struct Palette {
  canvas: Rgba,
  surface: Rgba,
  primary: Rgba,
  secondary: Rgba,
  muted: Rgba,
  fill: Rgba,
  hover: Rgba,
}

impl Palette {
  fn new(appearance: WindowAppearance) -> Self {
    let dark = matches!(
      appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    let primary = rgb(if dark { 0xffffff } else { 0x151515 });
    let alpha = |a| Rgba { a, ..primary };
    Self {
      canvas: rgb(if dark { 0 } else { 0xededf0 }),
      surface: rgb(if dark { 0x141414 } else { 0xffffff }),
      primary,
      secondary: alpha(0.7),
      muted: alpha(0.45),
      fill: alpha(0.07),
      hover: alpha(0.1),
    }
  }
}

pub(super) struct Settings {
  nav: Entity<Navigation>,
  pub(super) theme: ThemePreference,
  colors: Palette,
  tab: Tab,
  input: Entity<InputState>,
  scroll: ScrollHandle,
  sidebar_scroll: ScrollHandle,
  hovered: Option<&'static str>,
  armed: Option<Category>,
  disarm: Option<Task<()>>,
  store: io::Result<Storage>,
  overview: Overview,
  scan: Option<Task<()>>,
  picker: Option<Task<()>>,
  screen: Screen,
}

impl Settings {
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
    Self {
      nav,
      input,
      theme: ThemePreference::System,
      colors: Palette::new(window.appearance()),
      tab: Tab::Storage,
      scroll: ScrollHandle::new(),
      sidebar_scroll: ScrollHandle::new(),
      hovered: None,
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
    self.hovered = None;
    self.armed = None;
    self.scroll.set_offset(Default::default());
    self.sidebar_scroll.set_offset(Default::default());
    self.colors = Palette::new(self.theme.resolve(window.appearance()));
    let colors = self.colors;
    self.input.update(cx, |input, cx| {
      input.set_value("", window, cx);
      input.set_editor_style(InputEditorStyle {
        foreground: colors.primary.into(),
        caret: colors.primary.into(),
        muted_foreground: colors.muted.into(),
        ..Default::default()
      });
    });
    self.picker = None;
    if !matches!(self.screen, Screen::Working(_)) {
      self.screen = Screen::Main;
      self.refresh(cx);
    }
    cx.notify();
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
    self.screen = Screen::Error(err.to_string());
  }

  fn change(&mut self, edit: impl FnOnce(&mut Preferences), cx: &mut Context<Self>) {
    let Ok(store) = &mut self.store else { return };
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
    self.screen = Screen::Working(title);
    self.armed = None;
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
          Ok(screen) => view.screen = screen,
          Err(e) => view.error(e),
        }
        view.refresh(cx);
        cx.notify();
      });
    })
    .detach();
  }

  fn confirm_clear(&mut self, category: Category, cx: &mut Context<Self>) {
    if self.armed != Some(category) {
      self.armed = Some(category);
      self.disarm = Some(cx.spawn(async move |view, cx| {
        cx.background_executor().timer(Duration::from_secs(4)).await;
        let _ = view.update(cx, |view, cx| {
          view.armed = None;
          cx.notify();
        });
      }));
      cx.notify();
      return;
    }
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
    let paths = cx.prompt_for_paths(PathPromptOptions {
      files: false,
      directories: true,
      multiple: false,
      prompt: Some("Choose storage folder".into()),
    });
    self.screen = Screen::Choosing;
    cx.notify();
    self.picker = Some(cx.spawn(async move |view, cx| {
      let result = paths.await;
      let _ = view.update(cx, |view, cx| {
        view.screen = Screen::Main;
        match result {
          Ok(Ok(Some(mut paths))) => {
            if let Some(path) = paths.pop() {
              view.screen = Screen::Move(Some(path))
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
}

impl Render for Settings {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    self.colors = Palette::new(self.theme.resolve(window.appearance()));
    let c = self.colors;
    let query = self.input.read(cx).value().trim().to_lowercase();
    let (title, desc) = match self.tab {
      Tab::Storage => (
        "Cache & Storage",
        "Storage breakdown, local cache analytics and media files.",
      ),
      Tab::Appearance => ("Appearance", "Choose how Liner looks on this device."),
    };
    let nav = self.nav.clone();
    let header = div()
      .flex()
      .justify_between()
      .px(px(20.))
      .pt(px(18.))
      .h(px(80.))
      .flex_shrink_0()
      .child(
        div()
          .flex()
          .flex_col()
          .gap(px(4.))
          .child(
            div()
              .text_size(px(18.))
              .line_height(px(22.))
              .font_weight(FontWeight::SEMIBOLD)
              .child(title),
          )
          .child(div().text_color(c.muted).line_height(px(19.)).child(desc)),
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
          .mr(px(-6.))
          .flex()
          .items_center()
          .justify_center()
          .text_color(c.muted)
          .hover(move |s| s.bg(c.fill).text_color(c.primary))
          .on_click(move |_, _, cx| Navigation::send(&nav, NavigationAction::Dismiss, cx))
          .child(svg().path("settings/close.svg").size(px(17.))),
      );
    let main = match &self.screen {
      Screen::Main if self.tab == Tab::Appearance => self.appearance(cx),
      Screen::Main => self.storage(&query, window, cx),
      _ => self.status(cx),
    };
    div()
      .size_full()
      .flex()
      .bg(c.canvas)
      .rounded(px(20.))
      .font_family("SF Pro Text")
      .text_color(c.primary)
      .text_size(px(13.))
      .line_height(px(20.))
      .child(self.sidebar(&query, cx))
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
          .child(header)
          .child(main),
      )
  }
}
