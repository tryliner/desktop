//! The window with the webview. Linux uses CEF; Windows and macOS will use the
//! system webview. The app only sees what is in this file.

use std::path::PathBuf;

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
pub use linux::{Page, Shell, init};

pub enum Content {
    /// The Vite dev server.
    Url(String),
    /// A built UI, served as `liner://app/`.
    Dir(PathBuf),
}

pub struct Config {
    pub title: String,
    pub content: Content,
    /// Where the webview keeps its own files.
    pub data_dir: PathBuf,
    /// Chrome DevTools Protocol, for development only.
    pub devtools_port: Option<u16>,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub struct WindowState {
    pub maximized: bool,
    pub minimized: bool,
    pub fullscreen: bool,
    pub focused: bool,
    pub always_on_top: bool,
}

/// What the app does with a message from the page.
pub trait Host: Send + Sync + 'static {
    fn message(&self, page: Page, text: &str);
    fn window_changed(&self, page: Page, state: WindowState);
}
