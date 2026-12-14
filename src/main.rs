mod config;

use std::{cell::Cell, process::ExitCode, rc::Rc};

use config::{Config, DEEP_LINK_SCHEME, DEFAULT_WINDOW_SIZE, MIN_WINDOW_SIZE};
use gpui::{
  App, Bounds, Context, QuitMode, Render, TitlebarOptions, Window, WindowAppearance, WindowBounds,
  WindowOptions, div, prelude::*, px, rgb, size,
};

struct Liner {
  title: &'static str,
}

impl Render for Liner {
  fn render(&mut self, window: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
    let dark = matches!(
      window.appearance(),
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );

    div()
      .size_full()
      .flex()
      .items_center()
      .justify_center()
      .bg(rgb(if dark { 0x18181b } else { 0xf5f5f7 }))
      .text_color(rgb(if dark { 0xffffff } else { 0x18181b }))
      .text_xl()
      .child(self.title)
  }
}

fn main() -> ExitCode {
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
  gpui_platform::application()
    .with_quit_mode(QuitMode::LastWindowClosed)
    .run(move |cx: &mut App| {
      let (width, height) = DEFAULT_WINDOW_SIZE;
      let (min_width, min_height) = MIN_WINDOW_SIZE;
      let options = WindowOptions {
        window_bounds: Some(WindowBounds::Windowed(Bounds::centered(
          None,
          size(px(width), px(height)),
          cx,
        ))),
        window_min_size: Some(size(px(min_width), px(min_height))),
        titlebar: Some(TitlebarOptions {
          title: Some(title.into()),
          ..Default::default()
        }),
        app_id: Some(app_id.into()),
        #[cfg(target_os = "linux")]
        icon: Some(std::sync::Arc::new(
          image::load_from_memory_with_format(
            include_bytes!("../assets/icon.png"),
            image::ImageFormat::Png,
          )
          .expect("bundled Liner icon is a PNG")
          .into_rgba8(),
        )),
        ..Default::default()
      };
      let window = cx.open_window(options, |_, cx| cx.new(|_| Liner { title }));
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
    });
  status.get()
}
