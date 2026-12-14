use std::{cell::Cell, process::ExitCode, rc::Rc};

use gpui::{App, AppContext, IntoElement};

use crate::{
  features::{
    desktop_window::WindowSession,
    navigation::{Destination, Navigation},
  },
  pages,
  shared::{
    config::{Config, DEEP_LINK_SCHEME},
    motion::Layer,
    ui::{Assets, PageContext, register_fonts},
  },
  widgets::AppFrame,
};

pub fn run() -> ExitCode {
  let config = Config::from_env();
  match std::env::args_os()
    .nth(1)
    .as_deref()
    .and_then(|arg| arg.to_str())
  {
    Some("--version") => {
      println!("liner {}", env!("CARGO_PKG_VERSION"));
      return ExitCode::SUCCESS;
    }
    Some("--print-config") => {
      println!("LINER_CHANNEL={}", config.channel);
      println!("VITE_API_URL={}", config.api_url);
      println!("VITE_COVERS_PROXY_URL={}", config.covers_url);
      println!("VITE_SHARE_BASE_URL={}", config.share_url);
      println!("APP_ID={}", config.app_id());
      println!("DEEP_LINK_SCHEME={DEEP_LINK_SCHEME}");
      return ExitCode::SUCCESS;
    }
    _ => {}
  }

  let title = config.product_name();
  let app_id = config.app_id();
  let status = Rc::new(Cell::new(ExitCode::FAILURE));
  let outcome = Rc::clone(&status);
  let application = gpui_platform::application().with_assets(Assets);
  if cfg!(target_os = "macos") {
    let reopen_status = Rc::clone(&status);
    application.on_reopen(move |cx| {
      if cx.windows().is_empty() {
        open_window(title, app_id, Rc::clone(&reopen_status), cx);
      }
    });
  }
  application.run(move |cx| {
    gpui_base::init(cx);
    register_fonts(cx);
    open_window(title, app_id, outcome, cx);
  });
  status.get()
}

fn open_window(
  title: &'static str,
  app_id: &'static str,
  outcome: Rc<Cell<ExitCode>>,
  cx: &mut App,
) {
  let session = WindowSession::load(app_id);
  let options = session.options(title, app_id, cx);
  let window = cx.open_window(options, move |window, cx| {
    let initial = if std::env::var_os("LINER_FRAME_TRACE").is_some() {
      Destination::Library
    } else {
      Destination::Home
    };
    let navigation = cx.new(|_| Navigation::new(initial));
    let home = cx.new(pages::HomeState::new);
    let library = cx.new(|cx| pages::LibraryState::new(cx));
    let page_navigation = navigation.clone();
    let page = move |layer: &Layer<Destination>, context: PageContext| match layer.key {
      Destination::Home => pages::HomePage {
        state: home.clone(),
        exiting: layer.exiting,
        motion: layer.frame(),
        context,
      }
      .into_any_element(),
      Destination::Library => pages::LibraryPage {
        navigation: page_navigation.clone(),
        state: library.clone(),
        exiting: layer.exiting,
        motion: layer.frame(),
        show_cached: context.show_cached,
      }
      .into_any_element(),
      Destination::Collection(kind) => {
        pages::collection(kind, layer.frame(), context).into_any_element()
      }
    };
    let frame = cx.new(|cx| AppFrame::new(navigation, page, session, app_id, window, cx));
    cx.new(|cx| gpui_base::Root::new(frame, window, cx))
  });
  cx.spawn(async move |cx| match window.await {
    Ok(_) => {
      outcome.set(ExitCode::SUCCESS);
      cx.update(|cx| cx.activate(true));
    }
    Err(error) => {
      eprintln!("Could not open the Liner window: {error:#}");
      cx.update(|cx| cx.quit());
    }
  })
  .detach();
}
