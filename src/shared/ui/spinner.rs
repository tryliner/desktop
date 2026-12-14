use std::{f32::consts, time::Duration};

use gpui::{
  App, ElementId, IntoElement, PathBuilder, Pixels, Rgba, Styled, Window, canvas, point, px,
};
use gpui_base::motion::Easing;

use crate::shared::motion::repeat_progress;

/// Vector 270° loading ring painted with `PathBuilder` rather than a rotated
/// monochrome SVG sprite, avoiding atlas-edge bilinear bleeding during spin.
pub fn spinner(
  id: impl Into<ElementId>,
  size: Pixels,
  stroke: f32,
  color: Rgba,
  window: &mut Window,
  cx: &mut App,
) -> impl IntoElement {
  let phase = repeat_progress(id, Duration::from_secs(1), Easing::Linear, window, cx);
  let angle = phase * consts::TAU;
  canvas(
    |_, _, _| (),
    move |bounds, (), window, _| {
      let diameter = f32::from(bounds.size.width.min(bounds.size.height));
      let radius = ((diameter - stroke) / 2.).max(0.5);
      let center = bounds.center();
      let start = angle - consts::FRAC_PI_4;
      let end = start + 1.5 * consts::PI;
      let at = |theta: f32| {
        point(
          center.x + px(radius * theta.cos()),
          center.y + px(radius * theta.sin()),
        )
      };
      let mut builder = PathBuilder::stroke(px(stroke));
      builder.move_to(at(start));
      builder.arc_to(point(px(radius), px(radius)), px(0.), true, true, at(end));
      if let Ok(path) = builder.build() {
        window.paint_path(path, color);
      }
    },
  )
  .size(size)
  .flex_shrink_0()
}
