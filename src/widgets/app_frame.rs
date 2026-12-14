mod layout;
mod trace;

use std::rc::Rc;

use gpui::{AnyView, Context, Render, Window, WindowAppearance, div, prelude::*, px};

use crate::{
  features::desktop_window::{WindowControls, WindowSession, resize_handles},
  shared::ui::window_colors,
};

pub struct AppFrame {
  page: AnyView,
  controls: WindowControls,
  trace: Option<Rc<trace::FrameTrace>>,
}

impl AppFrame {
  pub fn new(
    page: AnyView,
    session: WindowSession,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Self {
    let session = Rc::new(session);
    session.observe(window);
    let observer = Rc::clone(&session);
    cx.observe_window_bounds(window, move |_, window, cx| {
      observer.observe(window);
      cx.notify();
    })
    .detach();
    cx.observe_window_appearance(window, |_, _, cx| cx.notify())
      .detach();

    let close_session = Rc::clone(&session);
    window.on_window_should_close(cx, move |window, _| {
      close_session.save(window);
      true
    });

    Self {
      page,
      controls: WindowControls::new(session, window, cx),
      trace: trace::FrameTrace::from_env(),
    }
  }
}

impl Render for AppFrame {
  fn render(&mut self, window: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
    let colors = window_colors(if self.trace.is_some() {
      WindowAppearance::Dark
    } else {
      window.appearance()
    });
    let custom_titlebar = self.controls.uses_custom_titlebar(window);

    div()
      .relative()
      .size_full()
      .bg(colors.canvas)
      .text_color(colors.foreground)
      .when(!window.is_maximized() && !window.is_fullscreen(), |frame| {
        frame.rounded(px(12.)).overflow_hidden()
      })
      .child(layout::layout(
        self.page.clone(),
        &self.controls,
        window,
        colors.panel,
        colors.foreground,
        self.trace.as_ref(),
      ))
      .children(resize_handles(window, custom_titlebar))
      .map(|frame| self.controls.with_shortcuts(frame))
  }
}
