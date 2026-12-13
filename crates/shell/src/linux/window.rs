use std::cell::RefCell;

use cef::*;

const WIDTH: i32 = 1280;
const HEIGHT: i32 = 800;
/// What compositors and taskbars match rules and icons against.
const APP_ID: &str = "liner";

/// A string CEF will free. cef-rs sends an empty string for an owned
/// `CefString` in this struct, and sharing one buffer between two is a double free.
fn handed_over(text: &str) -> CefString {
    // SAFETY: a zeroed cef string is the empty one, and the call fills it with
    // a copy of `text` plus the destructor CEF later frees it with
    let raw = unsafe {
        let mut raw: sys::_cef_string_utf16_t = std::mem::zeroed();
        sys::cef_string_utf8_to_utf16(text.as_ptr().cast(), text.len(), &mut raw);
        raw
    };
    CefString::from(raw)
}

wrap_window_delegate! {
    pub struct MainWindow {
        view: RefCell<Option<BrowserView>>,
        title: String,
    }

    impl ViewDelegate {
        fn preferred_size(&self, _view: Option<&mut View>) -> Size {
            Size {
                width: WIDTH,
                height: HEIGHT,
            }
        }
    }

    impl PanelDelegate {}

    impl WindowDelegate {
        fn on_window_created(&self, window: Option<&mut Window>) {
            let view = self.view.borrow();
            let (Some(window), Some(view)) = (window, view.as_ref()) else {
                return;
            };
            window.add_child_view(Some(&mut View::from(view)));
            window.set_title(Some(&CefString::from(self.title.as_str())));
            window.show();
        }

        fn on_window_destroyed(&self, _window: Option<&mut Window>) {
            self.view.borrow_mut().take();
        }

        fn can_close(&self, _window: Option<&mut Window>) -> i32 {
            let browser = self.view.borrow().as_ref().and_then(|view| view.browser());
            browser
                .and_then(|browser| browser.host())
                .map_or(1, |host| host.try_close_browser())
        }

        fn linux_window_properties(
            &self,
            _window: Option<&mut Window>,
            properties: Option<&mut LinuxWindowProperties>,
        ) -> i32 {
            let Some(properties) = properties else {
                return 0;
            };
            // what compositors and taskbars match rules and icons against
            properties.wayland_app_id = handed_over(APP_ID);
            properties.wm_class_class = handed_over(APP_ID);
            properties.wm_class_name = handed_over(APP_ID);
            1
        }

        fn window_runtime_style(&self) -> RuntimeStyle {
            // alloy is a bare webview, without any of chrome's own interface
            RuntimeStyle::ALLOY
        }
    }
}

wrap_browser_view_delegate! {
    pub struct MainView {}

    impl ViewDelegate {}

    impl BrowserViewDelegate {
        fn browser_runtime_style(&self) -> RuntimeStyle {
            RuntimeStyle::ALLOY
        }
    }
}
