//! Click a line to seek. Wheel to browse; right-click to follow again.
//! Middle-click to pause or resume. The demo supplies a clock, not a player.
#[path = "../src/shared/ui/lyrics/mod.rs"]
pub mod lyrics;
use gpui::{MouseButton, WindowOptions, div, prelude::*};
use lyrics::{Align, Line, Lyrics, Part, Seek, Song};

fn song() -> Song {
  Song::new(vec![
    Line::new(0., 3500., "Silver light")
      .parts(vec![
        Part::new(0., 1500., "Silver "),
        Part::new(1500., 2000., "light"),
      ])
      .subtitle("Серебряный свет"),
    Line::new(3500., 2700., "Lights beyond the bay").align(Align::End),
    Line::new(6200., 2800., "A signal on the water").parts(vec![
      Part::new(6200., 2400., "A signal on the water"),
      Part::new(7700., 1300., "on the water").background(),
    ]),
    Line::new(9000., 4700., "").instrumental(),
    Line::new(13700., 3000., "Over the bridge").align(Align::Center),
    Line::new(16700., 3200., "Across the skyline"),
    Line::new(19900., 3500., "Slowly coming home"),
  ])
}

fn demo(cx: &mut gpui::App) -> gpui::Entity<Demo> {
  let lyrics = cx.new(|cx| {
    let mut view = Lyrics::new(song());
    cx.subscribe(&cx.entity(), |view: &mut Lyrics, _, &Seek(ms), cx| {
      view.set_playback(ms, view.is_playing(), cx);
    })
    .detach();
    view.set_playback(0., true, cx);
    view
  });
  cx.new(|_| Demo { lyrics })
}

fn main() {
  gpui_platform::application().run(move |cx| {
    lyrics::register_fonts(cx);
    let window = cx.open_window(WindowOptions::default(), move |_, cx| demo(cx));
    cx.on_window_closed(|cx, _| cx.quit()).detach();
    cx.spawn(async move |cx| match window.await {
      Ok(_) => cx.update(|cx| cx.activate(true)),
      Err(error) => {
        eprintln!("Cannot open lyrics preview: {error:#}");
        cx.update(|cx| cx.quit());
      }
    })
    .detach();
  });
}
struct Demo {
  lyrics: gpui::Entity<Lyrics>,
}
impl Render for Demo {
  fn render(&mut self, _: &mut gpui::Window, cx: &mut Context<Self>) -> impl IntoElement {
    div()
      .size_full()
      .bg(gpui::black())
      .child(self.lyrics.clone())
      .on_mouse_down(
        MouseButton::Right,
        cx.listener(|this, _, _, cx| this.lyrics.update(cx, |v, cx| v.follow(cx))),
      )
      .on_mouse_down(
        MouseButton::Middle,
        cx.listener(|this, _, _, cx| {
          this.lyrics.update(cx, |v, cx| {
            v.set_playback(v.position_ms(), !v.is_playing(), cx)
          });
        }),
      )
  }
}
