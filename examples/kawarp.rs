//! Click to swap covers. Right-click to cover or uncover the background.
#[path = "../src/shared/ui/kawarp/mod.rs"]
mod kawarp;

use gpui::{MouseButton, WindowOptions, div, prelude::*, rgba};
use kawarp::KawarpBackground;
use std::sync::Arc;

struct Demo {
  background: gpui::Entity<KawarpBackground>,
  covers: [Arc<image::RgbaImage>; 2],
  selected: usize,
  covered: bool,
}

impl Render for Demo {
  fn render(&mut self, _: &mut gpui::Window, cx: &mut gpui::Context<Self>) -> impl IntoElement {
    div()
      .relative()
      .size_full()
      .when(!self.covered, |root| root.child(self.background.clone()))
      .when(self.covered, |root| root.bg(gpui::rgb(0x101010)))
      .on_mouse_down(
        MouseButton::Right,
        cx.listener(|this, _, _, cx| {
          this.covered = !this.covered;
          this
            .background
            .update(cx, |bg, cx| bg.set_active(!this.covered, cx));
          cx.notify();
        }),
      )
      .child(div().absolute().inset_0().bg(rgba(0x00000066)))
      .on_mouse_down(
        MouseButton::Left,
        cx.listener(|this, _, _, cx| {
          this.selected ^= 1;
          let cover = this.covers[this.selected].clone();
          this.background.update(cx, |bg, cx| bg.set_cover(cover, cx));
        }),
      )
  }
}

fn main() {
  let covers = [
    &include_bytes!("../assets/library/likes-cover.png")[..],
    &include_bytes!("../assets/library/local-files-cover.png")[..],
  ]
  .map(|bytes| Arc::new(image::load_from_memory(bytes).unwrap().into_rgba8()));
  gpui_platform::application().run(move |cx| {
    let window = cx.open_window(WindowOptions::default(), move |window, cx| {
      let background = cx.new(|cx| KawarpBackground::new(covers[0].clone(), window, cx));
      cx.new(|_| Demo {
        background,
        covers,
        selected: 0,
        covered: false,
      })
    });
    cx.on_window_closed(|cx, _| cx.quit()).detach();
    cx.spawn(async move |cx| match window.await {
      Ok(_) => cx.update(|cx| cx.activate(true)),
      Err(error) => {
        eprintln!("Cannot open Kawarp preview: {error:#}");
        cx.update(|cx| cx.quit());
      }
    })
    .detach();
  });
}
