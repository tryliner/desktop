use std::time::Duration;

use gpui::{
  AnyElement, Context, Div, FontWeight, Pixels, Rgba, Role, SharedString, Window, div,
  linear_color_stop, linear_gradient, prelude::*, px, svg,
};
use gpui_base::{
  input::Input,
  motion::{Spring, spring},
};

use super::Search;
use crate::{
  entities::Collection,
  features::{
    navigation::{Destination, Navigation, NavigationAction},
    search::Filter,
  },
  shared::{
    motion::{Frame, TextSwitch},
    ui::{spinner, thumbnail},
  },
};

const HISTORY_HEADER: Pixels = px(42.);
const HISTORY_ROW: Pixels = px(40.);
const ROW_GAP: Pixels = px(6.);
const LIST_PADDING: Pixels = px(14.);

const FILTER_TABS: [(Filter, &str, &str, f32); 6] = [
  (Filter::All, "All", "navigation/all.svg", 63.94),
  (Filter::Songs, "Songs", "navigation/songs.svg", 87.75),
  (Filter::Artists, "Artists", "navigation/artists.svg", 89.45),
  (Filter::Albums, "Albums", "navigation/albums.svg", 95.5),
  (
    Filter::Playlists,
    "Playlists",
    "navigation/playlists.svg",
    100.11,
  ),
  (Filter::Users, "Users", "navigation/users.svg", 84.81),
];

impl Search {
  pub(super) fn history_height(&self, window: &Window) -> Pixels {
    let count = self.history.items().len();
    window.pixel_snap(HISTORY_HEADER)
      + window.pixel_snap(HISTORY_ROW) * count as f32
      + window.pixel_snap(ROW_GAP) * count.saturating_sub(1) as f32
      + window.pixel_snap(LIST_PADDING)
  }

  pub(super) fn field(
    &self,
    query: &str,
    motion: Frame,
    switch: &TextSwitch,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> impl IntoElement {
    let line_height = px(20.);
    let colors = self.palette;
    let loading = self.debounce.is_some();
    let icon = if loading {
      spinner(
        "search-loading-spinner",
        px(17.),
        1.5,
        colors.secondary,
        window,
        cx,
      )
      .into_any_element()
    } else {
      svg()
        .path("navigation/search-line.svg")
        .size(line_height)
        .text_color(colors.muted)
        .into_any_element()
    };
    let switching = if query.is_empty() {
      switch.lower.opacity > 0.
    } else {
      switch.upper.opacity > 0.
    };
    let animate_text = switching || !self.open || motion.blur > 0.01;
    let line = |text: SharedString, frame: Frame, offset| {
      let frame = Frame {
        blur: frame.blur.max(motion.blur),
        ..frame
      };
      frame
        .label(text)
        .absolute()
        .left(offset)
        .top(px(frame.y))
        .opacity(frame.opacity)
        .whitespace_nowrap()
    };
    // Center the same 20px text slot for the live editor and both moving labels.
    let field = div()
      .relative()
      .w_full()
      .h(line_height)
      .text_size(px(16.))
      .line_height(line_height)
      .when(self.open, |field| {
        field.child(
          div()
            .size_full()
            .opacity(if animate_text { 0. } else { 1. })
            .child(Input::new(&self.input)),
        )
      })
      .when(animate_text && switch.upper.opacity > 0., |field| {
        field.child(line("Search".into(), switch.upper, px(0.)).text_color(colors.muted))
      })
      .when(animate_text && switch.lower.opacity > 0., |field| {
        field.child(line(
          self.last_query.clone(),
          switch.lower,
          self.last_offset,
        ))
      });
    div()
      .size_full()
      .flex()
      .items_center()
      .px(px(18.))
      .gap(px(13.))
      .child(
        div()
          .size(line_height)
          .flex_shrink_0()
          .flex()
          .items_center()
          .justify_center()
          .child(icon),
      )
      .child(
        div()
          .flex_1()
          .min_w_0()
          .h_full()
          .overflow_hidden()
          .flex()
          .items_center()
          .child(field),
      )
      .when(!query.is_empty() || switch.lower.opacity > 0., |bar| {
        bar.child(
          div()
            .id("search-clear")
            .opacity(switch.lower.opacity)
            .role(Role::Button)
            .aria_label("Clear search")
            .size(px(19.))
            .flex_shrink_0()
            .group("clear-search")
            .child(
              svg()
                .path("navigation/clear.svg")
                .size_full()
                .text_color(colors.muted)
                .group_hover("clear-search", move |style| {
                  style.text_color(colors.primary)
                }),
            )
            .when(self.open && !query.is_empty(), |button| {
              button
                .cursor_pointer()
                .tab_index(0)
                .on_click(cx.listener(|view, _, window, cx| view.set_query("", window, cx)))
            }),
        )
      })
  }

  pub(super) fn history_panel(
    &self,
    height: Pixels,
    full_height: Pixels,
    motion: Frame,
    cx: &Context<Self>,
  ) -> Div {
    let offset = -self.history_scroll.offset().y;
    let fade = |angle| {
      let color = self.palette.background;
      div()
        .absolute()
        .left_0()
        .right_0()
        .h(height * 0.07)
        .bg(linear_gradient(
          angle,
          linear_color_stop(Rgba { a: 0., ..color }, 0.),
          linear_color_stop(color, 1.),
        ))
    };
    div()
      .size_full()
      .child(self.recent(motion, cx))
      .when(offset > px(1.), |panel| panel.child(fade(0.).top_0()))
      .when(offset + height < full_height - px(1.), |panel| {
        panel.child(fade(180.).bottom_0())
      })
  }

  fn recent(&self, motion: Frame, cx: &Context<Self>) -> AnyElement {
    let colors = self.palette;
    div()
      .id("search-history")
      .track_scroll(&self.history_scroll)
      .size_full()
      .overflow_y_scroll()
      .px(LIST_PADDING)
      .pb(LIST_PADDING)
      .child(
        div()
          .flex()
          .items_center()
          .justify_between()
          .px(px(6.))
          .h(HISTORY_HEADER)
          .pt(px(2.))
          .child(
            motion
              .label("Recent searches")
              .text_size(px(13.))
              .font_weight(FontWeight::MEDIUM)
              .line_height(px(20.))
              .text_color(colors.secondary),
          )
          .child(
            div()
              .id("clear-history")
              .role(Role::Button)
              .aria_label("Clear")
              .text_size(px(12.))
              .line_height(px(20.))
              .text_color(colors.muted)
              .hover(move |style| style.text_color(colors.primary))
              .when(self.open, |button| {
                button
                  .cursor_pointer()
                  .tab_index(0)
                  .on_click(cx.listener(|view, _, _, cx| {
                    view.history.clear();
                    cx.notify();
                  }))
              })
              .child(motion.label("Clear")),
          ),
      )
      .child(
        div().flex().flex_col().gap(ROW_GAP).children(
          self
            .history
            .items()
            .iter()
            .enumerate()
            .map(|(index, query)| self.history_row(index, query, cx)),
        ),
      )
      .into_any_element()
  }

  fn history_row(&self, index: usize, query: &str, cx: &Context<Self>) -> impl IntoElement {
    let colors = self.palette;
    let selected = query.to_owned();
    let removed = query.to_owned();
    div()
      .id(("query", index))
      .group("history-row")
      .flex()
      .items_center()
      .rounded(px(8.))
      .h(HISTORY_ROW)
      .flex_shrink_0()
      .hover(move |style| style.bg(colors.highlight))
      .child(
        div()
          .id(("recall", index))
          .role(Role::Button)
          .aria_label(query.to_owned())
          .flex()
          .items_center()
          .flex_1()
          .h_full()
          .min_w_0()
          .pl(px(12.))
          .gap(px(12.))
          .when(self.open, |row| {
            row
              .cursor_pointer()
              .tab_index(0)
              .on_click(cx.listener(move |view, _, window, cx| {
                view.history.submit(&selected);
                view.set_query(&selected, window, cx);
              }))
          })
          .child(
            svg()
              .path("navigation/search-line.svg")
              .size(px(18.))
              .flex_shrink_0()
              .text_color(colors.muted)
              .group_hover("history-row", move |style| style.text_color(colors.primary)),
          )
          .child(
            div()
              .min_w_0()
              .truncate()
              .text_size(px(14.5))
              .line_height(px(20.))
              .child(query.to_owned()),
          ),
      )
      .child(
        div()
          .id(("remove", index))
          .role(Role::Button)
          .aria_label("Remove")
          .size(px(28.))
          .flex()
          .items_center()
          .justify_center()
          .when(self.open, |button| {
            button
              .cursor_pointer()
              .tab_index(0)
              .on_click(cx.listener(move |view, _, _, cx| {
                view.history.remove(&removed);
                cx.notify();
              }))
          })
          .child(
            svg()
              .path("navigation/remove.svg")
              .size(px(16.))
              .text_color(colors.muted)
              .group_hover("history-row", move |style| style.text_color(colors.primary)),
          ),
      )
  }

  pub(super) fn results(
    &self,
    query: &str,
    motion: Frame,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> AnyElement {
    let colors = self.palette;
    let mut list = div()
      .size_full()
      .flex()
      .flex_col()
      .child(self.filters(motion, window, cx));
    if query.encode_utf16().count() < 2 || self.debounce.is_some() {
      return list.into_any_element();
    }
    let mut matches = self.local_matches(query).peekable();
    if matches.peek().is_none() {
      list = list.child(
        div()
          .flex_1()
          .flex()
          .flex_col()
          .items_center()
          .justify_center()
          .gap(px(6.))
          .child(
            motion
              .label("No results found")
              .line_height(px(21.))
              .text_size(px(14.))
              .font_weight(FontWeight::MEDIUM),
          )
          .child(
            motion
              .label("Try another search term.")
              .line_height(px(18.))
              .text_size(px(12.))
              .text_color(colors.muted),
          ),
      );
    } else {
      list = list.child(
        div()
          .id("search-results")
          .flex_1()
          .min_h_0()
          .overflow_y_scroll()
          .px(LIST_PADDING)
          .pt(px(8.))
          .pb(LIST_PADDING)
          .flex()
          .flex_col()
          .gap(ROW_GAP)
          .children(matches.map(|kind| self.result_row(kind, motion, cx))),
      );
    }
    list.into_any_element()
  }

  fn result_row(&self, kind: Collection, motion: Frame, cx: &Context<Self>) -> impl IntoElement {
    let colors = self.palette;
    div()
      .id(kind.title())
      .role(Role::Button)
      .aria_label(kind.title())
      .flex()
      .items_center()
      .gap(px(12.))
      .h(px(64.))
      .px(px(8.))
      .rounded(px(12.))
      .hover(move |style| style.bg(colors.highlight))
      .when(self.open, |row| {
        row
          .tab_index(0)
          .cursor_pointer()
          .on_click(cx.listener(move |view, _, _, cx| {
            view.history.submit(&view.input.read(cx).value());
            Navigation::send(
              &view.navigation,
              NavigationAction::Open(Destination::Collection(kind)),
              cx,
            );
          }))
      })
      .child(
        thumbnail(kind.cover().asset, px(48.))
          .size(px(48.))
          .rounded(px(8.)),
      )
      .child(
        div()
          .flex()
          .flex_col()
          .child(
            motion
              .label(kind.title())
              .text_size(px(15.))
              .line_height(px(22.))
              .font_weight(FontWeight::MEDIUM),
          )
          .child(
            motion
              .label("0 tracks")
              .text_size(px(13.))
              .line_height(px(18.))
              .text_color(colors.secondary),
          ),
      )
  }

  fn filters(
    &self,
    motion: Frame,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> impl IntoElement {
    let colors = self.palette;
    // GPUI snaps each flex item separately. Sum those same widths for the indicator.
    let widths = FILTER_TABS.map(|(_, _, _, width)| window.pixel_snap(px(width)));
    let gap = window.pixel_snap(px(6.));
    let height = px(30.);
    let index = FILTER_TABS
      .iter()
      .position(|(filter, _, _, _)| *filter == self.filter)
      .unwrap();
    let offset = widths[..index].iter().fold(px(0.), |x, w| x + *w + gap);
    let policy = Spring::new(Duration::from_millis(296))
      .with_damping(0.825)
      .with_epsilon(0.25);
    let left = spring("filter-left", offset, policy, window, cx);
    let width = spring("filter-width", widths[index], policy, window, cx);
    div()
      .id("search-filters")
      .overflow_x_scroll()
      .flex_shrink_0()
      .px(LIST_PADDING)
      .pt(px(12.))
      .pb(px(6.))
      .child(
        div()
          .relative()
          .flex()
          .gap(gap)
          .child(
            div()
              .absolute()
              .left(left)
              .top_0()
              .w(width)
              .h(height)
              .rounded(px(12.))
              .bg(colors.highlight),
          )
          .children(FILTER_TABS.into_iter().zip(widths).map(|(spec, width)| {
            let (filter, label, icon, _) = spec;
            let selected = self.filter == filter;
            div()
              .id(label)
              .group("filter")
              .role(Role::Button)
              .aria_label(label)
              .aria_selected(selected)
              .flex()
              .flex_shrink_0()
              .items_center()
              .gap(px(7.))
              .w(width)
              .h(height)
              .justify_center()
              .rounded(px(12.))
              .text_size(px(13.5))
              .line_height(px(16.))
              .when(!selected, |tab| {
                tab
                  .text_color(colors.secondary)
                  .hover(move |style| style.text_color(colors.primary).bg(colors.highlight))
              })
              .when(self.open, |tab| {
                tab
                  .cursor_pointer()
                  .tab_index(0)
                  .on_click(cx.listener(move |view, _, _, cx| {
                    if view.filter != filter {
                      view.filter = filter;
                      view.query_changed(cx);
                    }
                  }))
              })
              .child(
                svg()
                  .path(icon)
                  .size(px(16.))
                  .flex_shrink_0()
                  .text_color(if selected {
                    colors.primary
                  } else {
                    colors.secondary
                  })
                  .group_hover("filter", move |style| style.text_color(colors.primary)),
              )
              .child(motion.label(label).whitespace_nowrap())
          })),
      )
  }
}
