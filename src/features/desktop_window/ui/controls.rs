use std::rc::Rc;

use gpui::{
  App, CursorStyle, Decorations, Div, FocusHandle, Role, Stateful, Window, div, prelude::*, px,
  rgb, rgba, svg,
};

use super::super::model::WindowSession;

pub struct WindowControls {
  session: Rc<WindowSession>,
  focus: FocusHandle,
  hyprland: bool,
}

impl WindowControls {
  pub fn new(session: Rc<WindowSession>, window: &mut Window, cx: &mut App) -> Self {
    let focus = cx.focus_handle();
    window.focus(&focus, cx);
    let hyprland = cfg!(target_os = "linux")
      && (std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE").is_some()
        || ["XDG_CURRENT_DESKTOP", "XDG_SESSION_DESKTOP"]
          .iter()
          .any(|key| {
            std::env::var(key).is_ok_and(|value| value.to_ascii_lowercase().contains("hyprland"))
          }));
    Self {
      session,
      focus,
      hyprland,
    }
  }

  pub fn uses_custom_titlebar(&self, window: &Window) -> bool {
    cfg!(target_os = "windows")
      || self.hyprland
      || matches!(window.window_decorations(), Decorations::Client { .. })
  }

  pub fn with_shortcuts(&self, frame: Div) -> Stateful<Div> {
    let session = Rc::clone(&self.session);
    frame
      .id("app-frame")
      .track_focus(&self.focus)
      .on_key_down(move |event, window, cx| {
        if event.is_held || event.keystroke.modifiers != Default::default() {
          return;
        }
        match event.keystroke.key.as_str() {
          "f11" if !cfg!(target_os = "macos") && window.window_controls().fullscreen => {
            session.capture(window);
            window.toggle_fullscreen();
          }
          "escape" if window.is_fullscreen() => window.toggle_fullscreen(),
          "tab" => window.focus_next(cx),
          _ => return,
        }
        cx.stop_propagation();
      })
      .on_key_down(|event, window, cx| {
        if event.keystroke.key == "tab"
          && event.keystroke.modifiers
            == (gpui::Modifiers {
              shift: true,
              ..Default::default()
            })
        {
          window.focus_prev(cx);
          cx.stop_propagation();
        }
      })
  }

  pub fn render(&self, window: &Window) -> impl IntoElement {
    let capabilities = window.window_controls();
    let fullscreen = window.is_fullscreen();
    let maximized = window.is_maximized();
    let action = if fullscreen {
      "Exit fullscreen"
    } else if maximized {
      "Restore"
    } else {
      "Maximize"
    };
    let max_icon = if fullscreen || maximized {
      "window/restore.svg"
    } else {
      "window/maximize.svg"
    };
    let session = Rc::clone(&self.session);
    let maximize_session = Rc::clone(&self.session);
    div()
      .id("window-controls")
      .tab_group()
      .absolute()
      .top(px(6.))
      .right(px(6.))
      .w(px(88.))
      .h(px(32.))
      .px(px(3.))
      .gap(px(2.))
      .flex()
      .items_center()
      .rounded_lg()
      .bg(rgba(0x00000080))
      .child(button(
        "window-minimize",
        "Minimize",
        "window/minimize.svg",
        capabilities.minimize && !fullscreen && !self.hyprland,
        |window| window.minimize_window(),
      ))
      .child(button(
        "window-maximize",
        action,
        max_icon,
        capabilities.maximize || fullscreen,
        move |window| {
          maximize_session.capture(window);
          toggle_maximized(window);
        },
      ))
      .child(button(
        "window-close",
        "Close",
        "window/close.svg",
        true,
        move |window| {
          session.save(window);
          window.remove_window();
        },
      ))
  }
}

fn button(
  id: &'static str,
  label: &'static str,
  icon: &'static str,
  enabled: bool,
  action: impl Fn(&mut Window) + 'static,
) -> Stateful<Div> {
  let button = div()
    .id(id)
    .role(Role::Button)
    .accessibility_id(id)
    .aria_label(label)
    .size(px(26.))
    .rounded_md()
    .flex()
    .items_center()
    .justify_center()
    .child(svg().path(icon).size(px(14.)).text_color(if enabled {
      rgba(0xffffffb3)
    } else {
      rgba(0xffffff40)
    }));

  if !enabled {
    return button
      .aria_description("Unavailable")
      .cursor(CursorStyle::OperationNotAllowed);
  }

  let hover = if id == "window-close" {
    rgb(0xe81123)
  } else {
    rgba(0xffffff1f)
  };
  button
    .tab_index(0)
    .cursor_pointer()
    .hover(move |style| style.bg(hover))
    .focus_visible(|style| style.border_1().border_color(rgb(0xffffff)))
    .on_click(move |_, window, _| action(window))
}

pub(super) fn toggle_maximized(window: &mut Window) {
  if window.is_fullscreen() {
    window.toggle_fullscreen();
  } else if window.window_controls().maximize {
    window.zoom_window();
  }
}
