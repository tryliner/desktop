//! A theme wipe in logical window coordinates. GPUI 0.3 clips to rectangles,
//! not paths. Partition a crossing surface into disjoint masks so each
//! rounded edge applies coverage once. No texture copies or extra view tree.
use crate::shared::motion::smooth;
use gpui::{
  AbsoluteLength, App, Background, Bounds, ClickEvent, ContentMask, Corners, Div, Pixels, Point,
  Radians, Refineable, Rgba, SharedString, Size, Transformation, TransformationMatrix, Window,
  WindowAppearance, canvas, fill, linear_color_stop, linear_gradient, point, prelude::*, px, size,
};
use gpui_base::motion::TransitionState;
use std::{cell::RefCell, collections::HashMap, rc::Rc, time::Duration};

const DURATION: Duration = Duration::from_millis(520);

#[derive(Default, Clone)]
pub(super) struct Reveal {
  wave: Option<Wave>,
}

#[derive(Clone)]
struct Wave {
  probes: Rc<RefCell<HashMap<&'static str, Point<Pixels>>>>,
  origin: Point<Pixels>,
  from: WindowAppearance,
  to: WindowAppearance,
  clock: TransitionState<f32>,
}

#[derive(Clone, Copy)]
pub(super) struct Disk {
  from: WindowAppearance,
  to: WindowAppearance,
  origin: Point<Pixels>,
  radius: Pixels,
}

fn farthest(p: Point<Pixels>, viewport: Size<Pixels>) -> Pixels {
  let x = f32::from(p.x.max(viewport.width - p.x));
  let y = f32::from(p.y.max(viewport.height - p.y));
  px(x.hypot(y))
}

fn dark(a: WindowAppearance) -> bool {
  matches!(a, WindowAppearance::Dark | WindowAppearance::VibrantDark)
}

// A flex line often fills the entire settings pane, independently of
// the actual text on its left. Probe the leading ink, not empty space at
// the far-away center of that layout box. Compact icons still use their
// center. This anchor never changes the element's measured position.
fn leading_ink(bounds: Bounds<Pixels>) -> Point<Pixels> {
  point(
    bounds.left() + (bounds.size.width / 2.).min(px(8.)),
    bounds.center().y,
  )
}

impl Reveal {
  // Text runs stay live and change ink as the edge crosses each label.
  // Only sample layout while moving: no extra elements in settled frames.
  pub fn label(&self, id: &'static str, disk: Option<Disk>) -> (Div, Option<WindowAppearance>) {
    let (Some(wave), Some(disk)) = (&self.wave, disk) else {
      return (gpui::div(), None);
    };
    let probes = wave.probes.clone();
    let theme = probes
      .borrow()
      .get(id)
      .map(|p| disk.at(*p))
      .unwrap_or(wave.from);
    let row = gpui::div().on_children_prepainted(move |children, _, _| {
      if let Some(first) = children.first() {
        probes.borrow_mut().insert(id, leading_ink(*first));
      }
    });
    (row, Some(theme))
  }

  pub fn start(
    &mut self,
    before: WindowAppearance,
    after: WindowAppearance,
    event: &ClickEvent,
    window: &mut Window,
    cx: &mut App,
  ) {
    if cx.reduce_motion() {
      self.wave = None;
      return;
    }
    if let Some(wave) = self.retarget(before, after, event, window.viewport_size()) {
      // Prime only the idle state here. The first render requests frames.
      wave.clock.sample(0., smooth(DURATION), window, cx);
    }
  }

  fn retarget(
    &mut self,
    before: WindowAppearance,
    after: WindowAppearance,
    event: &ClickEvent,
    viewport: Size<Pixels>,
  ) -> Option<&Wave> {
    if dark(before) == dark(after) {
      return None;
    }
    let origin = match event {
      ClickEvent::Mouse(click) => click.down.position,
      ClickEvent::Touch(click) => click.position,
      ClickEvent::Keyboard(_) => viewport.center(),
    };
    // A new View Transition supersedes the old one. Start from the committed
    // palette, never a reversed clock or a growing stack of captured frames.
    Some(self.wave.insert(Wave {
      probes: Default::default(),
      origin,
      from: before,
      to: after,
      clock: Default::default(),
    }))
  }

  pub fn sample(&self, theme: WindowAppearance, window: &mut Window, cx: &mut App) -> Option<Disk> {
    let wave = self.wave.as_ref()?;
    if cx.reduce_motion() || dark(theme) != dark(wave.to) {
      return None;
    }
    let t = wave.clock.sample(1., smooth(DURATION), window, cx).value;
    if t >= 1. {
      return None;
    }
    Some(Disk {
      origin: wave.origin,
      from: wave.from,
      to: wave.to,
      radius: farthest(wave.origin, window.viewport_size()) * t,
    })
  }
}

/// Paint the same monochrome SVG atlas mask with the palette on each side
/// of the wave. Keep the hitbox and focus on the surrounding control.
pub(super) fn wave_svg(
  disk: Option<Disk>,
  asset: impl Into<SharedString>,
  color: Rgba,
  palette: impl Fn(WindowAppearance) -> Rgba,
) -> Div {
  wave_svg_rotated(disk, asset, color, gpui::radians(0.), palette)
}

pub(super) fn wave_svg_rotated(
  disk: Option<Disk>,
  asset: impl Into<SharedString>,
  color: Rgba,
  angle: Radians,
  palette: impl Fn(WindowAppearance) -> Rgba,
) -> Div {
  let asset = asset.into();
  let plain = |color| {
    gpui::div().child(
      gpui::svg()
        .path(asset.clone())
        .size_full()
        .text_color(color)
        .when(angle.0 != 0., |svg| {
          svg.with_transformation(Transformation::rotate(angle))
        }),
    )
  };
  let Some(disk) = disk else {
    return plain(color);
  };
  let from = palette(disk.from);
  let to = palette(disk.to);
  if from == to {
    return plain(color);
  }
  gpui::div().child(
    canvas(
      |_, _, _| (),
      move |bounds, _, window, cx| {
        let scale = window.scale_factor();
        let coverage = PixelDisk::new(disk, scale);
        let center = bounds.center().scale(scale);
        let transform = TransformationMatrix::unit()
          .translate(center)
          .rotate(angle)
          .translate(bounds.center().scale(-scale));
        // Include one device pixel for GPUI's centered SVG texture rounding.
        // For a rotated icon cover its transformed rectangle, not its layout.
        let half_x = f32::from(bounds.size.width) * scale * 0.5 + 1.;
        let half_y = f32::from(bounds.size.height) * scale * 0.5 + 1.;
        let (sin, cos) = angle.0.sin_cos();
        let extent_x = cos.abs() * half_x + sin.abs() * half_y;
        let extent_y = sin.abs() * half_x + cos.abs() * half_y;
        let left = (center.x.0 - extent_x).floor() as i32;
        let right = (center.x.0 + extent_x).ceil() as i32;
        let top = (center.y.0 - extent_y).floor() as i32;
        let bottom = (center.y.0 + extent_y).ceil() as i32;
        // Every span uses the same SVG bounds and existing texture atlas entry.
        // Never paint an old SVG under a new SVG: that would apply the SVG
        // silhouette's alpha twice and leave a dark/light halo.
        let paint = |window: &mut Window, color: Rgba| {
          let _ = window.paint_svg(bounds, asset.clone(), None, transform, color.into(), cx);
        };
        if let Some(inside) = coverage.uniform(left, right, top, bottom) {
          paint(window, if inside { to } else { from });
          return;
        }
        // GPUI expands masks outward with floor/ceil. Move each edge a
        // quarter pixel inward before expansion, so even fractional-scale
        // floating point roundoff cannot create an overlapping scanline.
        let logical = |v: f32| px(v / scale);
        for y in top..bottom {
          coverage.row(left, right, y, |start, end, amount| {
            let clip = Bounds::from_corners(
              point(logical(start as f32 + 0.25), logical(y as f32 + 0.25)),
              point(logical(end as f32 - 0.25), logical(y as f32 + 0.75)),
            );
            window.with_content_mask(Some(ContentMask { bounds: clip }), |window| {
              paint(window, mix_ink(from, to, amount));
            });
          });
        }
      },
    )
    .size_full(),
  )
}

fn mix_ink(from: Rgba, to: Rgba, t: f32) -> Rgba {
  if t == 0. {
    return from;
  }
  if t == 1. {
    return to;
  }
  // Premultiplied interpolation also keeps disabled/pressed glyph opacity.
  let aa = from.a * (1. - t);
  let ab = to.a * t;
  let a = aa + ab;
  if a == 0. {
    return from;
  }
  Rgba {
    r: (from.r * aa + to.r * ab) / a,
    g: (from.g * aa + to.g * ab) / a,
    b: (from.b * aa + to.b * ab) / a,
    a,
  }
}

struct PixelDisk {
  x: f32,
  y: f32,
  r: f32,
}

impl PixelDisk {
  fn new(disk: Disk, scale: f32) -> Self {
    Self {
      x: f32::from(disk.origin.x) * scale,
      y: f32::from(disk.origin.y) * scale,
      r: f32::from(disk.radius) * scale,
    }
  }

  /// Conservative one-sprite test, including the edge's antialias ramp.
  fn uniform(&self, left: i32, right: i32, top: i32, bottom: i32) -> Option<bool> {
    let (left, right, top, bottom) = (left as f32, right as f32, top as f32, bottom as f32);
    let far_x = (self.x - left).abs().max((self.x - right).abs());
    let far_y = (self.y - top).abs().max((self.y - bottom).abs());
    if self.r > 0.5 && far_x * far_x + far_y * far_y <= (self.r - 0.5).powi(2) {
      return Some(true);
    }
    let near_x = self.x - self.x.clamp(left, right);
    let near_y = self.y - self.y.clamp(top, bottom);
    if self.r <= 0. || near_x * near_x + near_y * near_y >= (self.r + 0.5).powi(2) {
      return Some(false);
    }
    None
  }

  /// Disjoint runs in one physical scanline. At most one alpha sample is
  /// applied to any pixel, and flat-color neighbors share a draw primitive.
  fn row(&self, left: i32, right: i32, y: i32, mut emit: impl FnMut(i32, i32, f32)) {
    let dy = y as f32 + 0.5 - self.y;
    let coverage = |x: i32| {
      let dx = x as f32 + 0.5 - self.x;
      (self.r + 0.5 - (dx * dx + dy * dy).sqrt()).clamp(0., 1.)
    };
    let mut start = left;
    let mut amount = coverage(left);
    for x in left + 1..right {
      let next = coverage(x);
      if next != amount {
        emit(start, x, amount);
        start = x;
        amount = next;
      }
    }
    emit(start, right, amount);
  }
}

impl Disk {
  fn contains(self, p: Point<Pixels>) -> bool {
    let d = p - self.origin;
    f32::from(d.x).hypot(f32::from(d.y)) <= f32::from(self.radius)
  }
  fn at(self, p: Point<Pixels>) -> WindowAppearance {
    if self.contains(p) { self.to } else { self.from }
  }

  pub fn paint(self, mut base: Div, colors: impl Fn(WindowAppearance) -> Rgba) -> Div {
    // Use the same radii as the resting surface, including asymmetric panels.
    // Leaving the old rounded background behind the wipe would composite its
    // AA fringe a second time and keep the previous theme visible at edges.
    let style = base.style();
    let radii = Corners::<AbsoluteLength>::default().refined(style.corner_radii.clone());
    style.background = None;
    let from = colors(self.from);
    let to = colors(self.to);
    base.child(
      canvas(
        |_, _, _| (),
        move |bounds, _, window, _| {
          let radii = radii
            .to_pixels(window.rem_size())
            .clamp_radii_for_quad_size(bounds.size);
          self.paint_surface(bounds, radii, from, to, window);
        },
      )
      .absolute()
      .inset_0()
      .size_full(),
    )
  }

  fn paint_surface(
    self,
    b: Bounds<Pixels>,
    radii: Corners<Pixels>,
    from: Rgba,
    to: Rgba,
    window: &mut Window,
  ) {
    let r = self.radius;
    let disk = Bounds::centered_at(self.origin, size(r * 2., r * 2.));
    if r <= px(0.) || !disk.intersects(&b) {
      window.paint_quad(fill(b, from).corner_radii(radii));
      return;
    }
    if farthest(self.origin - b.origin, b.size) <= r {
      window.paint_quad(fill(b, to).corner_radii(radii));
      return;
    }

    let corner = radii.max();
    let inner = b.inset(corner);
    // Straight regions are opaque up to the clip. GPUI snaps adjacent clips
    // to the same device-pixel boundary even at fractional display scales.
    let strip = |window: &mut Window, clip: Bounds<Pixels>| {
      window.paint_quad(fill(clip, from));
      if disk.intersects(&clip) {
        window.with_content_mask(Some(ContentMask { bounds: clip }), |window| {
          window.paint_quad(fill(disk, to).corner_radii(r));
        });
      }
    };
    strip(
      window,
      Bounds::new(
        point(inner.left(), b.top()),
        size(inner.size.width, b.size.height),
      ),
    );
    if corner <= px(0.) {
      return;
    }
    for (x, cx, top, bottom) in [
      (b.left(), inner.left(), radii.top_left, radii.bottom_left),
      (
        inner.right(),
        inner.right(),
        radii.top_right,
        radii.bottom_right,
      ),
    ] {
      strip(
        window,
        Bounds::new(point(x, inner.top()), size(corner, inner.size.height)),
      );
      for (y, cy, radius) in [
        (b.top(), inner.top(), top),
        (inner.bottom(), inner.bottom(), bottom),
      ] {
        let cap = Bounds::new(point(x, y), size(corner, corner));
        // One native rounded quad per cap. A square keeps gradient stops
        // in logical pixels; only the outer quarter is visible.
        let center = point(cx, cy);
        let square = Bounds::centered_at(center, size(corner * 2., corner * 2.));
        let color = self.cap_fill(cap, center, from, to, window.scale_factor());
        window.with_content_mask(Some(ContentMask { bounds: cap }), |window| {
          window.paint_quad(fill(square, color).corner_radii(radius));
        });
      }
    }
  }

  // At a corner crossed by the wave, use its local tangent and a one-device-
  // pixel ramp, rather than switching the entire corner at its midpoint.
  fn cap_fill(
    self,
    cap: Bounds<Pixels>,
    center: Point<Pixels>,
    from: Rgba,
    to: Rgba,
    scale: f32,
  ) -> Background {
    let edge = f32::from(cap.size.width);
    let delta = cap.center() - self.origin;
    let (dx, dy) = (f32::from(delta.x), f32::from(delta.y));
    let distance = dx.hypot(dy);
    let offset = f32::from(self.radius) - distance;
    let span = edge * std::f32::consts::FRAC_1_SQRT_2 + 0.5 / scale;
    if offset >= span {
      return to.into();
    }
    if offset <= -span {
      return from.into();
    }
    let half = 0.5 / scale;
    // Gradient stops are relative to the square, not the visible cap.
    let shift = cap.center() - center;
    let angle = dy.atan2(dx);
    let (sin, cos) = angle.sin_cos();
    let projection = f32::from(shift.x) * cos + f32::from(shift.y) * sin;
    let mid = 0.5 + (offset + projection) / (edge * 2.);
    let width = half / (edge * 2.);
    linear_gradient(
      (angle.to_degrees() + 90.).rem_euclid(360.),
      linear_color_stop(to, mid - width),
      linear_color_stop(from, mid + width),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn a_stretched_label_keeps_old_ink_until_the_wave_reaches_its_leading_text() {
    let line = Bounds::new(point(px(406.), px(418.)), size(px(620.), px(18.)));
    let ink = leading_ink(line);
    let wave = Disk {
      from: WindowAppearance::Light,
      to: WindowAppearance::Dark,
      origin: point(px(919.), px(300.)),
      radius: px(445.),
    };
    assert!(dark(wave.at(line.center())));
    assert!(!dark(wave.at(ink)));
    assert!(dark(
      Disk {
        radius: px(525.),
        ..wave
      }
      .at(ink)
    ));
    let icon = Bounds::new(point(px(100.), px(118.)), size(px(14.), px(14.)));
    assert_eq!(leading_ink(icon), icon.center());
  }

  #[test]
  fn retarget_starts_at_the_latest_press_but_same_palette_keeps_the_wave() {
    use WindowAppearance::{Dark, Light, VibrantDark};
    let viewport = size(px(1200.), px(780.));
    let mut reveal = Reveal::default();
    for (before, after, x) in [
      (Light, Dark, 920.),
      (Dark, Light, 705.),
      (Light, Dark, 975.),
    ] {
      let origin = point(px(x), px(305.));
      let click = ClickEvent::Mouse(gpui::MouseClickEvent {
        down: gpui::MouseDownEvent {
          position: origin,
          ..Default::default()
        },
        up: gpui::MouseUpEvent {
          position: origin + point(px(3.), px(0.)),
          ..Default::default()
        },
      });
      let wave = reveal.retarget(before, after, &click, viewport).unwrap();
      assert_eq!(wave.origin, origin);
      assert_eq!((wave.from, wave.to), (before, after));
    }
    let keyboard = ClickEvent::default();
    assert!(
      reveal
        .retarget(Dark, VibrantDark, &keyboard, viewport)
        .is_none()
    );
    assert_eq!(
      reveal.wave.as_ref().unwrap().origin,
      point(px(975.), px(305.))
    );
    assert_eq!(
      reveal
        .retarget(Dark, Light, &keyboard, viewport)
        .unwrap()
        .origin,
      viewport.center()
    );
  }

  #[test]
  fn reveal_does_not_stack_a_second_background_on_asymmetric_corners() {
    let source = gpui::div()
      .rounded(px(14.))
      .rounded_l(px(8.))
      .bg(gpui::rgb(0x141414));
    let disk = Disk {
      from: WindowAppearance::Dark,
      to: WindowAppearance::Light,
      origin: point(px(705.), px(305.)),
      radius: px(559.),
    };
    let mut surface = disk.paint(source, |theme| {
      if dark(theme) {
        gpui::rgb(0x141414)
      } else {
        gpui::rgb(0xffffff)
      }
    });
    let style = surface.style();
    assert!(style.background.is_none());
    let radii = Corners::<AbsoluteLength>::default()
      .refined(style.corner_radii.clone())
      .to_pixels(px(16.));
    assert_eq!(
      (
        radii.top_left,
        radii.top_right,
        radii.bottom_left,
        radii.bottom_right
      ),
      (px(8.), px(14.), px(8.), px(14.))
    );
  }

  #[test]
  fn moving_wave_does_not_flip_a_whole_corner_at_its_center() {
    let cap = Bounds::new(point(px(0.), px(0.)), size(px(16.), px(16.)));
    let center = cap.bottom_right();
    let from = gpui::rgb(0x141414);
    let to = gpui::rgb(0xffffff);
    let disk = Disk {
      from: WindowAppearance::Dark,
      to: WindowAppearance::Light,
      origin: point(px(-92.), px(8.)),
      radius: px(100.),
    };
    for scale in [1., 1.25, 2.] {
      // The wipe crosses x=8 inside a 32px corner quad centered at (16,16).
      let half = 0.5 / (scale * 32.);
      assert_eq!(
        disk.cap_fill(cap, center, from, to, scale),
        linear_gradient(
          90.,
          linear_color_stop(to, 0.25 - half),
          linear_color_stop(from, 0.25 + half)
        )
      );
      assert_eq!(
        Disk {
          radius: px(80.),
          ..disk
        }
        .cap_fill(cap, center, from, to, scale),
        Background::from(from)
      );
      assert_eq!(
        Disk {
          radius: px(120.),
          ..disk
        }
        .cap_fill(cap, center, from, to, scale),
        Background::from(to)
      );
    }
  }

  #[test]
  fn radius_reaches_every_corner_for_off_center_menu_or_keyboard() {
    let viewport = size(px(1200.), px(780.));
    for p in [
      point(px(920.), px(305.)),
      point(px(0.), px(780.)),
      viewport.center(),
    ] {
      let r = farthest(p, viewport);
      let disk = Disk {
        from: WindowAppearance::Light,
        to: WindowAppearance::Dark,
        origin: p,
        radius: r + px(0.01),
      };
      for x in [px(0.), viewport.width] {
        for y in [px(0.), viewport.height] {
          assert!(dark(disk.at(point(x, y))));
        }
      }
      let start = Disk {
        radius: px(1.),
        ..disk
      };
      assert!(dark(start.at(p)));
      assert!(!dark(start.at(p + point(px(2.), px(0.)))));
    }
  }
}

#[cfg(test)]
mod svg_wave_tests {
  use super::*;

  #[test]
  fn circle_scanline_partitions_ink_without_gap_or_overlap() {
    let circle = PixelDisk {
      x: 8.5,
      y: 8.5,
      r: 4.25,
    };
    let mut runs = Vec::new();
    circle.row(0, 17, 8, |start, stop, amount| {
      runs.push((start, stop, amount))
    });
    assert_eq!(
      runs,
      [
        (0, 4, 0.),
        (4, 5, 0.75),
        (5, 12, 1.),
        (12, 13, 0.75),
        (13, 17, 0.)
      ]
    );
    assert_eq!(circle.uniform(5, 12, 8, 9), Some(true));
    assert_eq!(circle.uniform(0, 2, 0, 17), Some(false));
    assert_eq!(circle.uniform(0, 17, 0, 17), None);
  }

  #[test]
  fn boundary_ink_uses_premultiplied_color() {
    let mut opaque = gpui::rgb(0x0000ff);
    let mut transparent = gpui::rgb(0xff0000);
    opaque.a = 0.6;
    transparent.a = 0.;
    let ink = mix_ink(transparent, opaque, 0.5);
    assert_eq!(ink.a, 0.3);
    assert_eq!(ink.r, 0.);
    assert_eq!(ink.b, 1.);
  }
}
