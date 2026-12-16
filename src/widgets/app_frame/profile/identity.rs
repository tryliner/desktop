use gpui_base::A11yDisabledExt;
use std::time::Duration;

use gpui::{
  ClipboardItem, Context, Deferred, Div, FocusHandle, FontWeight, ImageSource, ObjectFit, Pixels,
  Rgba, Role, ScrollHandle, SharedString, Stateful, TextRun, Window, WindowAppearance, deferred,
  div, img, linear_color_stop, linear_gradient, prelude::*, px, rgb, rgba, svg,
};
use gpui_base::{FocusTrapElement, motion::TransitionState};

use super::Profile;
use crate::shared::motion::{ControlMotion, smooth};

const PENCIL: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="m9.8 3.2 3 3M2.6 13.4l.7-3.1L11 2.6a1.2 1.2 0 0 1 1.7 0l.7.7a1.2 1.2 0 0 1 0 1.7l-7.7 7.7-3.1.7Z"/></svg>"#;
const SHARE: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="black"><path d="m9.8 2.4 4.7 4.8a.7.7 0 0 1 0 1l-4.7 4.6a.7.7 0 0 1-1.2-.5v-2.2c-2.8 0-5.3.8-7 2.9-.3.4-.9.1-.8-.4.3-4.5 3.3-6.8 7.8-6.9V2.9c0-.7.8-1 1.2-.5Z"/></svg>"#;
const SOCIAL: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.55" stroke-linecap="round"><circle cx="6" cy="5" r="2.4"/><path d="M1.9 13c.3-2.6 1.9-3.8 4.1-3.8 1.2 0 2.2.3 2.9.9m1.1.8 1.6 1.5 2.9-3.1"/></svg>"#;
const PLUS: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" stroke="black" stroke-width="1.6" stroke-linecap="round" fill="none"><circle cx="5.6" cy="5" r="2.4"/><path d="M1.5 13c.4-2.5 1.9-3.7 4.1-3.7 1.2 0 2.2.3 3 .9m3.3-3v5.3m-2.65-2.65h5.3"/></svg>"#;
const CLOCK: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6"/><path d="M8 4.3v3.8l2.4 1.5"/></svg>"#;
const CHECK: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3.4 8.5 3.1 3.1 6-7.1"/></svg>"#;

#[derive(Clone, Copy)]
#[allow(dead_code)] // Only supplied by explicit viewer fixtures until the social service is wired.
pub(super) enum Friendship {
  NoneYet,
  Sent,
  Received,
  Friends,
}

pub(super) struct SocialPerson {
  pub name: String,
  pub avatar_url: Option<String>,
}

/// Explicit data/capabilities only. A local profile leaves this empty.
#[derive(Default)]
pub(super) struct Social {
  pub online: bool,
  pub friends_count: usize,
  pub friends_preview: Vec<SocialPerson>,
  pub discord: Option<String>,
  pub share_url: Option<String>,
  pub incoming: usize,
  pub friendship: Option<Friendship>,
}

#[derive(Default)]
pub(super) struct BioState {
  open: bool,
  clock: TransitionState<f32>,
  backdrop: TransitionState<f32>,
  focus: Option<FocusHandle>,
  previous: Option<FocusHandle>,
  scroll: ScrollHandle,
}

impl BioState {
  pub(super) fn close(&mut self) {
    self.open = false;
    self.previous = None;
  }
}

#[derive(Clone, Copy)]
struct Ink {
  primary: Rgba,
  secondary: Rgba,
  tertiary: Rgba,
  surface: Rgba,
  avatar: Rgba,
  fill: Rgba,
  strong: Rgba,
  preview: Rgba,
}

fn ink(appearance: WindowAppearance) -> Ink {
  if matches!(
    appearance,
    WindowAppearance::Dark | WindowAppearance::VibrantDark
  ) {
    Ink {
      primary: rgb(0xffffff),
      secondary: rgba(0xffffffb3),
      tertiary: rgba(0xffffff73),
      surface: rgb(0x161618),
      avatar: rgb(0x1a1a1a),
      fill: rgba(0xffffff12),
      strong: rgba(0xffffff2b),
      preview: rgb(0x262629),
    }
  } else {
    Ink {
      primary: rgb(0x18181b),
      secondary: rgba(0x000000a6),
      tertiary: rgba(0x00000073),
      surface: rgb(0xeeeef1),
      avatar: rgb(0xdedee3),
      fill: rgba(0x0000000d),
      strong: rgba(0x0000001f),
      preview: rgb(0xe6e6e8),
    }
  }
}

fn display_title<'a>(name: &'a str, username: &'a str) -> &'a str {
  let name = name.trim();
  let username = username.trim().trim_start_matches('@');
  if !name.is_empty() {
    name
  } else if !username.is_empty() {
    username
  } else {
    "No name yet"
  }
}

fn avatar_initial(title: &str) -> Option<String> {
  title
    .chars()
    .next()
    .map(|first| first.to_uppercase().collect())
}

fn avatar_source(source: &str) -> Option<ImageSource> {
  let source = source.trim();
  if source.is_empty() {
    return None;
  }
  let path = std::path::Path::new(source);
  if path.is_absolute() {
    return Some(ImageSource::from(path));
  }
  if let Ok(url) = url::Url::parse(source) {
    return (url.scheme() == "file")
      .then(|| url.to_file_path().ok().map(ImageSource::from))
      .flatten();
  }
  Some(ImageSource::from(source))
}

pub(super) fn avatar(
  name: &str,
  source: Option<&str>,
  size: f32,
  radius: f32,
  bg: Rgba,
  fg: Rgba,
) -> Div {
  let initial: Option<SharedString> = avatar_initial(name).map(Into::into);
  let fallback = move || {
    div()
      .size_full()
      .flex()
      .items_center()
      .justify_center()
      .text_color(fg)
      .font_weight(FontWeight::MEDIUM)
      .text_size(px((size * 0.42).floor().max(12.)))
      .when_some(initial.clone(), |node, initial| node.child(initial))
      .when(initial.is_none(), |node| {
        node.child(
          svg()
            .path("settings/account.svg")
            .size(px((size * 0.45).floor()))
            .text_color(fg),
        )
      })
  };
  let outer = div()
    .size(px(size))
    .rounded(px(radius))
    .flex_shrink_0()
    .overflow_hidden()
    .bg(bg);
  if let Some(source) = source.and_then(avatar_source) {
    let loading = fallback.clone();
    outer.child(
      img(source)
        .size_full()
        .object_fit(ObjectFit::Cover)
        .with_loading(move || loading().into_any_element())
        .with_fallback(move || fallback().into_any_element()),
    )
  } else {
    outer.child(fallback())
  }
}

fn measure(text: SharedString, width: Pixels, size: f32, color: Rgba, window: &Window) -> usize {
  if width <= px(0.) {
    return 0;
  }
  let run = TextRun {
    len: text.len(),
    font: {
      let mut font = window.text_style().font();
      if size == 13. {
        font.weight = FontWeight::MEDIUM;
      }
      font
    },
    color: color.into(),
    background_color: None,
    underline: None,
    strikethrough: None,
  };
  window
    .text_system()
    .shape_text(text, px(size), &[run], Some(width), None)
    .map_or(0, |lines| {
      lines
        .iter()
        .map(|line| line.wrap_boundaries().len() + 1)
        .sum()
    })
}

fn pill_width(label: &str, compact: bool) -> f32 {
  if compact {
    return 32.;
  }
  match label {
    "Share" => 90.,
    "Edit profile" => 127.,
    "Add friend" => 123.,
    "Request sent" => 134.,
    "Accept" => 110.,
    "Friends" => 94.,
    _ => 95.,
  }
}

fn pill(
  id: &'static str,
  text: &'static str,
  icon: &'static [u8],
  compact: bool,
  c: Ink,
) -> Stateful<Div> {
  div()
    .id(id)
    .role(Role::Button)
    .aria_label(text)
    .h(px(32.))
    .flex_shrink_0()
    .flex()
    .items_center()
    .justify_center()
    .gap(px(8.))
    .rounded_full()
    .bg(c.fill)
    .text_color(c.primary)
    .text_size(px(14.))
    .line_height(px(16.))
    .font_weight(FontWeight::SEMIBOLD)
    .w(px(pill_width(text, compact)))
    .when(!compact, |button| button.px(px(12.)))
    .child(
      svg()
        .data(icon)
        .size(px(15.))
        .flex_shrink_0()
        .text_color(c.primary),
    )
    .when(!compact, |button| {
      button.child(div().truncate().child(text))
    })
}

fn roster(social: &Social, c: Ink) -> Div {
  let friends = format!(
    "{} {}",
    social.friends_count,
    if social.friends_count == 1 {
      "friend"
    } else {
      "friends"
    }
  );
  div()
    .flex()
    .items_center()
    .h(px(26.))
    .gap(px(8.))
    .text_size(px(14.))
    .text_color(c.secondary)
    .child(friends)
    .child(
      div()
        .flex()
        .items_center()
        .children(
          social
            .friends_preview
            .iter()
            .take(4)
            .enumerate()
            .map(|(i, person)| {
              div()
                .rounded_full()
                .size(px(26.))
                .flex()
                .items_center()
                .justify_center()
                .bg(c.surface)
                .when(i > 0, |item| item.ml(px(-7.)))
                .child(avatar(
                  &person.name,
                  person.avatar_url.as_deref(),
                  22.,
                  11.,
                  c.preview,
                  c.primary,
                ))
            }),
        ),
    )
    .when(social.incoming > 0, |row| {
      row.child(requests(social.incoming))
    })
}

fn requests(incoming: usize) -> Div {
  div()
    .h(px(26.))
    .rounded_full()
    .px(px(10.))
    .flex()
    .items_center()
    .gap(px(7.))
    .bg(rgba(0xff3b3020))
    .text_color(rgb(0xff3b30))
    .text_size(px(13.))
    .font_weight(FontWeight::BOLD)
    .child(div().size(px(7.)).rounded_full().bg(rgb(0xff3b30)))
    .child(format!(
      "{incoming} {}",
      if incoming == 1 { "request" } else { "requests" }
    ))
}

impl Profile {
  pub(super) fn identity_loading(&self) -> Div {
    let c = ink(self.appearance);
    let dark = matches!(
      self.appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    let hover = if dark {
      rgba(0xffffff1a)
    } else {
      rgba(0x00000014)
    };
    div()
      .w_full()
      .min_w_0()
      .flex()
      .items_center()
      .justify_between()
      .gap(px(24.))
      .child(
        div()
          .min_w_0()
          .flex()
          .flex_1()
          .items_center()
          .gap(px(16.))
          .child(
            div()
              .size(px(72.))
              .flex_shrink_0()
              .rounded(px(12.))
              .bg(hover),
          )
          .child(
            div()
              .min_w_0()
              .flex()
              .flex_col()
              .gap(px(8.))
              .child(
                div()
                  .w(px(180.))
                  .max_w_full()
                  .h(px(28.))
                  .rounded(px(8.))
                  .bg(hover),
              )
              .child(
                div()
                  .w(px(110.))
                  .max_w_full()
                  .h(px(15.))
                  .rounded(px(8.))
                  .bg(c.fill),
              ),
          ),
      )
      .child(
        div()
          .flex()
          .items_center()
          .gap(px(8.))
          .child(div().w(px(96.)).h(px(34.)).rounded_full().bg(c.fill))
          .child(div().size(px(34.)).rounded_full().bg(c.fill)),
      )
  }

  pub(super) fn identity(&self, width: Pixels, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = ink(self.appearance);
    let shown = self.shown(cx);
    let name = shown.display_name.trim();
    let username = shown.username.trim().trim_start_matches('@');
    let title = display_title(name, username);
    let avatar_name = if name.is_empty() { username } else { name };
    let actions = self.profile_actions(width, c, window, cx);
    let left_width = (width - actions.1 - px(24.)).max(px(0.));
    let person = div()
      .flex()
      .items_center()
      .gap(px(16.))
      .min_w_0()
      .max_w(px(400.))
      .child(
        div()
          .relative()
          .flex_shrink_0()
          .child(avatar(
            avatar_name,
            shown.avatar_url.as_deref(),
            72.,
            12.,
            c.avatar,
            c.primary,
          ))
          .when(self.social.online, |face| {
            face.child(
              div()
                .id("profile-online")
                .role(Role::Image)
                .aria_label("Online")
                .absolute()
                .right(px(-7.5))
                .bottom(px(-6.5))
                .size(px(22.))
                .p(px(3.5))
                .rounded_full()
                .bg(c.surface)
                .child(div().size_full().rounded_full().bg(rgb(0x34c759))),
            )
          }),
      )
      .child(
        div()
          .flex()
          .flex_col()
          .min_w_0()
          .gap(px(2.))
          .child(
            div()
              .flex()
              .items_center()
              .min_w_0()
              .gap(px(8.))
              .child(
                div()
                  .id("profile-display-name")
                  .role(Role::Heading)
                  .aria_level(2)
                  .min_w_0()
                  .font_weight(FontWeight::SEMIBOLD)
                  .text_size(px(38.))
                  .line_height(px(39.9))
                  .pb(px(2.))
                  .text_color(if name.is_empty() && username.is_empty() {
                    c.tertiary
                  } else {
                    c.primary
                  })
                  .truncate()
                  .child(title.to_owned()),
              )
              .when(
                matches!(self.social.friendship, Some(Friendship::Friends)) && !self.local,
                |row| {
                  row.child(
                    div()
                      .size(px(25.))
                      .rounded(px(7.))
                      .bg(rgba(0x34d3991f))
                      .flex_shrink_0()
                      .flex()
                      .items_center()
                      .justify_center()
                      .child(svg().data(SOCIAL).size(px(17.)).text_color(rgb(0x34d399))),
                  )
                },
              ),
          )
          .when(!username.is_empty(), |row| {
            row.child(
              div()
                .min_w_0()
                .text_color(c.secondary)
                .text_size(px(15.))
                .line_height(px(18.))
                .truncate()
                .child(format!("@{username}")),
            )
          }),
      );

    let bio = shown.bio.trim();
    let body = (!bio.is_empty()).then(|| {
      let text: SharedString = bio.to_owned().into();
      let clamped = measure(text.clone(), left_width, 13., c.secondary, window) > 2;
      div()
        .relative()
        .min_w_0()
        .text_color(c.secondary)
        .text_size(px(13.))
        .line_height(px(18.))
        .font_weight(FontWeight::MEDIUM)
        .child(div().line_clamp(2).child(text))
        .when(clamped, |body| {
          body.child(
            div()
              .id("profile-bio-toggle")
              .role(Role::Button)
              .aria_label("Read more about this profile")
              .absolute()
              .right_0()
              .bottom_0()
              .h(px(18.))
              .pl(px(36.))
              .tab_index(0)
              .cursor_pointer()
              .bg(linear_gradient(
                90.,
                linear_color_stop(Rgba { a: 0., ..c.surface }, 0.),
                linear_color_stop(c.surface, 0.64),
              ))
              .font_weight(FontWeight::SEMIBOLD)
              .text_color(c.secondary)
              .hover(move |style| style.text_color(c.primary))
              .child(
                div()
                  .flex()
                  .gap(px(3.))
                  .child(div().text_color(c.tertiary).child("…"))
                  .child("more"),
              )
              .on_click(cx.listener(|view, _, window, cx| view.open_bio(window, cx))),
          )
        })
    });

    div()
      .w_full()
      .min_w_0()
      .flex()
      .gap(px(24.))
      .when(bio.is_empty(), |row| row.items_center())
      .when(!bio.is_empty(), |row| row.items_start())
      .child(
        div()
          .flex()
          .flex_1()
          .min_w_0()
          .flex_col()
          .gap(px(12.))
          .child(person)
          .children(body),
      )
      .child(actions.0)
  }

  fn profile_actions(
    &self,
    width: Pixels,
    c: Ink,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> (Div, Pixels) {
    let social = &self.social;
    let has_friends = social.friends_count > 0;
    let has_social_link = social.discord.is_some();
    let compact_share =
      width < px(660.) || (has_friends && (has_social_link || social.friendship.is_some()));
    let compact_friend = has_friends && has_social_link;
    let share = pill("share-profile", "Share", SHARE, compact_share, c);
    let share = if let Some(link) = social.share_url.clone() {
      share
        .tab_index(0)
        .cursor_pointer()
        .hover(move |s| s.bg(c.strong))
        .press_motion(window, cx)
        .on_click(move |_, _, cx| cx.write_to_clipboard(ClipboardItem::new_string(link.clone())))
        .into_any_element()
    } else {
      share.opacity(0.4).a11y_disabled(true).into_any_element()
    };
    let share_width = pill_width("Share", compact_share);
    let edit = (self.can_edit() && self.editor.is_none()).then(|| {
      pill("edit-local-profile", "Edit profile", PENCIL, has_friends, c)
        .tab_index(0)
        .cursor_pointer()
        .hover(move |s| s.bg(c.strong))
        .press_motion(window, cx)
        .on_click(cx.listener(|view, _, window, cx| view.begin_edit(window, cx)))
    });
    let edit_width = if edit.is_some() {
      pill_width("Edit profile", has_friends)
    } else {
      0.
    };
    let links = social.discord.as_ref().map(|handle| {
      let copy = handle.trim_start_matches('@').to_owned();
      let icon = "settings/about-discord.svg";
      div()
        .id("profile-discord")
        .role(Role::Button)
        .aria_label(format!("Copy Discord: {handle}"))
        .tab_index(0)
        .cursor_pointer()
        .h(px(32.))
        .min_w(px(96.))
        .max_w(px(200.))
        .px(px(12.))
        .flex()
        .items_center()
        .justify_center()
        .gap(px(8.))
        .rounded_full()
        .bg(c.fill)
        .text_size(px(14.))
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(c.primary)
        .hover(move |s| s.bg(c.strong))
        .press_motion(window, cx)
        .child(
          svg()
            .path(icon)
            .size(px(15.))
            .flex_shrink_0()
            .text_color(c.primary),
        )
        .child(div().truncate().child(handle.clone()))
        .on_click(move |_, _, cx| cx.write_to_clipboard(ClipboardItem::new_string(copy.clone())))
    });
    let visit = (!self.local).then_some(social.friendship).flatten();
    let friend_width = visit.map_or(0., |state| {
      let full = match state {
        Friendship::NoneYet => 123.,
        Friendship::Sent => 134.,
        Friendship::Received => 110.,
        Friendship::Friends => 94.,
      };
      (if compact_friend { 32. } else { full })
        + if matches!(state, Friendship::Received) {
          40.
        } else {
          0.
        }
    });
    let friendship = || {
      visit.map(|state| {
      let (label, glyph) = match state {
        Friendship::NoneYet => ("Add friend",PLUS), Friendship::Sent => ("Request sent",CLOCK),
        Friendship::Received => ("Accept",CHECK), Friendship::Friends => ("Friends",SOCIAL),
      };
      // The public preview has no friendship service; never simulate mutations.
      div().flex().gap(px(8.)).child(
        pill("profile-friend",label,glyph,compact_friend,c).a11y_disabled(true)
          .when(matches!(state,Friendship::NoneYet|Friendship::Received), |_| {
            let inverse = if c.primary == rgb(0xffffff) { rgb(0x0a0a0a) } else { rgb(0xf5f5f7) };
            let reversed = Ink{primary:inverse,fill:c.primary,..c};
            pill("profile-friend",label,glyph,compact_friend,reversed).a11y_disabled(true)
          }))
          .when(matches!(state, Friendship::Received), |row| row.child(
            pill("profile-decline","Decline",b"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path d='m4 4 8 8m0-8-8 8' stroke='black' stroke-width='1.5' stroke-linecap='round'/></svg>",true,c).a11y_disabled(true)
          ))
    })
    };
    let row = || div().flex().items_center().justify_end().gap(px(8.));
    let estimated_link_width = social.discord.as_ref().map_or(0., |h| {
      (h.chars().count() as f32 * 7.4 + 47.).clamp(96., 200.) + 8.
    });
    let req_width = if social.incoming > 0 && !has_friends {
      96.
    } else {
      0.
    };
    let width_guess = if has_friends {
      (share_width
        + estimated_link_width
        + edit_width.max(friend_width)
        + if edit_width.max(friend_width) > 0. {
          8.
        } else {
          0.
        })
      .max(55. + social.friends_preview.len().min(4) as f32 * 19.)
    } else {
      (share_width + estimated_link_width)
        .max(edit_width.max(friend_width) + req_width + if req_width > 0. { 8. } else { 0. })
    };
    let mut result = div()
      .min_w_0()
      .max_w(px(444.))
      .flex()
      .flex_shrink_0()
      .flex_col()
      .items_end()
      .gap(px(if has_friends { 10. } else { 8. }))
      .when(has_friends, |node| node.child(roster(social, c)));
    if has_friends {
      result = result.child(
        row()
          .children(links)
          .child(share)
          .children(edit)
          .children(friendship()),
      );
    } else {
      result = result.child(row().children(links).child(share));
      if edit.is_some() || visit.is_some() || social.incoming > 0 {
        result = result.child(
          row()
            .when(social.incoming > 0, |node| {
              node.child(requests(social.incoming))
            })
            .children(edit)
            .children(friendship()),
        );
      }
    }
    (result, px(width_guess))
  }

  fn open_bio(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    if self.bio.open {
      return;
    }
    let focus = self
      .bio
      .focus
      .get_or_insert_with(|| cx.focus_handle())
      .clone();
    self.bio.previous = window.focused(cx);
    self
      .bio
      .clock
      .sample(0., smooth(Duration::from_millis(200)), window, cx);
    self.bio.backdrop.sample(
      0.,
      gpui_base::motion::Transition::new(Duration::from_millis(200)),
      window,
      cx,
    );
    self.bio.scroll.set_offset(Default::default());
    self.bio.open = true;
    focus.focus(window, cx);
    cx.notify();
  }

  pub(crate) fn dismiss_bio(&mut self, window: &mut Window, cx: &mut Context<Self>) -> bool {
    if !self.bio.open {
      return false;
    }
    self.bio.open = false;
    if let Some(previous) = self.bio.previous.take() {
      previous.focus(window, cx);
    } else {
      self.focus.focus(window, cx);
    }
    cx.notify();
    true
  }

  pub(super) fn bio_dialog(&self, window: &mut Window, cx: &mut Context<Self>) -> Option<Deferred> {
    let focus = self.bio.focus.as_ref()?;
    let goal = if self.bio.open { 1. } else { 0. };
    let p = self
      .bio
      .clock
      .sample(goal, smooth(Duration::from_millis(200)), window, cx)
      .value;
    let dim = self
      .bio
      .backdrop
      .sample(
        goal,
        gpui_base::motion::Transition::new(Duration::from_millis(200)),
        window,
        cx,
      )
      .value;
    if !self.bio.open && p <= 0. && dim <= 0. {
      return None;
    }
    let c = ink(self.appearance);
    let shown = self.shown(cx);
    let dark = matches!(
      self.appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    let bg = if dark { c.surface } else { rgb(0xf5f5f7) };
    let body_surface = bg.blend(c.fill);
    let username = shown.username.trim().trim_start_matches('@');
    let title = display_title(&shown.display_name, username);
    let text: SharedString = shown.bio.trim().to_owned().into();
    let viewport = window.viewport_size();
    let w = (viewport.width - px(32.)).min(px(440.)).max(px(0.));
    let text_w = (w - px(68.)).max(px(0.));
    let text_h =
      px((measure(text.clone(), text_w, 13., c.secondary, window).max(1) as f32 * 20.8) + 24.);
    let max_h = (viewport.height * 0.85 - px(98.)).max(px(0.)).min(px(320.));
    let scroll = self.bio.scroll.clone();
    let offset = -scroll.offset().y;
    let top_fade = offset > px(2.);
    let bottom_fade = offset < (text_h - max_h - px(2.)).max(px(0.));
    let fade = |top: bool| {
      div()
        .absolute()
        .left_0()
        .right_0()
        .h(px((f32::from(text_h.min(max_h)) * 0.07).max(1.)))
        .when(top, |band| band.top_0())
        .when(!top, |band| band.bottom_0())
        .bg(linear_gradient(
          if top { 180. } else { 0. },
          linear_color_stop(body_surface, 0.),
          linear_color_stop(
            Rgba {
              a: 0.,
              ..body_surface
            },
            1.,
          ),
        ))
    };
    let close_a = cx.listener(|view, _, window, cx| {
      view.dismiss_bio(window, cx);
    });
    let close_b = cx.listener(|view, _, window, cx| {
      view.dismiss_bio(window, cx);
    });
    let panel = div()
      .id("profile-bio-dialog")
      .relative()
      .role(Role::Dialog)
      .aria_label("Profile bio")
      .w(w * (0.97 + 0.03 * p))
      .top(px(10. * (1. - p)))
      .rounded(px(20.))
      .overflow_hidden()
      .bg(bg)
      .shadow(vec![gpui::BoxShadow {
        color: rgba(0x00000059).into(),
        offset: gpui::point(px(0.), px(24.)),
        blur_radius: px(80.),
        spread_radius: px(0.),
        inset: false,
      }])
      .opacity(p)
      .p(px(20.))
      .flex()
      .flex_col()
      .gap(px(14.))
      .when(self.bio.open, |panel| panel.occlude())
      .child(
        div()
          .flex()
          .items_center()
          .gap(px(12.))
          .pr(px(24.))
          .child(avatar(
            if shown.display_name.trim().is_empty() {
              username
            } else {
              shown.display_name.trim()
            },
            shown.avatar_url.as_deref(),
            44.,
            12.,
            c.avatar,
            c.primary,
          ))
          .child(
            div()
              .min_w_0()
              .flex()
              .flex_col()
              .child(
                div()
                  .text_size(px(19.))
                  .line_height(px(22.8))
                  .font_weight(FontWeight::SEMIBOLD)
                  .text_color(c.primary)
                  .truncate()
                  .child(title.to_owned()),
              )
              .when(!username.is_empty(), |identity| {
                identity.child(
                  div()
                    .truncate()
                    .text_size(px(12.))
                    .line_height(px(16.))
                    .font_weight(FontWeight::MEDIUM)
                    .text_color(c.tertiary)
                    .child(format!("@{username}")),
                )
              }),
          ),
      )
      .child(
        div()
          .relative()
          .max_h(max_h)
          .overflow_hidden()
          .rounded(px(12.))
          .bg(body_surface)
          .child(
            div()
              .id("profile-bio-scroll")
              .max_h(max_h)
              .overflow_y_scroll()
              .track_scroll(&scroll)
              .px(px(14.))
              .py(px(12.))
              .text_size(px(13.))
              .line_height(px(20.8))
              .text_color(c.secondary)
              .on_scroll(cx.listener(|_, _, _, cx| cx.notify()))
              .child(text),
          )
          .when(top_fade, |body| body.child(fade(true)))
          .when(bottom_fade, |body| body.child(fade(false))),
      )
      .child(
        div()
          .id("profile-bio-close")
          .absolute()
          .top(px(10.))
          .right(px(10.))
          .size(px(30.))
          .rounded(px(9.))
          .flex()
          .items_center()
          .justify_center()
          .when(self.bio.open, |button| {
            button
              .role(Role::Button)
              .aria_label("Close")
              .tab_index(0)
              .cursor_pointer()
              .hover(move |style| style.bg(c.fill))
              .on_click(close_b)
          })
          .child(
            svg()
              .path("settings/close.svg")
              .size(px(17.))
              .text_color(c.tertiary),
          ),
      );
    let panel = if self.bio.open {
      panel
        .focus_trap("profile-bio-trap", focus)
        .into_any_element()
    } else {
      panel.into_any_element()
    };
    Some(
      deferred(
        div()
          .absolute()
          .inset_0()
          .flex()
          .items_center()
          .justify_center()
          .child(
            div()
              .absolute()
              .inset_0()
              .bg(Rgba {
                a: 0.4 * dim,
                ..rgb(0)
              })
              .when(self.bio.open, |backdrop| {
                backdrop
                  .occlude()
                  .on_mouse_down(gpui::MouseButton::Left, close_a)
              }),
          )
          .child(panel),
      )
      .with_priority(260),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn reference_identity_fallbacks() {
    assert_eq!(display_title("Ada", "ada"), "Ada");
    assert_eq!(display_title(" ", " @listener "), "listener");
    assert_eq!(display_title("", ""), "No name yet");
    assert_eq!(avatar_initial("éloïse").as_deref(), Some("É"));
  }
  #[test]
  fn local_profile_does_not_fetch_remote_avatars() {
    assert!(avatar_source("").is_none());
    assert!(avatar_source("https://example.invalid/avatar.png").is_none());
    // File URLs need a drive letter on Windows and a Unix path elsewhere.
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("avatar.png");
    let file_url = url::Url::from_file_path(&path).unwrap();
    assert!(avatar_source(file_url.as_str()).is_some());
  }
}
