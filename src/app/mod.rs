use std::{cell::Cell, process::ExitCode, rc::Rc};

use gpui::{App, AppContext};

use crate::{
  features::desktop_window::WindowSession,
  pages::StarterPage,
  shared::{
    config::{Config, DEEP_LINK_SCHEME},
    ui::Assets,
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
  application.run(move |cx| open_window(title, app_id, outcome, cx));
  status.get()
}

fn open_window(title: &'static str, app_id: &str, outcome: Rc<Cell<ExitCode>>, cx: &mut App) {
  let session = WindowSession::load(app_id);
  let options = session.options(title, app_id, cx);
  let window = cx.open_window(options, move |window, cx| {
    let page = cx.new(|_| StarterPage::new(title));
    cx.new(|cx| AppFrame::new(page.into(), session, window, cx))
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
