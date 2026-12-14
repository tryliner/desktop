use std::rc::Rc;

use gpui::{AnyView, Context, Render, Window, div, prelude::*};

use crate::{
  features::desktop_window::{WindowControls, WindowSession, drag_region, resize_handles},
  shared::ui::window_colors,
};

pub struct AppFrame {
  page: AnyView,
  controls: WindowControls,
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
    }
  }
}

impl Render for AppFrame {
  fn render(&mut self, window: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
    let (background, foreground) = window_colors(window.appearance());
    let custom_titlebar = self.controls.uses_custom_titlebar(window);

    div()
      .relative()
      .size_full()
      .bg(background)
      .text_color(foreground)
      .child(self.page.clone())
      .when(custom_titlebar, |frame| {
        frame
          .child(drag_region(window))
          .child(self.controls.render(window))
      })
      .children(resize_handles(window, custom_titlebar))
      .map(|frame| self.controls.with_shortcuts(frame))
  }
}
