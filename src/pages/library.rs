use gpui::{Context, Div, Entity, IntoElement, Render, Role, Window, div, img, prelude::*, px};

use crate::{
  features::navigation::{Collection, Destination, Navigation, NavigationAction},
  shared::ui::{FRAME_INSET, SIDEBAR_WIDTH},
};

const PAGE_GUTTER: f32 = 24.;
const GRID_GAP: f32 = 24.;
const MIN_CARD_WIDTH: f32 = 165.;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Filter {
  All,
  Playlists,
  Albums,
  Artists,
}

impl Filter {
  const ALL: [Self; 4] = [Self::All, Self::Playlists, Self::Albums, Self::Artists];

  fn label(self) -> &'static str {
    match self {
      Self::All => "All",
      Self::Playlists => "Playlists",
      Self::Albums => "Albums",
      Self::Artists => "Artists",
    }
  }
}

pub struct LibraryPage {
  navigation: Entity<Navigation>,
  filter: Filter,
}

impl LibraryPage {
  pub fn new(navigation: Entity<Navigation>) -> Self {
    Self {
      navigation,
      filter: Filter::All,
    }
  }
}

impl Render for LibraryPage {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    let grid_width =
      f32::from(window.viewport_size().width) - 3. * FRAME_INSET - SIDEBAR_WIDTH - 2. * PAGE_GUTTER;
    let columns = ((grid_width + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP))
      .floor()
      .max(1.) as u16;
    let tabs = div()
      .flex()
      .gap(px(8.))
      .children(Filter::ALL.into_iter().map(|filter| {
        let selected = self.filter == filter;
        div()
          .id(filter.label())
          .role(Role::Button)
          .aria_selected(selected)
          .tab_index(0)
          .cursor_pointer()
          .rounded(px(8.))
          .h(px(32.))
          .px(px(15.))
          .flex()
          .items_center()
          .text_size(px(13.))
          .when(selected, |tab| {
            tab.bg(gpui::rgb(0xf5f5f7)).text_color(gpui::rgb(0x18181b))
          })
          .when(!selected, |tab| {
            tab
              .bg(gpui::rgba(0x88888828))
              .hover(|style| style.bg(gpui::rgba(0x88888848)))
          })
          .focus_visible(|style| style.border_1().border_color(gpui::rgb(0x888888)))
          .child(filter.label())
          .on_click(cx.listener(move |view, _, _, cx| {
            view.filter = filter;
            cx.notify();
          }))
      }));

    let cards =
      div()
        .grid()
        .grid_cols(columns)
        .gap(px(GRID_GAP))
        .children(Collection::ALL.into_iter().map(|kind| {
          let navigation = self.navigation.clone();
          div()
            .id(kind.cover())
            .role(Role::Button)
            .aria_label(kind.title())
            .tab_index(0)
            .cursor_pointer()
            .flex()
            .flex_col()
            .gap(px(8.))
            .focus_visible(|style| style.border_1().border_color(gpui::rgb(0x888888)))
            .child(
              div().relative().w_full().aspect_ratio(1.).child(
                img(kind.cover())
                  .absolute()
                  .inset_0()
                  .size_full()
                  .rounded(px(9.)),
              ),
            )
            .child(
              div()
                .flex()
                .flex_col()
                .child(
                  div()
                    .text_size(px(14.))
                    .line_height(px(20.))
                    .font_weight(gpui::FontWeight::MEDIUM)
                    .child(kind.title()),
                )
                .child(
                  div()
                    .text_size(px(13.))
                    .line_height(px(18.))
                    .opacity(0.55)
                    .child("0 songs"),
                ),
            )
            .on_click(move |_, _, cx| {
              Navigation::send(
                &navigation,
                NavigationAction::Open(Destination::Collection(kind)),
                cx,
              )
            })
        }));

    div()
      .id("library-page")
      .size_full()
      .overflow_y_scroll()
      .flex()
      .flex_col()
      .p(px(PAGE_GUTTER))
      .gap(px(24.))
      .child(tabs)
      .map(|page| match self.filter {
        Filter::All | Filter::Playlists => page.child(cards),
        Filter::Albums => page.child(empty("No saved albums")),
        Filter::Artists => page.child(empty("No saved artists")),
      })
  }
}

pub fn collection(kind: Collection) -> impl IntoElement {
  div()
    .size_full()
    .flex()
    .flex_col()
    .gap(px(24.))
    .p(px(24.))
    .child(
      div()
        .flex()
        .items_end()
        .gap(px(24.))
        .child(img(kind.cover()).size(px(120.)).rounded(px(10.)))
        .child(div().text_xl().child(kind.title())),
    )
    .child(empty("No songs"))
}

fn empty(label: &'static str) -> Div {
  div()
    .w_full()
    .py(px(36.))
    .text_center()
    .opacity(0.6)
    .child(label)
}
