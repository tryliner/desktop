use std::cell::{Cell, RefCell};

use crate::WindowState;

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

pub struct NativeWindow(Window);

pub fn native(browser: Option<&mut Browser>) -> Option<NativeWindow> {
    browser_view_get_for_browser(browser)?
        .window()
        .map(NativeWindow)
}

impl NativeWindow {
    pub fn state(&self) -> WindowState {
        WindowState {
            maximized: self.0.is_maximized() != 0,
            minimized: self.0.is_minimized() != 0,
            fullscreen: self.0.is_fullscreen() != 0,
            focused: self.0.is_active() != 0,
            always_on_top: self.0.is_always_on_top() != 0,
        }
    }

    pub fn minimize(&self) {
        if self.0.is_fullscreen() == 0 {
            self.0.minimize();
        }
    }

    pub fn toggle_maximize(&self) {
        if self.0.is_fullscreen() != 0 {
            self.0.set_fullscreen(0);
        } else if self.0.is_maximized() != 0 {
            self.0.restore();
        } else {
            self.0.maximize();
        }
    }

    pub fn toggle_fullscreen(&self) {
        self.0
            .set_fullscreen(i32::from(self.0.is_fullscreen() == 0));
    }

    pub fn set_always_on_top(&self, enabled: bool) {
        self.0.set_always_on_top(enabled.into());
    }

    pub fn close(&self) {
        self.0.close();
    }
}

wrap_drag_handler! {
    pub struct Drag {}
    impl DragHandler {
        fn on_draggable_regions_changed(
            &self,
            browser: Option<&mut Browser>,
            frame: Option<&mut Frame>,
            regions: Option<&[DraggableRegion]>,
        ) {
            if frame.is_some_and(|frame| frame.is_main() != 0)
                && let Some(window) = native(browser)
            {
                window.0.set_draggable_regions(regions);
            }
        }
    }
}

thread_local! {
    static LAST: Cell<Option<WindowState>> = const { Cell::new(None) };
}

wrap_task! {
    struct Notify { app: super::Window, }

    impl Task {
        fn execute(&self) {
            let Some(window) = self.app.page.window() else { return };
            let state = window.state();
            if LAST.replace(Some(state)) != Some(state) {
                self.app.host.window_changed(self.app.page.clone(), state);
            }
        }
    }
}

// X11 can report new bounds before CEF updates the maximized flag.
fn changed(app: &super::Window) {
    post_delayed_task(ThreadId::UI, Some(&mut Notify::new(app.clone())), 40);
}

const F11: i32 = 0x7a;
const ESCAPE: i32 = 0x1b;

wrap_window_delegate! {
    pub struct MainWindow {
        view: RefCell<Option<BrowserView>>,
        app: super::Window,
    }

    impl ViewDelegate {
        fn minimum_size(&self, _view: Option<&mut View>) -> Size {
            Size { width: 1100, height: 705 }
        }

        fn preferred_size(&self, _view: Option<&mut View>) -> Size {
            Size {
                width: WIDTH,
                height: HEIGHT,
            }
        }
    }

    impl PanelDelegate {}

    impl WindowDelegate {
        fn is_frameless(&self, _window: Option<&mut Window>) -> i32 { 1 }
        fn can_resize(&self, _window: Option<&mut Window>) -> i32 { 1 }
        fn can_minimize(&self, _window: Option<&mut Window>) -> i32 { 1 }
        fn can_maximize(&self, _window: Option<&mut Window>) -> i32 { 1 }

        fn on_window_bounds_changed(&self, _window: Option<&mut Window>, _bounds: Option<&Rect>) {
            changed(&self.app);
        }

        fn on_window_activation_changed(&self, _window: Option<&mut Window>, _active: i32) {
            changed(&self.app);
        }

        fn on_window_fullscreen_transition(&self, _window: Option<&mut Window>, completed: i32) {
            if completed != 0 {
                changed(&self.app);
            }
        }

        fn on_accelerator(&self, window: Option<&mut Window>, id: i32) -> i32 {
            let Some(window) = window else { return 0 };
            match id {
                F11 => NativeWindow(window.clone()).toggle_fullscreen(),
                ESCAPE if window.is_fullscreen() != 0 => window.set_fullscreen(0),
                _ => return 0,
            }
            1
        }

        fn on_window_created(&self, window: Option<&mut Window>) {
            let view = self.view.borrow();
            let (Some(window), Some(view)) = (window, view.as_ref()) else {
                return;
            };
            window.add_child_view(Some(&mut View::from(view)));
            window.set_title(Some(&CefString::from(self.app.title.as_str())));
            view.set_prefer_accelerators(1);
            for key in [F11, ESCAPE] {
                window.set_accelerator(key, key, 0, 0, 0, 1);
            }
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
