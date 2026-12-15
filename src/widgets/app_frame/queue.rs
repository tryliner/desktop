use super::{
  AppFrame,
  mini_player::{self, Action, Dispatch, TrackDisplay, transport::RepeatMode},
};
use crate::shared::{
  motion::physics_spring,
  ui::{PageContext, window_colors},
};
use gpui::{
  App, Context, Div, FontWeight, ObjectFit, Render, Rgba, Role, ScrollStrategy,
  UniformListScrollHandle, WeakEntity, Window, div, img, prelude::*, px, rgb, svg, uniform_list,
};
use gpui_base::motion::spring;
use std::rc::Rc;

pub(super) const WIDTH: f32 = 440.;
const PITCH: f32 = 68.;
const E:&[u8]=br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="black" d="M2 1H8V2.5H3.6V4.25H8V5.75H3.6V7.5H8V9H2Z"/></svg>"#;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Command {
  Play(usize),
  Move(usize, usize),
  Remove(usize),
  Clear,
  Undo,
}

pub(super) struct Drawer {
  pub owner: WeakEntity<AppFrame>,
  pub open: bool,
  progress: f32,
  tracks: Rc<[TrackDisplay]>,
  current: Option<usize>,
  scroll: UniformListScrollHandle,
  pub(super) menu: Option<usize>,
  undo: Option<gpui::SharedString>,
}

impl AppFrame {
  #[allow(
    dead_code,
    reason = "The playback controller supplies the queue alongside its mini-player snapshot"
  )]
  pub(crate) fn set_queue(
    &mut self,
    tracks: Vec<TrackDisplay>,
    current: Option<usize>,
    cx: &mut Context<Self>,
  ) {
    let drawer = &mut self.queue;
    let current = current.filter(|i| *i < tracks.len());
    let changed = current != drawer.current;
    drawer.tracks = tracks.into();
    drawer.current = current;
    drawer.menu = None;
    if changed {
      drawer.center();
    }
    self.backdrop.update(cx, |_, cx| cx.notify());
    cx.notify();
  }
}

pub(super) fn toggle(owner: &WeakEntity<AppFrame>, cx: &mut App) {
  let _ = owner.update(cx, |frame, cx| {
    let q = &mut frame.queue;
    q.open = !q.open;
    q.menu = None;
    if q.open {
      q.center();
    }
    frame.backdrop.update(cx, |_, cx| cx.notify());
    cx.notify();
  });
}

impl Drawer {
  pub fn new(owner: WeakEntity<AppFrame>) -> Self {
    Self {
      owner,
      open: false,
      progress: 0.,
      tracks: Rc::from([]),
      current: None,
      scroll: UniformListScrollHandle::new(),
      menu: None,
      undo: None,
    }
  }
  fn center(&self) {
    if let Some(i) = self.current {
      self.scroll.scroll_to_item_strict(i, ScrollStrategy::Center);
    }
  }
  pub fn sample(&mut self, visible: bool, window: &mut Window, cx: &mut App) {
    let target = if self.open && visible { 1. } else { 0. };
    let value = spring(
      "queue-slide",
      target,
      physics_spring(520., 41., 0.8),
      window,
      cx,
    );
    self.progress = if cx.reduce_motion() {
      target
    } else {
      value.clamp(0., 1.)
    };
  }
  pub fn panel(
    &self,
    page: PageContext,
    mini: Option<&mini_player::Snapshot>,
  ) -> Option<(f32, Div)> {
    if self.progress <= 0. {
      return None;
    }
    let colors = Palette::new(page);
    let count = self.tracks.len();
    let transport = mini.map(|m| m.transport).unwrap_or_default();
    let dispatch = mini.and_then(|m| m.dispatch.clone()).filter(|_| self.open);
    let action = |id, label, path, active, enabled, action| {
      let callback = dispatch.clone().filter(|_| enabled);
      div()
        .id(id)
        .role(Role::Button)
        .aria_label(label)
        .w(px(36.))
        .h(px(32.))
        .rounded(px(7.))
        .flex()
        .items_center()
        .justify_center()
        .opacity(if enabled { 1. } else { 0.35 })
        .when(active, |b| b.bg(colors.hover))
        .when_some(callback, |b, cb| {
          b.cursor_pointer()
            .hover(|s| s.bg(colors.fill))
            .on_click(move |_, _, cx| cb(action, cx))
        })
        .child(svg().path(path).size(px(18.)).text_color(if active {
          page.accent.text
        } else {
          colors.secondary
        }))
    };
    let header = div()
      .flex()
      .items_center()
      .h(px(60.))
      .flex_shrink_0()
      .px(px(12.))
      .pt(px(12.))
      .pb(px(8.))
      .gap(px(2.))
      .child(
        div()
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .child(
            div()
              .text_size(px(16.))
              .font_weight(FontWeight::SEMIBOLD)
              .line_height(px(20.))
              .child("Queue"),
          )
          .child(
            div()
              .text_size(px(12.))
              .line_height(px(15.))
              .text_color(colors.muted)
              .child(format!(
                "{count} track{}",
                if count == 1 { "" } else { "s" }
              )),
          ),
      )
      .child(action(
        "queue-shuffle",
        "Shuffle",
        "queue/shuffle.svg",
        transport.shuffle,
        transport.can_shuffle,
        Action::Transport(mini_player::Command::Shuffle),
      ))
      .child(action(
        "queue-repeat",
        "Repeat",
        if transport.repeat == RepeatMode::One {
          "player/repeat-one.svg"
        } else {
          "queue/repeat.svg"
        },
        transport.repeat != RepeatMode::Off,
        transport.can_repeat,
        Action::Transport(mini_player::Command::Repeat),
      ))
      .child(action(
        "queue-clear",
        "Clear queue",
        "queue/trash.svg",
        false,
        count > 1,
        Action::Queue(Command::Clear),
      ));
    let tracks = self.tracks.clone();
    let current = self.current;
    let owner = self.owner.clone();
    let menu = self.menu;
    let mut panel = div()
      .relative()
      .flex()
      .flex_col()
      .rounded(px(14.))
      .overflow_hidden()
      .text_color(colors.text)
      .child(header);
    if count == 0 {
      panel = panel.child(
        div()
          .flex_1()
          .flex()
          .justify_center()
          .items_center()
          .text_color(colors.muted)
          .text_size(px(14.))
          .child("Queue is empty"),
      );
    } else {
      let actions = dispatch.clone();
      panel = panel.child(
        uniform_list("queue-list", count, move |range, _, _| {
          range
            .map(|index| {
              let row = Row {
                index,
                current,
                colors,
                owner: owner.clone(),
                dispatch: actions.clone(),
                menu: menu == Some(index),
              };
              row.render(&tracks)
            })
            .collect()
        })
        .track_scroll(&self.scroll)
        .flex_1()
        .min_h_0()
        .w_full()
        .pt(px(6.))
        .pb(px(16.))
        .px(px(10.)),
      );
    }
    if let (Some(title), Some(dispatch)) = (self.undo.clone(), dispatch) {
      let owner = self.owner.clone();
      panel = panel.child(
        div()
          .absolute()
          .bottom(px(12.))
          .left(px(10.))
          .right(px(10.))
          .rounded(px(10.))
          .bg(colors.surface)
          .shadow_md()
          .p(px(12.))
          .flex()
          .items_center()
          .gap(px(8.))
          .text_size(px(14.))
          .child(
            div()
              .flex_1()
              .truncate()
              .child(format!("Removed from queue: {title}")),
          )
          .child(
            div()
              .id("queue-undo")
              .cursor_pointer()
              .text_color(page.accent.text)
              .child("Undo")
              .on_click(move |_, _, cx| {
                let _ = owner.update(cx, |frame, cx| {
                  frame.queue.undo = None;
                  cx.notify();
                });
                dispatch(Action::Queue(Command::Undo), cx);
              }),
          ),
      );
    }
    Some((self.progress, panel))
  }
}

#[derive(Clone, Copy)]
struct Palette {
  text: Rgba,
  secondary: Rgba,
  muted: Rgba,
  fill: Rgba,
  subtle: Rgba,
  hover: Rgba,
  surface: Rgba,
}
impl Palette {
  fn new(page: PageContext) -> Self {
    let dark = page.dark();
    let ink = if dark { rgb(0xffffff) } else { rgb(0) };
    let alpha = |a| Rgba { a, ..ink };
    Self {
      text: if dark { ink } else { rgb(0x18181b) },
      secondary: alpha(if dark { 0.7 } else { 0.65 }),
      muted: alpha(0.45),
      fill: alpha(if dark { 0.07 } else { 0.05 }),
      subtle: alpha(if dark { 0.04 } else { 0.03 }),
      hover: alpha(if dark { 0.14 } else { 0.1 }),
      surface: window_colors(page.appearance).panel,
    }
  }
}

#[derive(Clone)]
struct Drag {
  index: usize,
  tracks: Rc<[TrackDisplay]>,
  colors: Palette,
}
fn valid_drop(
  source: &Rc<[TrackDisplay]>,
  from: usize,
  target: &Rc<[TrackDisplay]>,
  to: usize,
) -> bool {
  Rc::ptr_eq(source, target) && from != to && from < source.len() && to < target.len()
}

impl Render for Drag {
  fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
    div()
      .w(px(WIDTH - 20.))
      .h(px(64.))
      .rounded(px(12.))
      .p(px(8.))
      .bg(self.colors.surface)
      .text_color(self.colors.text)
      .shadow_lg()
      .child(metadata(&self.tracks[self.index], self.colors))
  }
}
fn metadata(track: &TrackDisplay, c: Palette) -> Div {
  let art = div()
    .flex_shrink_0()
    .size(px(48.))
    .rounded(px(8.))
    .bg(c.fill)
    .overflow_hidden()
    .when_some(
      track
        .artwork
        .clone()
        .or_else(|| track.artist_artwork.clone()),
      |art, src| {
        art.child(
          img(src)
            .rounded(px(8.))
            .size_full()
            .object_fit(ObjectFit::Cover),
        )
      },
    );
  let artists = div()
    .flex()
    .items_center()
    .gap(px(6.))
    .text_size(px(15.))
    .font_weight(FontWeight(350.))
    .line_height(px(18.))
    .text_color(c.secondary)
    .when(track.explicit, |a| {
      a.child(
        div()
          .size(px(15.))
          .flex_shrink_0()
          .rounded(px(3.))
          .bg(c.hover)
          .flex()
          .items_center()
          .justify_center()
          .child(svg().data(E).size(px(9.)).text_color(c.secondary)),
      )
    })
    .child(div().min_w_0().truncate().child(track.artists.clone()));
  div()
    .flex_1()
    .min_w_0()
    .flex()
    .items_center()
    .gap(px(16.))
    .child(art)
    .child(
      div()
        .flex()
        .flex_col()
        .flex_1()
        .min_w_0()
        .gap(px(2.))
        .child(
          div()
            .truncate()
            .text_size(px(16.))
            .line_height(px(19.2))
            .child(track.title.clone()),
        )
        .child(artists),
    )
}
fn removable(index: usize, current: Option<usize>) -> bool {
  current.is_none_or(|i| index > i)
}

struct Row {
  index: usize,
  current: Option<usize>,
  colors: Palette,
  owner: WeakEntity<AppFrame>,
  dispatch: Option<Dispatch>,
  menu: bool,
}
impl Row {
  fn render(self, tracks: &Rc<[TrackDisplay]>) -> Div {
    let Self {
      index,
      current,
      colors: c,
      owner,
      dispatch,
      menu,
    } = self;
    let active = current == Some(index);
    let mut card = div()
      .id(("queue-row", index))
      .relative()
      .w_full()
      .h(px(64.))
      .rounded(px(12.))
      .flex()
      .items_center()
      .p(px(8.))
      .gap(px(16.))
      .when(active, |row| row.bg(c.fill))
      .hover(move |s| s.bg(if active { c.fill } else { c.subtle }))
      .child(metadata(&tracks[index], c));
    if let Some(send) = dispatch {
      let play = send.clone();
      let reorder = send.clone();
      let expected = tracks.clone();
      card = card
        .cursor_pointer()
        .on_click(move |_, _, cx| play(Action::Queue(Command::Play(index)), cx))
        .on_drag(
          Drag {
            index,
            tracks: tracks.clone(),
            colors: c,
          },
          |drag, _, _, cx| cx.new(|_| drag.clone()),
        )
        .on_drop(move |drag: &Drag, _, cx| {
          if valid_drop(&drag.tracks, drag.index, &expected, index) {
            reorder(Action::Queue(Command::Move(drag.index, index)), cx);
          }
        });
      if menu {
        let title = tracks[index].title.clone();
        let remove_owner = owner.clone();
        card = card.child(
          div()
            .id(("queue-remove", index))
            .occlude()
            .bg(c.surface)
            .rounded(px(7.))
            .p(px(8.))
            .text_size(px(13.))
            .child("Remove from queue")
            .on_click(move |_, _, cx| {
              cx.stop_propagation();
              let _ = remove_owner.update(cx, |view, cx| {
                view.queue.menu = None;
                view.queue.undo = Some(title.clone());
                cx.notify();
              });
              send(Action::Queue(Command::Remove(index)), cx);
            }),
        );
      }
    }
    let more = div()
      .id(("queue-more", index))
      .role(Role::Button)
      .aria_label("More")
      .size(px(20.))
      .flex_shrink_0()
      .text_color(c.muted)
      .hover(move |s| s.text_color(c.text))
      .child(
        svg()
          .path("queue/more.svg")
          .size(px(20.))
          .text_color(c.muted),
      )
      .on_click(move |_, _, cx| {
        cx.stop_propagation();
        let _ = owner.update(cx, |view, cx| {
          view.queue.menu = (!menu && removable(index, current)).then_some(index);
          cx.notify();
        });
      });
    div()
      .w_full()
      .h(px(PITCH))
      .py(px(2.))
      .child(card.child(more))
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn only_upcoming_tracks_can_be_removed() {
    assert!(removable(0, None));
    assert!(!removable(0, Some(1)));
    assert!(!removable(1, Some(1)));
    assert!(removable(2, Some(1)));
  }

  #[test]
  fn dragging_across_snapshots_cannot_reorder_a_different_song() {
    let track = TrackDisplay {
      title: "Duplicate".into(),
      artists: "Artist".into(),
      artwork: None,
      artist_artwork: None,
      explicit: false,
      local: true,
    };
    let initial: Rc<[TrackDisplay]> = Rc::from([track.clone(), track.clone()]);
    let replaced: Rc<[TrackDisplay]> = Rc::from([track.clone(), track]);
    assert!(valid_drop(&initial, 0, &initial.clone(), 1));
    assert!(!valid_drop(&initial, 0, &initial, 0));
    assert!(!valid_drop(&initial, 0, &replaced, 1));
  }
}
