use std::{rc::Rc, time::Duration};

use gpui::{
  AnyElement, App, Div, FontWeight, ImageSource, ObjectFit, Rgba, Role, SharedString, TextRun,
  Window, WindowAppearance, div, img, prelude::*, px, rgb, rgba, svg,
};

use gpui_base::{
  A11yDisabledExt,
  motion::{Easing, Transition, transition},
};

pub(super) const WIDTH: f32 = 280.;

const EXPLICIT_E: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M2.2 1H7.8V2.4H3.8V4.3H7.2V5.7H3.8V7.6H7.8V9H2.2Z" fill="black"/></svg>"#;

#[derive(Clone)]
pub(crate) struct TrackDisplay {
  pub(crate) title: SharedString,
  pub(crate) artists: SharedString,
  pub(crate) artwork: Option<ImageSource>,
  pub(crate) artist_artwork: Option<ImageSource>,
  pub(crate) explicit: bool,
  pub(crate) local: bool,
}

pub(super) type OpenPlayer = Rc<dyn Fn(&mut Window, &mut App)>;
type LikeAction = Rc<dyn Fn(&mut App)>;

pub(super) fn render_track(
  track: &TrackDisplay,
  appearance: WindowAppearance,
  trailing: Option<AnyElement>,
) -> Div {
  render_with_open(track, appearance, None, trailing)
}

pub(super) fn render_with_open(
  track: &TrackDisplay,
  appearance: WindowAppearance,
  open_player: Option<OpenPlayer>,
  trailing: Option<AnyElement>,
) -> Div {
  let dark = matches!(
    appearance,
    WindowAppearance::Dark | WindowAppearance::VibrantDark
  );
  let title_color = if dark { rgb(0xffffff) } else { rgb(0x18181b) };
  let muted = if dark {
    rgba(0xffffff73)
  } else {
    rgba(0x00000073)
  };
  let secondary = if dark {
    rgba(0xffffffb3)
  } else {
    rgba(0x000000a6)
  };
  let tile = if dark { rgb(0x222222) } else { rgb(0xe4e4e9) };
  let weak = if dark {
    rgba(0xffffff1a)
  } else {
    rgba(0x0000001a)
  };

  let art = div()
    .size(px(50.))
    .flex_shrink_0()
    .rounded(px(8.))
    .overflow_hidden()
    .bg(tile)
    .when_some(track.artwork.clone(), |art, source| {
      art.child(
        img(source)
          .size_full()
          .rounded(px(8.))
          .object_fit(ObjectFit::Cover),
      )
    });

  let text_width = if !track.local && trailing.is_some() {
    156.
  } else {
    198.
  };
  let title = ScrollingTitle {
    text: track.title.clone(),
    width: text_width,
    color: title_color,
    open_player: open_player.clone(),
  };

  let mut artist = div()
    .flex()
    .items_center()
    .mt(px(3.))
    .min_w_0()
    .gap(px(5.))
    .text_size(px(13.))
    .line_height(px(15.))
    .text_color(muted)
    .font_weight(gpui::FontWeight::LIGHT);
  if track.explicit {
    artist = artist.child(
      div()
        .id("mini-explicit")
        .role(Role::Image)
        .aria_label("Explicit")
        .size(px(15.))
        .top(px(-1.))
        .flex_shrink_0()
        .rounded(px(3.))
        .bg(weak)
        .flex()
        .items_center()
        .justify_center()
        .child(svg().data(EXPLICIT_E).size(px(9.)).text_color(secondary)),
    );
  }
  if !track.local
    && let Some(source) = track.artist_artwork.clone()
  {
    artist = artist.child(
      div()
        .size(px(15.))
        .top(px(-1.))
        .flex_shrink_0()
        .rounded_full()
        .overflow_hidden()
        .bg(weak)
        .child(
          img(source)
            .size_full()
            .rounded_full()
            .object_fit(ObjectFit::Cover),
        ),
    );
  }
  let artist = artist.child(
    div()
      .id("mini-artist")
      .role(Role::Label)
      .aria_label(track.artists.clone())
      .min_w_0()
      .truncate()
      .child(track.artists.clone()),
  );

  div()
    .w(px(WIDTH))
    .h_full()
    .flex_shrink_0()
    .pl(px(8.))
    .pr(px(12.))
    .gap(px(12.))
    .flex()
    .items_center()
    .child(open_player_target(
      "mini-art",
      art,
      open_player.clone(),
      None,
    ))
    .child(
      div()
        .min_w_0()
        .flex()
        .flex_col()
        .max_w(px(text_width))
        .child(title)
        .child(artist),
    )
    .when(!track.local, |left| left.children(trailing))
}

fn open_player_target(
  id: &'static str,
  node: Div,
  open_player: Option<OpenPlayer>,
  label: Option<SharedString>,
) -> AnyElement {
  match open_player {
    Some(open) => node
      .id(id)
      .role(Role::Button)
      .aria_label(label.map_or_else(
        || SharedString::from("Open player"),
        |text| SharedString::from(format!("Open player: {text}")),
      ))
      .tab_index(0)
      .cursor_pointer()
      .on_click(move |_, window, cx| open(window, cx))
      .into_any_element(),
    None if label.is_some() => node
      .id(id)
      .role(Role::Label)
      .aria_label(label.unwrap())
      .into_any_element(),
    None => node.into_any_element(),
  }
}

#[derive(gpui::IntoElement)]
struct ScrollingTitle {
  text: SharedString,
  width: f32,
  color: Rgba,
  open_player: Option<OpenPlayer>,
}

impl gpui::RenderOnce for ScrollingTitle {
  fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
    let run = TextRun {
      len: self.text.len(),
      font: gpui::Font {
        weight: FontWeight::NORMAL,
        ..window.text_style().font()
      },
      color: self.color.into(),
      background_color: None,
      underline: None,
      strikethrough: None,
    };
    let width = window
      .text_system()
      .shape_line(self.text.clone(), px(15.), &[run], None)
      .width;
    let overflow = (f32::from(width) - self.width).max(0.);
    let hover = window.use_keyed_state("mini-title-hover", cx, |_, _| false);
    let scrolling = overflow > 0. && !cx.reduce_motion();
    let hovering = *hover.read(cx) && scrolling;
    let shift = if scrolling {
      let duration = if hovering {
        Duration::from_secs_f32((overflow * 0.018).max(1.))
      } else {
        Duration::from_millis(300)
      };
      transition(
        "mini-title-pan",
        if hovering { -overflow - 4. } else { 0. },
        Transition::new(duration).easing(if hovering {
          Easing::Linear
        } else {
          Easing::EaseOut
        }),
        window,
        cx,
      )
    } else {
      0.
    };
    let label = match self.open_player {
      Some(_) => SharedString::from(format!("Open player: {}", self.text)),
      None => self.text.clone(),
    };
    div()
      .id("mini-title")
      .role(if self.open_player.is_some() {
        Role::Button
      } else {
        Role::Label
      })
      .aria_label(label)
      .relative()
      .h(px(17.))
      .w(width.min(px(self.width)))
      .overflow_hidden()
      .text_size(px(15.))
      .line_height(px(17.))
      .font_weight(FontWeight::NORMAL)
      .text_color(self.color)
      .when_some(self.open_player, |title, open| {
        title
          .tab_index(0)
          .cursor_pointer()
          .on_click(move |_, window, cx| open(window, cx))
      })
      .when(scrolling, |title| {
        title.on_hover(move |on, _, cx| {
          hover.update(cx, |hovered, cx| {
            if *hovered != *on {
              *hovered = *on;
              cx.notify();
            }
          })
        })
      })
      .child(
        div()
          .absolute()
          .top_0()
          .left(px(shift))
          .w(width + px(1.))
          .whitespace_nowrap()
          .child(self.text),
      )
  }
}

pub(super) fn like_button(
  liked: bool,
  page: crate::shared::ui::PageContext,
  action: Option<LikeAction>,
) -> AnyElement {
  let enabled = action.is_some();
  let label = if liked { "Unlike" } else { "Like" };
  let target = if liked {
    page.accent.text
  } else if page.dark() {
    rgba(0xffffffb3)
  } else {
    rgba(0x000000a6)
  };
  let hover = if page.dark() {
    rgba(0xffffff17)
  } else {
    rgba(0x0000000d)
  };
  let foreground = if liked {
    target
  } else if page.dark() {
    rgb(0xffffff)
  } else {
    rgb(0x18181b)
  };
  div()
    .id("mini-like")
    .role(Role::Button)
    .aria_label(label)
    .size(px(30.))
    .flex_shrink_0()
    .rounded(px(8.))
    .flex()
    .items_center()
    .justify_center()
    .text_color(target)
    .child(
      svg()
        .path(if liked {
          "settings/heart.svg"
        } else {
          "settings/shortcuts/HeartLine.svg"
        })
        .size(px(20.)),
    )
    .when_some(action, |button, action| {
      button
        .tab_index(0)
        .cursor_pointer()
        .hover(move |style| style.bg(hover).text_color(foreground))
        .focus_visible(move |style| style.bg(hover).text_color(foreground))
        .on_click(move |_, _, cx| action(cx))
    })
    .a11y_disabled(!enabled)
    .into_any_element()
}
