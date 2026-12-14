use gpui::{Context, Render, Window, div, prelude::*};

pub struct StarterPage {
  title: &'static str,
}

impl StarterPage {
  pub fn new(title: &'static str) -> Self {
    Self { title }
  }
}

impl Render for StarterPage {
  fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
    div()
      .size_full()
      .flex()
      .items_center()
      .justify_center()
      .text_xl()
      .child(self.title)
  }
}
