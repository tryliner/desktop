mod assets;
mod bridge;
mod window;

use std::cell::RefCell;
use std::sync::Arc;

use cef::args::Args;
use cef::*;

use crate::{Config, Content, Host};

/// The one page of the app.
#[derive(Clone)]
pub struct Page {
    origin: String,
}

impl Page {
    /// Calls `liner.receive` in the page with this json. Any thread.
    pub fn emit(&self, json: String) {
        bridge::emit(json, self.origin.clone());
    }
}

#[derive(Clone)]
struct Window {
    url: String,
    title: String,
    page: Page,
    assets: Option<std::path::PathBuf>,
    host: Arc<dyn Host>,
}

pub struct Shell {
    args: Args,
}

/// CEF starts its helper processes by running this same binary again, so call
/// this first thing in `main`. `Err` is the exit code of such a helper.
pub fn init() -> Result<Shell, i32> {
    let _ = api_hash(sys::CEF_API_VERSION_LAST, 0);
    let args = Args::new();
    let code = execute_process(
        Some(args.as_main_args()),
        Some(&mut LinerApp::new(None)),
        std::ptr::null_mut(),
    );
    if code >= 0 {
        return Err(code);
    }
    Ok(Shell { args })
}

impl Shell {
    /// Opens the window and returns once it is closed.
    pub fn run(self, config: Config, host: impl Host) -> Result<(), String> {
        let (url, origin, assets) = match config.content {
            Content::Url(url) => {
                // scheme://host:port, without the path
                let origin = url.split('/').take(3).collect::<Vec<_>>().join("/");
                (url, origin, None)
            }
            Content::Dir(dir) => {
                if !dir.join("index.html").is_file() {
                    return Err(format!("no index.html in {}", dir.display()));
                }
                let url = format!("{}/", assets::ORIGIN);
                (url, assets::ORIGIN.to_owned(), Some(dir))
            }
        };
        let window = Window {
            url,
            title: config.title,
            page: Page { origin },
            assets,
            host: Arc::new(host),
        };

        let data_dir = CefString::from(config.data_dir.to_string_lossy().as_ref());
        let settings = Settings {
            root_cache_path: data_dir.clone(),
            cache_path: data_dir,
            remote_debugging_port: config.devtools_port.map_or(0, i32::from),
            log_severity: LogSeverity::ERROR,
            ..Default::default()
        };
        let started = initialize(
            Some(self.args.as_main_args()),
            Some(&settings),
            Some(&mut LinerApp::new(Some(window))),
            std::ptr::null_mut(),
        );
        if started != 1 {
            return Err("CEF did not start".into());
        }
        run_message_loop();
        shutdown();
        Ok(())
    }
}

wrap_app! {
    struct LinerApp {
        // `None` in helper processes
        window: Option<Window>,
    }

    impl App {
        fn on_before_command_line_processing(
            &self,
            _process_type: Option<&CefString>,
            command_line: Option<&mut CommandLine>,
        ) {
            let Some(command_line) = command_line else {
                return;
            };
            // wayland when there is one, and no keyring prompt: the webview
            // stores no secrets of ours
            for (name, value) in [("ozone-platform-hint", "auto"), ("password-store", "basic")] {
                command_line.append_switch_with_value(
                    Some(&CefString::from(name)),
                    Some(&CefString::from(value)),
                );
            }
        }

        fn on_register_custom_schemes(&self, registrar: Option<&mut SchemeRegistrar>) {
            use sys::cef_scheme_options_t as Option_;
            let options = Option_::CEF_SCHEME_OPTION_STANDARD as i32
                | Option_::CEF_SCHEME_OPTION_SECURE as i32
                | Option_::CEF_SCHEME_OPTION_CORS_ENABLED as i32
                | Option_::CEF_SCHEME_OPTION_FETCH_ENABLED as i32;
            if let Some(registrar) = registrar {
                registrar.add_custom_scheme(Some(&CefString::from("liner")), options);
            }
        }

        fn browser_process_handler(&self) -> Option<BrowserProcessHandler> {
            let window = self.window.clone()?;
            Some(Startup::new(window, RefCell::new(None)))
        }

        fn render_process_handler(&self) -> Option<RenderProcessHandler> {
            Some(bridge::Renderer::new())
        }
    }
}

wrap_browser_process_handler! {
    struct Startup {
        window: Window,
        client: RefCell<Option<Client>>,
    }

    impl BrowserProcessHandler {
        fn on_context_initialized(&self) {
            if let Some(root) = &self.window.assets {
                register_scheme_handler_factory(
                    Some(&CefString::from("liner")),
                    Some(&CefString::from("app")),
                    Some(&mut assets::Assets::new(root.clone())),
                );
            }
            let mut client = LinerClient::new(self.window.clone());
            *self.client.borrow_mut() = Some(client.clone());
            let view = browser_view_create(
                Some(&mut client),
                Some(&CefString::from(self.window.url.as_str())),
                Some(&BrowserSettings::default()),
                None,
                None,
                Some(&mut window::MainView::new()),
            );
            window_create_top_level(Some(&mut window::MainWindow::new(
                RefCell::new(view),
                self.window.title.clone(),
            )));
        }
    }
}

wrap_client! {
    struct LinerClient {
        window: Window,
    }

    impl Client {
        fn life_span_handler(&self) -> Option<LifeSpanHandler> {
            Some(LifeSpan::new())
        }

        fn on_process_message_received(
            &self,
            _browser: Option<&mut Browser>,
            frame: Option<&mut Frame>,
            _source_process: ProcessId,
            message: Option<&mut ProcessMessage>,
        ) -> i32 {
            let Some(text) = bridge::receive(frame, message, &self.window.page.origin) else {
                return 0;
            };
            self.window.host.message(self.window.page.clone(), &text);
            1
        }
    }
}

wrap_life_span_handler! {
    struct LifeSpan {}

    impl LifeSpanHandler {
        fn on_after_created(&self, browser: Option<&mut Browser>) {
            bridge::BROWSER.with_borrow_mut(|slot| {
                if slot.is_none() {
                    *slot = browser.cloned();
                }
            });
        }

        fn on_before_close(&self, _browser: Option<&mut Browser>) {
            bridge::BROWSER.with_borrow_mut(Option::take);
            quit_message_loop();
        }
    }
}
