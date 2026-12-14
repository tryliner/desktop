use std::time::Duration;

use gpui::{
  Context, Div, FontWeight, Rgba, Role, TimedTransformation, Transformation, Window, div,
  linear_color_stop, linear_gradient, prelude::*, px, rgb, svg,
};
use gpui_base::motion::transition;

use super::{Screen, Settings};
use crate::{
  features::storage::{Category, GB, SignOut, format_bytes},
  shared::motion::{ControlMotion, SMOOTH_EASE, repeat_progress, smooth, tween_number},
};

const LIKED: &str = "downloads liked songs download automatically";
const SHARED: &str = "downloads kept from earlier sign-ins";
const IMPORTED: &str = "downloads imported files audio local";
const DOWNLOAD_LIMIT: &str = "space for downloads limit";
const SIGN_OUT: &str = "downloads when you sign out remove keep ask";
const CACHE: &str = "cache songs, lyrics and artwork saved while you listen. liner gets them again when needed. clear";
const CACHE_LIMIT: &str = "maximum cache size limit";
const LOCATION: &str = "storage location folder where cached and downloaded songs are kept.";
const SHOW_CACHED: &str =
  "show cached songs in library when off, they appear only in offline mode.";

pub(super) fn matches_query(query: &str) -> bool {
  [
    LIKED,
    SHARED,
    IMPORTED,
    DOWNLOAD_LIMIT,
    SIGN_OUT,
    CACHE,
    CACHE_LIMIT,
    LOCATION,
    SHOW_CACHED,
  ]
  .iter()
  .any(|keywords| keywords.contains(query))
}

fn songs(count: usize) -> String {
  format!("{count} {}", if count == 1 { "song" } else { "songs" })
}

impl Settings {
  fn summary(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let stats = self.overview;
    let total = stats.total();
    let tweened_total = tween_number("storage-total", total as f32, window, cx)
      .max(0.)
      .round() as u64;
    let size = format_bytes(tweened_total);
    let (value, unit) = size.split_once(' ').unwrap();

    let music = stats.music();
    let cache = stats.cache.bytes;
    let share = |bytes: u64| {
      if total > 0 && bytes > 0 {
        (bytes as f32 / total as f32).max(0.015)
      } else {
        0.
      }
    };
    let parts = [
      ("music", music, "Your music", c.primary),
      (
        "cache",
        cache,
        "Cache",
        Rgba {
          a: 0.27,
          ..c.primary
        },
      ),
    ];
    let bar_policy = smooth(Duration::from_millis(700));
    let bar_segments: Vec<_> = parts
      .into_iter()
      .map(|(key, bytes, _, color)| {
        let target = share(bytes);
        let grow = transition(
          ("storage-seg", key),
          target * 100.,
          bar_policy.clone(),
          window,
          cx,
        );
        let opacity = transition(
          ("storage-seg-op", key),
          if target > 0. { 1_f32 } else { 0. },
          bar_policy.clone(),
          window,
          cx,
        );
        (grow, opacity, color)
      })
      .collect();

    div()
      .flex()
      .flex_col()
      .px(px(2.))
      .pt(px(4.))
      .flex_shrink_0()
      .child(
        div()
          .h(px(31.))
          .flex()
          .items_baseline()
          .gap(px(5.))
          .child(
            div()
              .text_size(px(28.))
              .line_height(px(28.))
              .font_weight(FontWeight::SEMIBOLD)
              .child(value.to_owned()),
          )
          .child(
            div()
              .text_size(px(15.))
              .text_color(c.muted)
              .child(unit.to_owned()),
          )
          .child(div().flex_1())
          .when_some(stats.free, |row, free| {
            let label = if free >= GB {
              format!("{} GB", (free as f64 / GB as f64).round())
            } else {
              format_bytes(free)
            };
            row.child(
              div()
                .text_color(if free < 2 * GB {
                  rgb(0xf59e0b)
                } else {
                  c.muted
                })
                .child(format!("{label} free")),
            )
          }),
      )
      .child(
        div()
          .mt(px(14.))
          .h(px(8.))
          .flex()
          .gap(px(3.))
          .rounded_full()
          .when(total == 0, |bar| bar.bg(c.fill))
          .when(total > 0, |bar| {
            bar.children(
              bar_segments
                .into_iter()
                .filter(|(grow, opacity, _)| *grow > 0.01 && *opacity > 0.01)
                .map(|(grow, opacity, color)| {
                  div()
                    .h_full()
                    .rounded_full()
                    .bg(color)
                    .opacity(opacity.clamp(0., 1.))
                    .flex_basis(px(0.))
                    .flex_grow(grow.max(0.))
                }),
            )
          }),
      )
      .child(
        div()
          .mt(px(12.))
          .h(px(19.))
          .flex()
          .items_center()
          .gap(px(20.))
          .text_color(c.muted)
          .children(parts.into_iter().map(|(_, bytes, label, color)| {
            div()
              .flex()
              .items_center()
              .gap(px(7.))
              .child(div().size(px(7.)).rounded_full().bg(color))
              .child(format!("{label} {}", format_bytes(bytes)))
          })),
      )
  }

  fn section(
    &self,
    title: &'static str,
    rows: Vec<Div>,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    div()
      .flex_shrink_0()
      .flex()
      .flex_col()
      .child(
        div()
          .flex()
          .items_center()
          .justify_between()
          .px(px(2.))
          .h(px(28.))
          .mb(px(8.))
          .child(
            div()
              .text_size(px(14.))
              .font_weight(FontWeight::SEMIBOLD)
              .child(title),
          )
          .child(
            div()
              .mr(px(4.))
              .child(self.folder_button(title == "Cache", window, cx)),
          ),
      )
      .child(
        div()
          .flex()
          .flex_col()
          .py(px(4.))
          .bg(self.colors.fill)
          .rounded(px(12.))
          .children(rows),
      )
  }

  pub(super) fn storage(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let store = match &self.store {
      Ok(s) => s,
      Err(e) => {
        return div()
          .p(px(20.))
          .child(format!("Unable to read storage settings. {e}"));
      }
    };
    let p = store.prefs();
    let stats = self.overview;
    let c = self.colors;
    let mut downloads = Vec::new();
    let mut cache = Vec::new();
    let show =
      |label: &str| query.is_empty() || query == "cache & storage" || label.contains(query);
    if show(LIKED) {
      let desc = if p.download_likes {
        format!("{} · new likes download too", songs(stats.liked.count))
      } else {
        "Downloading is off".into()
      };
      let control = div()
        .flex()
        .items_center()
        .gap(px(12.))
        .child(self.size_action(Category::Liked, stats.liked, window, cx))
        .child(self.toggle(true, p.download_likes, window, cx));
      downloads.push(self.row(
        "Liked songs",
        desc,
        Some("settings/heart.svg"),
        control,
        window,
        cx,
      ));
    }
    if stats.shared.count > 0 && show(SHARED) {
      downloads.push(self.row(
        "Kept from earlier sign-ins",
        format!(
          "{} · reused when an account likes them",
          songs(stats.shared.count)
        ),
        Some("settings/storage.svg"),
        self.size_action(Category::Shared, stats.shared, window, cx),
        window,
        cx,
      ));
    }
    if show(IMPORTED) {
      let desc = if stats.imported.count > 0 {
        format!(
          "{} · originals stay where they are",
          songs(stats.imported.count)
        )
      } else {
        "Audio files you import appear here".into()
      };
      downloads.push(self.row(
        "Imported files",
        desc,
        Some("settings/local.svg"),
        self.size_action(Category::Imported, stats.imported, window, cx),
        window,
        cx,
      ));
    }
    if show(DOWNLOAD_LIMIT) {
      let desc = if p.download_limit > 0 {
        format!(
          "About {} songs. Downloading pauses when full.",
          stats.songs(p.download_limit)
        )
      } else {
        "Downloads continue until your disk is full".into()
      };
      downloads.push(self.row(
        "Space for downloads",
        desc,
        None,
        self.limits(true, p, window, cx),
        window,
        cx,
      ));
    }
    if show(SIGN_OUT) {
      let desc = match p.on_sign_out {
        SignOut::Ask => "Liner asks each time you sign out.",
        SignOut::Remove => "Downloaded songs are removed when you sign out.",
        SignOut::Keep => "Songs stay for the next sign-in. Any account reuses the ones it likes.",
      };
      downloads.push(self.row(
        "Downloads when you sign out",
        desc.into(),
        None,
        self.sign_out(p.on_sign_out, window, cx),
        window,
        cx,
      ));
    }
    if show(CACHE) {
      cache.push(self.row(
        "Songs, lyrics and artwork",
        "Saved while you listen. Liner gets them again when needed.".into(),
        None,
        self.size_action(Category::Cache, stats.cache, window, cx),
        window,
        cx,
      ));
    }
    if show(CACHE_LIMIT) {
      let desc = if p.cache_limit > 0 {
        format!(
          "About {} songs. Oldest are removed first.",
          stats.songs(p.cache_limit)
        )
      } else {
        "Grows until you clear it".into()
      };
      cache.push(self.row(
        "Maximum cache size",
        desc,
        None,
        self.limits(false, p, window, cx),
        window,
        cx,
      ));
    }
    if show(LOCATION) {
      let desc = if store.custom() {
        store.root().display().to_string()
      } else {
        "Where cached and downloaded songs are kept.".into()
      };
      cache.push(self.row(
        "Storage location",
        desc,
        None,
        self.location(window, cx),
        window,
        cx,
      ));
    }
    if show(SHOW_CACHED) {
      cache.push(self.row(
        "Show cached songs in library",
        "When off, they appear only in offline mode.".into(),
        None,
        self.toggle(false, p.show_cached, window, cx),
        window,
        cx,
      ));
    }

    let empty = downloads.is_empty() && cache.is_empty();
    let content = div()
      .flex()
      .flex_col()
      .w_full()
      .gap(px(18.))
      .px(px(20.))
      .pt(px(10.))
      .pb(px(24.))
      .when(query.is_empty(), |list| {
        list.child(self.summary(window, cx))
      })
      .when(!downloads.is_empty(), |list| {
        list.child(self.section("Downloads", downloads, window, cx))
      })
      .when(!cache.is_empty(), |list| {
        list.child(self.section("Cache", cache, window, cx))
      })
      .when(empty, |list| {
        list.child(div().text_color(c.muted).child("No results found"))
      });
    let offset = -self.scroll.handle.offset().y;
    let fade = |angle| {
      div()
        .absolute()
        .left_0()
        .right_0()
        .h(px(36.))
        .bg(linear_gradient(
          angle,
          linear_color_stop(Rgba { a: 0., ..c.surface }, 0.),
          linear_color_stop(c.surface, 1.),
        ))
    };
    div()
      .relative()
      .flex_1()
      .min_h_0()
      .child(
        div()
          .id("storage-scroll")
          .size_full()
          .map(|list| self.bind_body_scroll(list, cx.entity_id()))
          .child(content),
      )
      .when(offset > px(1.), |panel| panel.child(fade(0.).top_0()))
      .when(
        offset + px(1.) < self.scroll.handle.max_offset().y,
        |panel| panel.child(fade(180.).bottom_0().rounded_bl(px(8.)).rounded_br(px(14.))),
      )
  }

  pub(super) fn status(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let (title, description) = match &self.screen {
      Screen::Move(path) => {
        let destination = self.store.as_ref().unwrap().destination(path.as_ref());
        (
          if path.is_some() {
            "Move storage?"
          } else {
            "Use default storage?"
          }
          .to_string(),
          format!(
            "Move {} of Liner media to {}?",
            format_bytes(self.overview.total()),
            destination.display()
          ),
        )
      }
      Screen::Error(message) => ("Storage unavailable".into(), message.clone()),
      Screen::Done(title, desc) => (title.clone(), desc.clone()),
      Screen::Choosing => (
        "Choose a folder".into(),
        "Select a location in the system dialog.".into(),
      ),
      Screen::Working(title) => (
        title.to_string(),
        "Keep Liner open until this finishes.".into(),
      ),
      Screen::Main => unreachable!(),
    };
    let button = |label: &'static str| {
      div()
        .id(label)
        .when(!self.passive_body, |element| element.role(Role::Button))
        .when(!self.passive_body, |element| element.aria_label(label))
        .when(!self.passive_body, |element| element.tab_index(0))
        .when(!self.passive_body, |element| element.cursor_pointer())
        .rounded(px(10.))
        .bg(c.fill)
        .min_w(px(120.))
        .h(px(36.))
        .flex()
        .items_center()
        .justify_center()
        .child(label)
    };
    let progress = matches!(self.screen, Screen::Working(_)).then(|| {
      let t = repeat_progress(
        "storage-working-bar",
        Duration::from_millis(1300),
        SMOOTH_EASE,
        window,
        cx,
      );
      let left = -80. + 280. * t;
      div()
        .relative()
        .w(px(200.))
        .h(px(4.))
        .mt(px(20.))
        .rounded_full()
        .overflow_hidden()
        .bg(c.border_alpha)
        .child(
          div()
            .absolute()
            .top_0()
            .bottom_0()
            .left(px(left))
            .w(px(80.))
            .rounded_full()
            .bg(c.primary),
        )
    });

    div()
      .flex_1()
      .min_h_0()
      .flex()
      .flex_col()
      .items_center()
      .justify_center()
      .text_center()
      .child(
        div()
          .size(px(64.))
          .rounded_full()
          .flex()
          .items_center()
          .justify_center()
          .bg(c.border_alpha)
          .text_size(px(30.))
          .line_height(px(36.))
          .child(match self.screen {
            Screen::Working(_) => svg()
              .path("navigation/loading.svg")
              .size(px(30.))
              .text_color(c.primary)
              .when(!cx.reduce_motion(), |icon| {
                icon.with_timed_transformation(TimedTransformation::rotation(
                  Duration::from_secs(1),
                  Transformation::default(),
                ))
              })
              .into_any_element(),
            Screen::Done(..) => div().child("✓").into_any_element(),
            Screen::Error(_) => div().child("!").into_any_element(),
            _ => svg()
              .path("settings/folder.svg")
              .size(px(30.))
              .text_color(c.primary)
              .into_any_element(),
          }),
      )
      .child(
        div()
          .mt(px(16.))
          .text_size(px(18.))
          .font_weight(FontWeight::SEMIBOLD)
          .child(title),
      )
      .child(
        div()
          .max_w(px(440.))
          .mt(px(6.))
          .text_color(c.muted)
          .child(description),
      )
      .when_some(progress, |panel, bar| panel.child(bar))
      .when(
        matches!(
          self.screen,
          Screen::Move(_) | Screen::Done(..) | Screen::Error(_)
        ),
        |panel| {
          let moving = matches!(self.screen, Screen::Move(_));
          panel.child(
            div()
              .flex()
              .gap(px(8.))
              .mt(px(24.))
              .child(
                button(if moving { "Cancel" } else { "Done" })
                  .when(!self.passive_body, |element| {
                    element.pointer_motion(window, cx)
                  })
                  .when(!self.passive_body, |element| {
                    element.on_click(cx.listener(|view, _, _, cx| {
                      view.set_screen(Screen::Main);
                      cx.notify();
                    }))
                  }),
              )
              .when(moving, |actions| {
                actions.child(
                  button("Move")
                    .when(!self.passive_body, |element| {
                      element.pointer_motion(window, cx)
                    })
                    .bg(c.accent_fill)
                    .text_color(c.accent_ink)
                    .when(!self.passive_body, |element| {
                      element.on_click(cx.listener(|view, _, _, cx| {
                        if let Screen::Move(target) = &view.screen {
                          let target = target.clone();
                          view.run(
                            "Moving storage…",
                            move |store| {
                              store.relocate(target)?;
                              Ok(Screen::Done(
                                "Storage moved".into(),
                                store.root().display().to_string(),
                              ))
                            },
                            cx,
                          );
                        }
                      }))
                    }),
                )
              }),
          )
        },
      )
  }
}
