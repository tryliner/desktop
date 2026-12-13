//! `window.liner` in the page. The page calls `liner.send(text)`, the app calls
//! `liner.receive(value)`.

use std::cell::RefCell;

use cef::*;

const MESSAGE: &str = "liner";

thread_local! {
    /// The window's browser. Only the UI thread touches it.
    pub static BROWSER: RefCell<Option<Browser>> = const { RefCell::new(None) };
}

wrap_v8_handler! {
    struct SendHandler {}

    impl V8Handler {
        fn execute(
            &self,
            _name: Option<&CefString>,
            _object: Option<&mut V8Value>,
            arguments: Option<&[Option<V8Value>]>,
            _retval: Option<&mut Option<V8Value>>,
            _exception: Option<&mut CefString>,
        ) -> ::std::os::raw::c_int {
            let Some(Some(text)) = arguments.and_then(|args| args.first()) else {
                return 0;
            };
            let text = CefString::from(&text.string_value());
            let frame = v8_context_get_current_context().and_then(|context| context.frame());
            let message = process_message_create(Some(&CefString::from(MESSAGE)));
            if let (Some(frame), Some(mut message)) = (frame, message) {
                if let Some(arguments) = message.argument_list() {
                    arguments.set_string(0, Some(&text));
                }
                frame.send_process_message(ProcessId::BROWSER, Some(&mut message));
            }
            1
        }
    }
}

// runs in the renderer process
wrap_render_process_handler! {
    pub struct Renderer {}

    impl RenderProcessHandler {
        fn on_context_created(
            &self,
            _browser: Option<&mut Browser>,
            frame: Option<&mut Frame>,
            context: Option<&mut V8Context>,
        ) {
            if frame.is_none_or(|frame| frame.is_main() == 0) {
                return;
            }
            let Some(global) = context.and_then(|context| context.global()) else {
                return;
            };
            let Some(mut liner) = v8_value_create_object(None, None) else {
                return;
            };
            let name = CefString::from("send");
            let mut send = v8_value_create_function(Some(&name), Some(&mut SendHandler::new()));
            liner.set_value_bykey(Some(&name), send.as_mut(), V8Propertyattribute::default());
            global.set_value_bykey(
                Some(&CefString::from(MESSAGE)),
                Some(&mut liner),
                V8Propertyattribute::default(),
            );
        }
    }
}

/// The text of a `liner.send`, if it really came from our page.
pub fn receive(
    frame: Option<&mut Frame>,
    message: Option<&mut ProcessMessage>,
    origin: &str,
) -> Option<String> {
    let (frame, message) = (frame?, message?);
    if CefString::from(&message.name()).to_string() != MESSAGE || !is_ours(frame, origin) {
        return None;
    }
    let text = message.argument_list()?.string(0);
    Some(CefString::from(&text).to_string())
}

fn is_ours(frame: &Frame, origin: &str) -> bool {
    let url = CefString::from(&frame.url()).to_string();
    let inside = url
        .strip_prefix(origin)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'));
    frame.is_main() != 0 && inside
}

wrap_task! {
    struct Emit {
        json: String,
        origin: String,
    }

    impl Task {
        fn execute(&self) {
            let frame = BROWSER.with_borrow(|browser| browser.as_ref()?.main_frame());
            if let Some(frame) = frame.filter(|frame| is_ours(frame, &self.origin)) {
                let script = format!("window.liner?.receive?.({})", self.json);
                frame.execute_java_script(Some(&CefString::from(script.as_str())), None, 0);
            }
        }
    }
}

/// Safe to call from any thread.
pub fn emit(json: String, origin: String) {
    post_task(ThreadId::UI, Some(&mut Emit::new(json, origin)));
}
