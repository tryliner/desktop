use gpui::{Bounds, Pixels, Size, point, px, size};

pub const DEFAULT_SIZE: Size<Pixels> = Size {
  width: px(1200.),
  height: px(780.),
};
pub const MIN_SIZE: Size<Pixels> = Size {
  width: px(1100.),
  height: px(705.),
};

pub fn minimum_for(area: Bounds<Pixels>) -> Size<Pixels> {
  size(
    MIN_SIZE.width.min(area.size.width),
    MIN_SIZE.height.min(area.size.height),
  )
}

pub fn fit(bounds: Bounds<Pixels>, area: Bounds<Pixels>) -> Bounds<Pixels> {
  let min = minimum_for(area);
  let width = bounds.size.width.clamp(min.width, area.size.width);
  let height = bounds.size.height.clamp(min.height, area.size.height);
  Bounds::new(
    point(
      bounds.origin.x.clamp(area.left(), area.right() - width),
      bounds.origin.y.clamp(area.top(), area.bottom() - height),
    ),
    size(width, height),
  )
}

pub fn centered(window_size: Size<Pixels>, area: Bounds<Pixels>) -> Bounds<Pixels> {
  fit(
    Bounds::new(
      area.center() - point(window_size.width, window_size.height) / 2.,
      window_size,
    ),
    area,
  )
}

pub fn overlap(bounds: Bounds<Pixels>, area: Bounds<Pixels>) -> f32 {
  let overlap = bounds.intersect(&area).size;
  if overlap.width < px(64.) || overlap.height < px(64.) {
    return 0.;
  }
  f32::from(overlap.width) * f32::from(overlap.height)
}

#[cfg(test)]
mod tests {
  use super::*;

  fn rect(x: f32, y: f32, w: f32, h: f32) -> Bounds<Pixels> {
    Bounds::new(point(px(x), px(y)), size(px(w), px(h)))
  }

  #[test]
  fn clamps_a_saved_window_to_its_visible_work_area() {
    assert_eq!(
      fit(rect(-70., 30., 1150., 730.), rect(0., 40., 1920., 1040.)),
      rect(0., 40., 1150., 730.),
    );
  }

  #[test]
  fn default_and_minimum_fit_a_small_display() {
    let area = rect(0., 0., 1024., 680.);
    assert_eq!(centered(DEFAULT_SIZE, area), area);
    assert_eq!(minimum_for(area), area.size);
  }

  #[test]
  fn ignores_a_sliver_on_another_monitor() {
    assert_eq!(
      overlap(rect(1858., 50., 1200., 780.), rect(0., 0., 1920., 1080.)),
      0.
    );
  }
}
