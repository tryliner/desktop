use gpui::{
  CursorStyle, Decorations, Div, MouseButton, ResizeEdge, Window, WindowControlArea, div,
  prelude::*, px,
};

use super::controls::toggle_maximized;

pub fn drag_region(window: &Window) -> Div {
  let region = div()
    .absolute()
    .top_0()
    .left(px(76.))
    .right(px(104.))
    .bottom_0();
  if window.is_fullscreen() {
    return region;
  }
  if cfg!(target_os = "windows") {
    return region.window_control_area(WindowControlArea::Drag);
  }
  region
    .on_mouse_down(MouseButton::Left, |event, window, _| {
      if event.click_count == 2 {
        toggle_maximized(window);
      } else if event.click_count == 1 {
        window.start_window_move();
      }
    })
    .on_mouse_down(MouseButton::Right, |event, window, _| {
      if window.window_controls().window_menu {
        window.show_window_menu(event.position);
      }
    })
}

pub fn resize_handles(window: &Window, custom_titlebar: bool) -> impl Iterator<Item = Div> {
  use CursorStyle::{ResizeLeftRight, ResizeUpDown, ResizeUpLeftDownRight, ResizeUpRightDownLeft};
  use ResizeEdge::*;

  let tiling = (cfg!(target_os = "linux")
    && custom_titlebar
    && !window.is_maximized()
    && !window.is_fullscreen())
  .then(|| match window.window_decorations() {
    Decorations::Client { tiling } => tiling,
    Decorations::Server => Default::default(),
  });
  let edge = px(6.);
  let corner = px(12.);
  let handle = || div().absolute();
  [
    (
      Top,
      ResizeUpDown,
      handle().top_0().left(corner).right(corner).h(edge),
    ),
    (
      Bottom,
      ResizeUpDown,
      handle().bottom_0().left(corner).right(corner).h(edge),
    ),
    (
      Left,
      ResizeLeftRight,
      handle().left_0().top(corner).bottom(corner).w(edge),
    ),
    (
      Right,
      ResizeLeftRight,
      handle().right_0().top(corner).bottom(corner).w(edge),
    ),
    (
      TopLeft,
      ResizeUpLeftDownRight,
      handle().left_0().top_0().size(corner),
    ),
    (
      TopRight,
      ResizeUpRightDownLeft,
      handle().right_0().top_0().size(corner),
    ),
    (
      BottomLeft,
      ResizeUpRightDownLeft,
      handle().left_0().bottom_0().size(corner),
    ),
    (
      BottomRight,
      ResizeUpLeftDownRight,
      handle().right_0().bottom_0().size(corner),
    ),
  ]
  .into_iter()
  .filter_map(move |(edge, cursor, handle)| {
    let tiling = tiling?;
    let tiled = match edge {
      Top => tiling.top,
      Bottom => tiling.bottom,
      Left => tiling.left,
      Right => tiling.right,
      TopLeft => tiling.top || tiling.left,
      TopRight => tiling.top || tiling.right,
      BottomLeft => tiling.bottom || tiling.left,
      BottomRight => tiling.bottom || tiling.right,
    };
    (!tiled).then(|| {
      handle
        .cursor(cursor)
        .occlude()
        .on_mouse_down(MouseButton::Left, move |_, window, cx| {
          window.start_window_resize(edge);
          cx.stop_propagation();
        })
    })
  })
}
