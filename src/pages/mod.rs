mod library;

pub use library::{LibraryPage, LibraryState, collection};

use gpui::{IntoElement, Role, div, prelude::*, px};

pub fn home() -> impl IntoElement {
  div().size_full().p(px(24.)).child(
    div()
      .id("home-title")
      .role(Role::Heading)
      .aria_level(1)
      .text_xl()
      .child("Home"),
  )
}
