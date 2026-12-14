mod library;

pub use library::{LibraryPage, LibraryState, collection};

use gpui::{IntoElement, Role, div, prelude::*, px};

use crate::shared::motion::Frame;

pub fn home(motion: Frame) -> impl IntoElement {
  div().size_full().p(px(24.)).child(
    div()
      .id("home-title")
      .role(Role::Heading)
      .aria_level(1)
      .text_xl()
      .map(|title| motion.apply(title))
      .child(motion.label("Home")),
  )
}
