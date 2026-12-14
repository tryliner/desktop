//! A theme wipe in logical window coordinates. GPUI 0.3 clips to rectangles,
//! not paths: paint a single circular quad through each opaque surface's
//! existing clip. Keep one live tree, no pixel readback or duplicated inputs.
use crate::shared::motion::smooth;
use gpui::{
  App, Bounds, ClickEvent, ContentMask, Div, Pixels, Point, Rgba, Size, Window, WindowAppearance,
  canvas, fill, point, prelude::*, px, size,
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
        probes.borrow_mut().insert(id, first.center());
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
    if dark(before) == dark(after) {
      return;
    }
    // On a rapid reversal, rewind the in-flight disk from its current radius
    // instead of flashing a fully applied theme that never reached the corners.
    if self.wave.is_some() {
      return;
    }
    let origin = match event {
      ClickEvent::Mouse(click) => click.down.position,
      ClickEvent::Touch(click) => click.position,
      ClickEvent::Keyboard(_) => window.viewport_size().center(),
    };
    // Prime only the idle state here. The first render requests frames.
    let clock = TransitionState::<f32>::default();
    clock.sample(0., smooth(DURATION), window, cx);
    self.wave = Some(Wave {
      probes: Default::default(),
      origin,
      from: before,
      to: after,
      clock,
    });
  }

  pub fn sample(&self, theme: WindowAppearance, window: &mut Window, cx: &mut App) -> Option<Disk> {
    let wave = self.wave.as_ref()?;
    if cx.reduce_motion() {
      return None;
    }
    let target = if dark(theme) == dark(wave.to) { 1. } else { 0. };
    let t = wave
      .clock
      .sample(target, smooth(DURATION), window, cx)
      .value;
    if t == target {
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

impl Disk {
  fn contains(self, p: Point<Pixels>) -> bool {
    let d = p - self.origin;
    f32::from(d.x).hypot(f32::from(d.y)) <= f32::from(self.radius)
  }
  fn at(self, p: Point<Pixels>) -> WindowAppearance {
    if self.contains(p) { self.to } else { self.from }
  }
  pub fn paint(self, base: Div, corner: f32, colors: impl Fn(WindowAppearance) -> Rgba) -> Div {
    let target = colors(self.to);
    base.bg(colors(self.from)).child(
      canvas(
        |_, _, _| (),
        move |bounds, _, window, _| {
          let r = self.radius;
          if r <= px(0.) {
            return;
          }
          let disk = Bounds::centered_at(self.origin, size(r * 2., r * 2.));
          if !bounds.intersects(&disk) {
            return;
          }
          let corner = px(corner)
            .min(bounds.size.width * 0.5)
            .min(bounds.size.height * 0.5);
          let surface = || fill(bounds, target).corner_radii(corner);
          // Once a panel is covered, paint its normal rounded quad. While
          // crossing it, split only the two narrow end caps off the center.
          if farthest(self.origin - bounds.origin, bounds.size) <= r {
            window.paint_quad(surface());
            return;
          }
          let mut draw = |clip: Bounds<Pixels>, rounded: bool| {
            if !clip.intersects(&disk) {
              return;
            }
            window.with_content_mask(Some(ContentMask { bounds: clip }), |window| {
              window.paint_quad(if rounded {
                surface()
              } else {
                fill(disk, target).corner_radii(r)
              });
            });
          };
          let inner = bounds.inset(corner);
          draw(
            Bounds::new(
              point(inner.left(), bounds.top()),
              size(inner.size.width, bounds.size.height),
            ),
            false,
          );
          if corner > px(0.) {
            for x in [bounds.left(), inner.right()] {
              draw(
                Bounds::new(point(x, inner.top()), size(corner, inner.size.height)),
                false,
              );
              for y in [bounds.top(), inner.bottom()] {
                let cap = Bounds::new(point(x, y), size(corner, corner));
                if self.contains(cap.center()) {
                  draw(cap, true);
                }
              }
            }
          }
        },
      )
      .absolute()
      .inset_0()
      .size_full(),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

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
