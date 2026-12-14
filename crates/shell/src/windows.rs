//! Tao owns the window and UI thread. WebView2 owns the document.
use std::borrow::Cow;
use std::sync::{Arc, Weak};

use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::platform::run_return::EventLoopExtRunReturn;
use tao::platform::windows::{WindowBuilderExtWindows, WindowExtWindows};
use tao::window::{Fullscreen, Window, WindowBuilder};
use wry::{NewWindowResponse, WebContext, WebViewBuilder, WebViewBuilderExtWindows, http};

use crate::{Config, Content, Host, WindowState, assets, navigation};

const LOCAL: &str = "https://liner.localhost";

enum Message {
    Command(String),
    Emit(String),
    Close,
}

#[derive(Clone)]
pub struct Page {
    proxy: EventLoopProxy<Message>,
    window: Weak<Window>,
}

impl Page {
    pub fn window(&self) -> Option<NativeWindow> {
        Some(NativeWindow(self.window.upgrade()?, self.proxy.clone()))
    }

    pub fn emit(&self, json: String) {
        let _ = self.proxy.send_event(Message::Emit(json));
    }
}

pub struct NativeWindow(Arc<Window>, EventLoopProxy<Message>);

impl NativeWindow {
    pub fn state(&self) -> WindowState {
        WindowState {
            maximized: self.0.is_maximized(),
            minimized: self.0.is_minimized(),
            focused: self.0.is_focused(),
            fullscreen: self.0.fullscreen().is_some(),
            always_on_top: self.0.is_always_on_top(),
        }
    }

    pub fn minimize(&self) {
        if self.0.fullscreen().is_none() {
            self.0.set_minimized(true);
        }
    }

    pub fn toggle_maximize(&self) {
        if self.0.fullscreen().is_some() {
            self.0.set_fullscreen(None);
        } else {
            self.0.set_maximized(!self.0.is_maximized());
        }
    }

    pub fn toggle_fullscreen(&self) {
        let next = self
            .0
            .fullscreen()
            .is_none()
            .then_some(Fullscreen::Borderless(None));
        self.0.set_fullscreen(next);
    }

    pub fn set_always_on_top(&self, enabled: bool) {
        self.0.set_always_on_top(enabled);
    }

    pub fn close(&self) {
        let _ = self.1.send_event(Message::Close);
    }
}

pub struct Shell;

pub fn init() -> Result<Shell, i32> {
    Ok(Shell)
}

impl Shell {
    pub fn run(self, config: Config, host: impl Host) -> Result<(), String> {
        let mut events = EventLoopBuilder::<Message>::with_user_event().build();
        let window = Arc::new(
            WindowBuilder::new()
                .with_title(config.title)
                .with_inner_size(LogicalSize::new(1280, 800))
                .with_min_inner_size(LogicalSize::new(1100, 705))
                .with_decorations(false)
                .with_undecorated_shadow(true)
                .with_visible(false)
                .build(&events)
                .map_err(|e| e.to_string())?,
        );
        let page = Page {
            proxy: events.create_proxy(),
            window: Arc::downgrade(&window),
        };
        let mut context = WebContext::new(Some(config.data_dir));
        let mut builder = WebViewBuilder::new_with_web_context(&mut context)
            .with_https_scheme(true)
            .with_browser_accelerator_keys(false);
        if let Some(port) = config.devtools_port {
            builder =
                builder.with_additional_browser_args(format!("--remote-debugging-port={port}"));
        }
        let origin = match config.content {
            Content::Url(url) => {
                let origin = navigation::origin(&url)?;
                builder = builder.with_url(url);
                origin
            }
            Content::Dir(root) => {
                if !root.join("index.html").is_file() {
                    return Err(format!("no index.html in {}", root.display()));
                }
                builder = builder
                    .with_custom_protocol("liner".into(), move |_, request| {
                        let uri = request.uri();
                        let file = (uri.host() == Some("localhost"))
                            .then(|| format!("{}{}", assets::ORIGIN, uri.path()))
                            .and_then(|url| assets::resolve(&root, &url))
                            .and_then(|path| std::fs::read(&path).ok().map(|bytes| (path, bytes)));
                        match file {
                            Some((path, bytes)) => http::Response::builder()
                                .header("Content-Type", assets::mime(&path))
                                .body(Cow::Owned(bytes))
                                .unwrap(),
                            None => http::Response::builder()
                                .status(404)
                                .body(Cow::Owned(Vec::new()))
                                .unwrap(),
                        }
                    })
                    .with_url("liner://localhost/");
                LOCAL.to_owned()
            }
        };
        let allowed = origin.clone();
        let sender = events.create_proxy();
        let source = origin.clone();
        let quoted = serde_json::to_string(&origin).unwrap();
        let view = builder
            .with_navigation_handler(move |url| navigation::inside(&url, &allowed))
            .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
            .with_initialization_script_for_main_only(
                format!(
                    "if (window === window.top && location.origin === {quoted}) {{ {} }}",
                    include_str!("windows.js")
                ),
                true,
            )
            .with_ipc_handler(move |request| {
                if navigation::inside(&request.uri().to_string(), &source) {
                    let _ = sender.send_event(Message::Command(request.into_body()));
                }
            })
            .build(&*window)
            .map_err(|e| e.to_string())?;
        let native = page.window().unwrap();
        host.window_created(window.hwnd());
        window.set_visible(true);
        window.set_focus();
        let mut last = None;
        events.run_return(|event, _, flow| {
            *flow = ControlFlow::Wait;
            match event {
                Event::WindowEvent {
                    event: WindowEvent::CloseRequested,
                    ..
                }
                | Event::UserEvent(Message::Close) => *flow = ControlFlow::Exit,
                Event::UserEvent(Message::Command(text)) => match text.as_str() {
                    "F11" => native.toggle_fullscreen(),
                    "Escape" => window.set_fullscreen(None),
                    _ if text.starts_with("open:") => {
                        if let Some(url) = navigation::external(&text[5..], &origin) {
                            std::thread::spawn(move || {
                                if let Err(e) = webbrowser::open(url.as_str()) {
                                    eprintln!("could not open link: {e}");
                                }
                            });
                        }
                    }
                    _ => host.message(page.clone(), &text),
                },
                Event::UserEvent(Message::Emit(json)) => {
                    let _ = view.evaluate_script(&format!(
                        "if(location.origin === {quoted}) window.liner?.receive?.({json})"
                    ));
                }
                Event::MainEventsCleared => {
                    let state = native.state();
                    if last != Some(state) {
                        last = Some(state);
                        host.window_changed(page.clone(), state);
                    }
                }
                _ => {}
            }
        });
        Ok(())
    }
}
