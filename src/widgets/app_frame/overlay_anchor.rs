use std::{cell::Cell, rc::Rc};

use gpui::{Bounds, IntoElement, Pixels, canvas, prelude::*};

pub(super) type OverlayAnchor = Rc<Cell<Option<Bounds<Pixels>>>>;

#[derive(Default)]
pub(super) struct OverlayAnchors {
  pub search: OverlayAnchor,
  pub settings: OverlayAnchor,
  pub profile: OverlayAnchor,
}

pub(super) fn capture(anchor: OverlayAnchor) -> impl IntoElement {
  canvas(
    move |bounds, _, _| anchor.set(Some(bounds)),
    |_, (), _, _| {},
  )
  .absolute()
  .inset_0()
}
