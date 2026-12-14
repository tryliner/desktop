//! The window: connects the page to the player.

use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use std::thread;

use liner_core::{Command, Remote};
use liner_shell::{Config, Content, Host, Page, Shell};

use crate::contract::{Event, OutputDevice, Request, WindowAction};

struct Bridge {
    player: Remote,
    /// Bumped on every subscribe, so the thread feeding a reloaded page quits.
    subscription: Arc<AtomicU64>,
}

impl Host for Bridge {
    #[cfg(target_os = "windows")]
    fn window_created(&self, hwnd: isize) {
        liner_system::attach(hwnd, self.player.clone());
    }

    fn window_changed(&self, page: Page, state: liner_shell::WindowState) {
        emit(
            &page,
            Event::Window {
                state: state.into(),
            },
        );
    }

    fn message(&self, page: Page, text: &str) {
        match serde_json::from_str(text) {
            Ok(Request::Window { action }) => {
                let Some(window) = page.window() else { return };
                match action {
                    WindowAction::GetState => {}
                    WindowAction::Minimize => window.minimize(),
                    WindowAction::ToggleMaximize => window.toggle_maximize(),
                    WindowAction::ToggleFullscreen => window.toggle_fullscreen(),
                    WindowAction::SetAlwaysOnTop { enabled } => window.set_always_on_top(enabled),
                    WindowAction::Close => return window.close(),
                }
                self.window_changed(page, window.state());
            }
            Ok(Request::Subscribe) => self.subscribe(page),
            Ok(Request::ListOutputs) => {
                let current = self.subscription.clone();
                let mine = current.load(Ordering::SeqCst);
                thread::spawn(move || {
                    let event = match liner_core::output_devices() {
                        Ok(devices) => Event::Outputs {
                            devices: devices
                                .into_iter()
                                .map(|(id, name)| OutputDevice { id, name })
                                .collect(),
                            error: None,
                        },
                        Err(error) => Event::Outputs {
                            devices: Vec::new(),
                            error: Some(error),
                        },
                    };
                    if current.load(Ordering::SeqCst) == mine {
                        emit(&page, event);
                    }
                });
            }
            Ok(Request::Command { id, action }) => self.player.command(Command {
                id: id.into(),
                action: action.into(),
            }),
            Err(error) => eprintln!("bad message from the page: {error}"),
        }
    }
}

impl Bridge {
    fn subscribe(&self, page: Page) {
        let states = self.player.subscribe();
        let current = self.subscription.clone();
        let mine = current.fetch_add(1, Ordering::SeqCst) + 1;
        thread::spawn(move || {
            for state in states {
                if current.load(Ordering::SeqCst) != mine {
                    break;
                }
                let event = Event::State {
                    state: (&state).into(),
                };
                emit(&page, event);
            }
        });
    }
}

fn emit(page: &Page, event: Event) {
    match serde_json::to_string(&event) {
        Ok(json) => page.emit(json),
        Err(error) => eprintln!("cannot encode event: {error}"),
    }
}

fn data_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    #[cfg(not(target_os = "windows"))]
    let base = std::env::var_os("XDG_DATA_HOME")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".local/share")))
        .unwrap_or_else(std::env::temp_dir);
    base.join("liner/webview")
}

pub fn run(shell: Shell, player: Remote, ui: &str) -> Result<(), String> {
    let content = if ui.starts_with("http://") || ui.starts_with("https://") {
        Content::Url(ui.to_owned())
    } else {
        Content::Dir(PathBuf::from(ui))
    };
    let config = Config {
        title: "Liner".into(),
        content,
        data_dir: data_dir(),
        devtools_port: std::env::var("LINER_DEVTOOLS_PORT")
            .ok()
            .and_then(|port| port.parse().ok()),
    };
    let bridge = Bridge {
        player,
        subscription: Arc::default(),
    };
    shell.run(config, bridge)
}
