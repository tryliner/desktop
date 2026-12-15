mod morph;

use std::{rc::Rc, time::Duration};

use gpui::{
  AnyElement, App, BoxShadow, Div, MouseButton, Rgba, Role, Stateful, Window, div, prelude::*, px,
  rgb, rgba, svg,
};
use gpui_base::motion::{Easing, Transition, spring, transition};

use crate::shared::{
  motion::physics_spring,
  ui::{PageContext, spinner},
};

pub(super) type Dispatch = Rc<dyn Fn(Command, &mut Window, &mut App)>;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[allow(dead_code, reason = "No native playback controller on this branch")]
pub(crate) enum RepeatMode {
  #[default]
  Off,
  All,
  One,
}

#[derive(Clone, Copy, Default)]
pub(crate) struct Transport {
  pub playing: bool,
  pub loading: bool,
  pub shuffle: bool,
  pub repeat: RepeatMode,
  pub can_play: bool,
  pub can_skip_previous: bool,
  pub can_skip_next: bool,
  pub can_shuffle: bool,
  pub can_repeat: bool,
}

#[derive(Clone, Copy, Default)]
pub(crate) struct Extras {
  pub equalizer_active: bool,
  pub speed_active: bool,
  pub equalizer_override: bool,
  pub speed_override: bool,
  pub can_equalize: bool,
  pub can_change_speed: bool,
  pub can_open_queue: bool,
  pub can_open_player: bool,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) enum Command {
  Shuffle,
  Previous,
  TogglePlayPause,
  Next,
  Repeat,
  Equalizer,
  SpeedPitch,
  Queue,
  OpenPlayer,
}

#[derive(Clone, Copy)]
struct Colors {
  normal: Rgba,
  strong: Rgba,
  hover: Rgba,
  selected: Rgba,
}

impl From<PageContext> for Colors {
  fn from(page: PageContext) -> Self {
    if page.dark() {
      Self {
        normal: Rgba {
          a: 0.7,
          ..rgb(0xffffff)
        },
        strong: rgb(0xffffff),
        hover: Rgba {
          a: 0.09,
          ..rgb(0xffffff)
        },
        selected: Rgba {
          a: 0.1,
          ..rgb(0xffffff)
        },
      }
    } else {
      Self {
        normal: Rgba {
          a: 0.65,
          ..rgb(0x000000)
        },
        strong: rgb(0x18181b),
        hover: Rgba {
          a: 0.05,
          ..rgb(0x000000)
        },
        selected: Rgba {
          a: 0.06,
          ..rgb(0x000000)
        },
      }
    }
  }
}

struct IconButton {
  id: &'static str,
  label: &'static str,
  asset: &'static str,
  command: Command,
  enabled: bool,
  size: f32,
  glyph: f32,
  dot: bool,
  selected: bool,
  accent_dot: Option<Rgba>,
}

impl IconButton {
  fn new(
    id: &'static str,
    label: &'static str,
    asset: &'static str,
    command: Command,
    enabled: bool,
  ) -> Self {
    Self {
      id,
      label,
      asset,
      command,
      enabled,
      size: 30.,
      glyph: 18.,
      dot: false,
      selected: false,
      accent_dot: None,
    }
  }

  fn render(self, colors: Colors, dispatch: Dispatch) -> Stateful<Div> {
    let color = if self.selected || self.dot {
      colors.strong
    } else {
      colors.normal
    };
    let icon = svg()
      .path(self.asset)
      .size(px(self.glyph))
      .text_color(color)
      .when(self.enabled, |icon| {
        icon.group_hover(self.id, |style| style.text_color(colors.strong))
      });
    let button = button(self.id, self.label, self.size)
      .group(self.id)
      .rounded(px(8.))
      .when(self.selected, |button| button.bg(colors.selected))
      .child(icon)
      .when(self.dot, |button| {
        button.aria_selected(true).child(
          div()
            .absolute()
            .left(px((self.size - 3.5) * 0.5))
            .bottom(px(2.))
            .size(px(3.5))
            .rounded_full()
            .bg(color),
        )
      })
      .when_some(self.accent_dot, |button, color| {
        button.child(
          div()
            .absolute()
            .right(px(4.))
            .top(px(4.))
            .size(px(5.))
            .rounded_full()
            .bg(color),
        )
      });
    if self.enabled {
      let command = self.command;
      button
        .tab_index(0)
        .cursor_pointer()
        .hover(|style| {
          style.bg(if self.selected {
            colors.selected
          } else {
            colors.hover
          })
        })
        .active(|style| style.opacity(0.96))
        .focus_visible(|style| style.border_1().border_color(colors.strong))
        .on_click(move |_, window, cx| dispatch(command, window, cx))
    } else {
      button.aria_description("Unavailable")
    }
  }
}

fn button(id: &'static str, label: &'static str, size: f32) -> Stateful<Div> {
  div()
    .id(id)
    .role(Role::Button)
    .aria_label(label)
    .relative()
    .size(px(size))
    .flex_shrink_0()
    .flex()
    .items_center()
    .justify_center()
}

pub(super) fn row(
  snapshot: Transport,
  page: PageContext,
  action: impl Fn(Command, &mut Window, &mut App) + 'static,
  window: &mut Window,
  cx: &mut App,
) -> Div {
  let dispatch: Dispatch = Rc::new(action);
  let colors = page.into();
  let shuffle = IconButton {
    // The 17px shape sits inside an 18px viewport to retain its half-pixel inset.
    dot: snapshot.shuffle,
    ..IconButton::new(
      "mini-shuffle",
      if snapshot.shuffle {
        "Shuffle on"
      } else {
        "Shuffle off"
      },
      "player/shuffle.svg",
      Command::Shuffle,
      snapshot.can_shuffle,
    )
  };
  let previous = IconButton {
    size: 32.,
    glyph: 20.,
    ..IconButton::new(
      "mini-previous",
      "Previous track",
      "settings/shortcuts/SkipPrevious.svg",
      Command::Previous,
      snapshot.can_skip_previous,
    )
  };
  let next = IconButton {
    size: 32.,
    glyph: 20.,
    ..IconButton::new(
      "mini-next",
      "Next track",
      "settings/shortcuts/SkipNext.svg",
      Command::Next,
      snapshot.can_skip_next,
    )
  };
  let (label, glyph) = match snapshot.repeat {
    RepeatMode::Off => ("Repeat off", "player/repeat.svg"),
    RepeatMode::All => ("Repeat all", "player/repeat.svg"),
    RepeatMode::One => ("Repeat one", "player/repeat-one.svg"),
  };
  let repeat = IconButton {
    dot: snapshot.repeat != RepeatMode::Off,
    ..IconButton::new(
      "mini-repeat",
      label,
      glyph,
      Command::Repeat,
      snapshot.can_repeat,
    )
  };
  div()
    .h(px(34.))
    .flex_shrink_0()
    .flex()
    .items_center()
    .gap(px(8.))
    .child(shuffle.render(colors, dispatch.clone()))
    .child(previous.render(colors, dispatch.clone()))
    .child(play_button(snapshot, page, dispatch.clone(), window, cx))
    .child(next.render(colors, dispatch.clone()))
    .child(repeat.render(colors, dispatch))
}

#[derive(Default)]
struct Pointer {
  hovering: bool,
  pressed: bool,
}

fn play_button(
  snapshot: Transport,
  page: PageContext,
  dispatch: Dispatch,
  window: &mut Window,
  cx: &mut App,
) -> Stateful<Div> {
  let pointer = window.use_keyed_state("mini-play-pointer", cx, |_, _| Pointer::default());
  let state = pointer.read(cx);
  let target = if !snapshot.can_play || cx.reduce_motion() {
    1.
  } else if state.pressed {
    0.96
  } else if state.hovering {
    1.05
  } else {
    1.
  };
  let scale = transition(
    "mini-play-scale",
    target,
    Transition::new(Duration::from_millis(150)).easing(Easing::CubicBezier {
      x1: 0.,
      y1: 0.,
      x2: 0.2,
      y2: 1.,
    }),
    window,
    cx,
  );
  let label = if snapshot.playing { "Pause" } else { "Play" };
  // Keep the shape state alive while the loading ring is visible.
  let endpoint = if snapshot.playing { 1. } else { 0. };
  let morph_progress = spring(
    "mini-play-morph",
    endpoint,
    physics_spring(420., 30., 1.),
    window,
    cx,
  );
  let ink = page.accent.ink;
  let diameter = 34. * scale;
  let playback = button("mini-play", label, 34.).child(
    div()
      .size(px(diameter))
      .flex_shrink_0()
      .flex()
      .items_center()
      .justify_center()
      .rounded_full()
      .bg(page.accent.fill)
      .shadow(vec![
        BoxShadow::new(px(0.), px(1.), rgba(0x0000001a).into())
          .blur_radius(px(3.))
          .spread_radius(px(0.)),
        BoxShadow::new(px(0.), px(1.), rgba(0x0000001a).into())
          .blur_radius(px(2.))
          .spread_radius(px(-1.)),
      ])
      .child(if snapshot.loading {
        spinner(
          "mini-play-spinner",
          px(16. * scale),
          2. * scale,
          ink,
          window,
          cx,
        )
        .into_any_element()
      } else if morph_progress != endpoint {
        morph::player_shape(morph_progress, px(16. * scale), ink).into_any_element()
      } else {
        svg()
          .path(if snapshot.playing {
            "player/pause.svg"
          } else {
            "player/play.svg"
          })
          .size(px(16. * scale))
          .text_color(ink)
          .into_any_element()
      }),
  );
  let playback = if snapshot.loading {
    playback.aria_description("Loading playback")
  } else if !snapshot.can_play {
    playback.aria_description("Unavailable")
  } else {
    playback
  };
  if !snapshot.can_play {
    return playback;
  }
  let enter = pointer.clone();
  let down = pointer.clone();
  let up = pointer.clone();
  playback
    .tab_index(0)
    .cursor_pointer()
    .focus_visible(|style| {
      style
        .rounded_full()
        .border_1()
        .border_color(page.accent.text)
    })
    .on_hover(move |hovering, window, cx| {
      enter.update(cx, |pointer, _| pointer.hovering = *hovering);
      window.refresh();
    })
    .on_mouse_down(MouseButton::Left, move |_, window, cx| {
      down.update(cx, |pointer, _| pointer.pressed = true);
      window.refresh();
    })
    .on_mouse_up(MouseButton::Left, move |_, window, cx| {
      up.update(cx, |pointer, _| pointer.pressed = false);
      window.refresh();
    })
    .on_mouse_up_out(MouseButton::Left, move |_, window, cx| {
      pointer.update(cx, |pointer, _| pointer.pressed = false);
      window.refresh();
    })
    .on_click(move |_, window, cx| dispatch(Command::TogglePlayPause, window, cx))
}

pub(super) fn trailing(
  snapshot: Extras,
  page: PageContext,
  volume: AnyElement,
  queue_open: bool,
  popup: super::speed::Popup,
  action: impl Fn(Command, &mut Window, &mut App) + 'static,
) -> Div {
  let dispatch: Dispatch = Rc::new(action);
  let colors = page.into();
  let dot = if page.dark() {
    rgb(0xff4d4d)
  } else {
    rgb(0xff3b3b)
  };
  let eq = IconButton {
    selected: snapshot.equalizer_active,
    accent_dot: snapshot.equalizer_override.then_some(dot),
    ..IconButton::new(
      "mini-equalizer",
      "Equalizer",
      if snapshot.equalizer_active {
        "player/equalizer-active.svg"
      } else {
        "player/equalizer.svg"
      },
      Command::Equalizer,
      snapshot.can_equalize,
    )
  };
  let speed = IconButton {
    selected: snapshot.speed_active,
    accent_dot: snapshot.speed_override.then_some(dot),
    ..IconButton::new(
      "mini-speed",
      "Speed and Pitch",
      if snapshot.speed_active {
        "player/speed-active.svg"
      } else {
        "player/speed.svg"
      },
      Command::SpeedPitch,
      snapshot.can_change_speed,
    )
  };
  let mut queue = IconButton::new(
    "mini-queue",
    "Queue",
    "player/queue.svg",
    Command::Queue,
    snapshot.can_open_queue,
  );
  queue.selected = queue_open;
  let open = IconButton::new(
    "mini-open-player",
    "Open player",
    "player/open.svg",
    Command::OpenPlayer,
    snapshot.can_open_player,
  );
  div()
    .flex()
    .items_center()
    .gap(px(4.))
    .flex_shrink_0()
    .child(eq.render(colors, dispatch.clone()))
    .child(popup.attach(speed.render(colors, popup.trigger())))
    .child(queue.render(colors, dispatch.clone()))
    .child(volume)
    .child(open.render(colors, dispatch))
}
