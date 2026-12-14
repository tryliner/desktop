//! Settings uses Search's live popup morph. Warm the first dialog layout
//! before advancing its clock, so mounting controls cannot skip the reveal.
use gpui::{Context, Window};

use super::AppFrame;
use crate::shared::motion::Morph;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Mount {
  Cold,
  Preparing,
  Ready,
}

pub(super) struct SettingsMotion {
  mount: Mount,
}

impl SettingsMotion {
  pub(super) fn new() -> Self {
    Self { mount: Mount::Cold }
  }

  pub(super) fn sample(
    &mut self,
    open: bool,
    window: &mut Window,
    cx: &mut Context<AppFrame>,
  ) -> Option<Morph> {
    if open && cx.reduce_motion() {
      self.mount = Mount::Ready;
    } else if open && self.mount == Mount::Cold {
      self.mount = Mount::Preparing;
      cx.on_next_frame(window, |view, _, cx| {
        view.dialog.mount = Mount::Ready;
        cx.notify();
      });
    }
    let morph = Morph::popup(
      "settings-popup",
      open && self.mount == Mount::Ready,
      window,
      cx,
    );
    (open || morph.progress > 0.).then_some(morph)
  }
}
