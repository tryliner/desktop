//! Keep the top-level webview on the app origin. An external link belongs
//! in the desktop browser, never in another CEF window.
use std::process::Command;
use std::thread;

use cef::*;
use url::Url;

use super::bridge;

pub fn origin(url: &str) -> Result<String, String> {
    let url = Url::parse(url).map_err(|error| error.to_string())?;
    if !matches!(url.scheme(), "http" | "https")
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("expected an HTTP(S) UI URL without credentials".into());
    }
    Ok(url.origin().ascii_serialization())
}

pub fn inside(url: &str, origin: &str) -> bool {
    url.strip_prefix(origin)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
}

fn external(url: &str, app: &str) -> Option<Url> {
    let target = Url::parse(url).ok()?;
    (origin(target.as_str()).ok()? != app).then_some(target)
}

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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_main_app_origin_is_internal() {
        let local = origin("https://LOCALHOST:443/dev?q=abc").unwrap();
        assert_eq!(local, "https://localhost");
        assert!(inside("https://localhost/#/player", &local));
        assert!(!inside("https://localhost:5000/", &local));
        assert!(!inside("https://localhost.example/", &local));
        assert!(inside("liner://app/album/1", "liner://app"));
        assert!(!inside("liner://app2/", "liner://app"));
    }

    #[test]
    fn the_desktop_browser_only_receives_external_web_links() {
        for target in [
            "file:///tmp/song",
            "data:text/plain,x",
            "liner://app/",
            "mailto:a@b",
            "https://user:pass@example.org",
            "https://localhost/",
        ] {
            assert!(external(target, "https://localhost").is_none());
        }
        let url = "https://example.org/signin?x=1&y=two#done";
        assert_eq!(external(url, "liner://app").unwrap().as_str(), url);
    }
}
