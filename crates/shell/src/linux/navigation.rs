//! Keep the top-level webview on the app origin. An external link belongs
//! in the desktop browser, never in another CEF window.
use std::process::Command;
use std::thread;

use crate::navigation::external;
pub use crate::navigation::{inside, origin};
use cef::*;

use super::bridge;

pub fn open_link(url: Option<&CefString>, origin: &str) {
    let Some(url) = url.and_then(|url| external(&url.to_string(), origin)) else {
        return;
    };
    thread::spawn(
        move || match Command::new("xdg-open").arg(url.as_str()).status() {
            Ok(status) if status.success() => {}
            _ => eprintln!("could not open the link in the system browser"),
        },
    );
}

wrap_request_handler! {
    pub struct Navigation {
        origin: String,
    }

    impl RequestHandler {
        fn on_before_browse(
            &self,
            _browser: Option<&mut Browser>,
            frame: Option<&mut Frame>,
            request: Option<&mut Request>,
            user_gesture: i32,
            is_redirect: i32,
        ) -> i32 {
            let Some(frame) = frame else { return 1 };
            if frame.is_main() == 0 { return 0; }
            let Some(request) = request else { return 1 };
            let url = CefString::from(&request.url());
            if inside(&url.to_string(), &self.origin) { return 0; }
            if user_gesture != 0 && is_redirect == 0 && bridge::is_ours(frame, &self.origin) {
                open_link(Some(&url), &self.origin);
            }
            1
        }

        fn on_open_urlfrom_tab(
            &self,
            _browser: Option<&mut Browser>,
            frame: Option<&mut Frame>,
            target_url: Option<&CefString>,
            _disposition: WindowOpenDisposition,
            user_gesture: i32,
        ) -> i32 {
            if user_gesture != 0 && frame.is_some_and(|f| bridge::is_ours(f, &self.origin)) {
                open_link(target_url, &self.origin);
            }
            1
        }
    }
}
