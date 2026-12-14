//! Start the Settings reveal after its first layout, not while building the
//! sidebar, fonts and controls. Subsequent toggles use the same live track.
use std::time::Instant;

use crate::shared::motion::{DIALOG, Frame, Layer, Presence};

#[derive(PartialEq, Eq)]
enum Mount {
  Cold,
  Preparing,
  Ready,
}

pub(super) struct SettingsMotion {
  mount: Mount,
  dialog: Presence<()>,
}

impl SettingsMotion {
  pub(super) fn new() -> Self {
    Self {
      mount: Mount::Cold,
      dialog: Presence::new(DIALOG),
    }
  }

  pub(super) fn did_mount(&mut self) {
    self.mount = Mount::Ready;
  }

  pub(super) fn sample(
    &mut self,
    open: bool,
    now: Instant,
    immediate: bool,
    after_layout: impl FnOnce(),
  ) -> (Option<Frame>, bool) {
    if !matches!(self.mount, Mount::Ready) {
      // Prime the generic presence with a closed state even if the first
      // AppFrame render already targets Settings. Its first sample normally
      // adopts the destination (correct for pages, not for a modal).
      self.dialog.update(None, now, false);
      if !open {
        return (None, false);
      }
      if !immediate {
        if self.mount == Mount::Cold {
          self.mount = Mount::Preparing;
          after_layout();
        }
        // Keep the focus trap and the entire subtree mounted at opacity zero.
        // Extra renders in this frame cannot consume the transition.
        return (Some(DIALOG.initial()), false);
      }
      self.did_mount();
    }
    let moving = self.dialog.update(open.then_some(()), now, immediate);
    (self.dialog.layers().first().map(Layer::frame), moving)
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::time::Duration;

  #[test]
  fn cold_layout_does_not_consume_the_first_settings_reveal() {
    let mut modal = SettingsMotion::new();
    let start = Instant::now();
    let ready = start + Duration::from_secs(1);
    let mut requests = 0;
    for at in [start, ready] {
      assert_eq!(
        modal.sample(true, at, false, || requests += 1),
        (Some(DIALOG.initial()), false)
      );
    }
    assert_eq!(requests, 1);
    modal.did_mount();
    let mut tick = |open, at| modal.sample(open, at, false, || panic!("already mounted"));
    assert_eq!(tick(true, ready), (Some(DIALOG.initial()), true));
    let middle = ready + Duration::from_millis(60);
    let (Some(frame), true) = tick(true, middle) else {
      panic!("missing reveal")
    };
    assert!(frame.opacity > 0. && frame.opacity < 1.);
    assert!(frame.y > 0. && frame.y < DIALOG.initial().y);
    assert_eq!(tick(false, middle), (Some(frame), true));
    let reverse = middle + Duration::from_millis(55);
    let closing = tick(false, reverse);
    assert_eq!(tick(true, reverse), closing);
    let settled = reverse + Duration::from_millis(600);
    assert_eq!(tick(true, settled), (Some(Frame::VISIBLE), false));
    assert!(tick(false, settled).1);
    let closed = settled + Duration::from_millis(600);
    assert_eq!(tick(false, closed), (None, false));
    assert_eq!(tick(true, closed), (Some(DIALOG.initial()), true));
  }

  #[test]
  fn dismiss_before_first_paint_cannot_reopen_and_reduced_motion_never_waits() {
    let now = Instant::now();
    let mut modal = SettingsMotion::new();
    assert_eq!(modal.sample(false, now, false, || panic!()), (None, false));
    assert_eq!(
      modal.sample(true, now, false, || {}),
      (Some(DIALOG.initial()), false)
    );
    assert_eq!(modal.sample(false, now, false, || panic!()), (None, false));
    modal.did_mount();
    assert_eq!(modal.sample(false, now, false, || panic!()), (None, false));
    let mut reduced = SettingsMotion::new();
    assert_eq!(
      reduced.sample(true, now, true, || panic!()),
      (Some(Frame::VISIBLE), false)
    );
    assert_eq!(reduced.sample(false, now, true, || panic!()), (None, false));
  }
}
