//! View-only fixture controls. Fields toggle sample content; no text input,
//! user data, account operations or simulated server responses.
use super::{PREVIEW, Settings};
use crate::shared::motion::ControlMotion;
use gpui::{Context, Div, FontWeight, Window, div, prelude::*, px, rgba};
use std::time::{Duration, Instant};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Action {
  Email,
  Password,
  Delete,
  Device,
  Others,
}

#[derive(Default)]
pub(in super::super) struct Dialog {
  action: Option<Action>,
  started: Option<Instant>,
  filled: [bool; 3],
  keep_sessions: bool,
  error: Option<&'static str>,
}

impl Dialog {
  pub(in super::super) fn dismiss(&mut self) -> bool {
    std::mem::take(self).action.is_some()
  }
  pub(super) fn is(&self, action: Action) -> bool {
    self.action == Some(action)
  }
  fn open(&mut self, action: Action) {
    *self = Self {
      action: Some(action),
      started: Some(Instant::now()),
      ..Default::default()
    };
  }
  fn validation(&self, has_password: bool) -> Option<&'static str> {
    match self.action? {
      Action::Email if !self.filled[0] => Some("Enter a valid email"),
      Action::Email if !self.filled[1] => Some("Enter your current password"),
      Action::Password if has_password && !self.filled[0] => Some("Enter your current password"),
      Action::Password if !self.filled[1] => Some("The new password must be at least 8 characters"),
      Action::Password if !self.filled[2] => Some("The new passwords don't match"),
      _ => None,
    }
  }
}

impl Settings {
  pub(super) fn preview_action(&mut self, action: Action, cx: &mut Context<Self>) {
    if PREVIEW.is_none() {
      return;
    }
    let state = &mut self.account_dialog;
    if state.is(action) {
      state.dismiss();
    } else {
      state.open(action);
      if matches!(action, Action::Device | Action::Others) {
        let stamp = state.started;
        cx.spawn(async move |view, cx| {
          cx.background_executor().timer(Duration::from_secs(3)).await;
          let _ = view.update(cx, |v, cx| {
            if v.account_dialog.started == stamp {
              v.account_dialog.dismiss();
              cx.notify();
            }
          });
        })
        .detach();
      }
    }
    cx.notify();
  }

  pub(in super::super) fn account_overlay(
    &mut self,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Option<Div> {
    let profile = PREVIEW.as_ref()?;
    let has = profile.has_password;
    let c = self.colors;
    let state = &mut self.account_dialog;
    let action = state.action?;
    let (title,description,submit)=match action {
 Action::Device|Action::Others=>return None,
 Action::Email=>("Change email",format!("Current email: {}. You will sign in with the new one.",profile.email),"Change email"),
 Action::Password if has=>("Change password","Enter your current password, then the new one twice.".into(),"Change password"),
 Action::Password=>("Set a password","Add a password to also sign in with your email.".into(),"Set password"),
 Action::Delete=>("Delete your account?","Your profile, playlists, likes, listening history and connected accounts are deleted and can't be restored. Every device is signed out.".into(),"Delete account"),
 };
    let progress = Self::sample_enter(&mut state.started, Duration::from_millis(200), window, cx);
    let delete = action == Action::Delete;
    let disabled = delete && !state.filled[0];
    let filled = state.filled;
    let error = state.error;
    let signout = !state.keep_sessions;
    let field = |index: usize, label: &'static str, hint: &'static str, sample: &'static str| {
      div()
        .flex()
        .flex_col()
        .gap(px(6.))
        .text_size(px(12.))
        .line_height(px(17.))
        .text_color(c.secondary)
        .font_weight(FontWeight::MEDIUM)
        .child(label)
        .child(
          div()
            .id(("account-demo-field", index))
            .cursor_pointer()
            .bg(c.fill)
            .rounded(px(10.))
            .h(px(36.))
            .px(px(12.))
            .flex()
            .items_center()
            .text_size(px(13.))
            .font_weight(FontWeight::NORMAL)
            .text_color(if filled[index] { c.primary } else { c.muted })
            .child(if filled[index] { sample } else { hint })
            .on_click(cx.listener(move |view, _, _, cx| {
              let state = &mut view.account_dialog;
              state.filled[index] = !state.filled[index];
              state.error = None;
              cx.notify();
            })),
        )
    };
    let current = |i| field(i, "Current password", "", "••••••••");
    let mut body = div().flex().flex_col().gap(px(14.)).mt(px(18.));
    match action {
      Action::Email => {
        body = body
          .child(field(
            0,
            "New email",
            "name@example.com",
            "new@example.invalid",
          ))
          .child(current(1))
      }
      Action::Delete => {
        body = body.child(if has {
          current(0)
        } else {
          field(0, "Type @fixture to confirm", "", "@fixture")
        })
      }
      Action::Password => {
        if has {
          body =
            body.child(current(0).child(div().text_color(c.muted).child("Forgot your password?")));
        }
        body = body
          .child(field(
            1,
            "New password",
            "At least 8 characters",
            "••••••••",
          ))
          .child(field(2, "Repeat new password", "", "••••••••"));
        const LABEL: &str = "Sign out of other devices";
        body = body.child(
          div()
            .flex()
            .items_center()
            .justify_between()
            .rounded(px(12.))
            .bg(c.fill)
            .px(px(14.))
            .py(px(10.))
            .font_weight(FontWeight::MEDIUM)
            .child(LABEL)
            .child(
              self.setting_switch(LABEL, signout, true, window, cx, move |view, cx| {
                view.account_dialog.keep_sessions = !view.account_dialog.keep_sessions;
                cx.notify();
              }),
            ),
        );
      }
      _ => return None,
    }
    let button = |id: &'static str, label: &'static str| {
      div()
        .id(id)
        .flex_1()
        .h(px(36.))
        .flex()
        .items_center()
        .justify_center()
        .rounded_full()
        .font_weight(FontWeight::MEDIUM)
        .child(label)
    };
    let actions = div()
      .flex()
      .gap(px(8.))
      .mt(px(if delete { 16. } else { 18. }))
      .child(
        button("account-cancel", "Cancel")
          .pointer_motion(window, cx)
          .bg(c.fill)
          .cursor_pointer()
          .on_click(cx.listener(|v, _, _, cx| {
            v.account_dialog.dismiss();
            cx.notify();
          })),
      )
      .child(
        button("account-submit", submit)
          .bg(if delete {
            c.danger_fill
          } else if c.dark {
            // The Electron account forms explicitly override primary buttons in dark.
            gpui::rgb(0xffffff)
          } else {
            c.accent.fill
          })
          .text_color(if delete {
            gpui::rgb(0xffffff)
          } else if c.dark {
            gpui::rgb(0x000000)
          } else {
            c.accent.ink
          })
          .when(disabled, |v| v.opacity(0.45))
          .when(!disabled, |v| {
            v.cursor_pointer()
              .pointer_motion(window, cx)
              .on_click(cx.listener(move |v, _, _, cx| {
                let d = &mut v.account_dialog;
                d.error = d.validation(has);
                if d.error.is_none() {
                  d.dismiss();
                }
                cx.notify();
              }))
          }),
      );
    let panel = div()
      .id("account-preview")
      .occlude()
      .w(px(if delete { 420. } else { 400. }))
      .max_w_full()
      .max_h_full()
      .overflow_y_scroll()
      .rounded(px(20.))
      .p(px(20.))
      .bg(c.surface)
      .shadow_lg()
      .child(
        div()
          .font_weight(FontWeight::SEMIBOLD)
          .text_size(px(17.))
          .line_height(px(21.))
          .child(title),
      )
      .child(
        div()
          .mt(px(6.))
          .line_height(px(19.))
          .text_color(c.muted)
          .child(description),
      )
      .child(body)
      .when_some(error, |v, text| {
        v.child(
          div()
            .mt(px(8.))
            .text_size(px(12.))
            .text_color(c.danger_text)
            .child(text),
        )
      })
      .child(actions);
    Some(
      div()
        .absolute()
        .inset_0()
        .flex()
        .items_center()
        .justify_center()
        .p(px(12.))
        .opacity(progress)
        .child(
          div()
            .id("account-scrim")
            .absolute()
            .inset_0()
            .rounded(px(20.))
            .bg(rgba(0x00000026))
            .occlude()
            .on_click(cx.listener(|v, _, _, cx| {
              v.account_dialog.dismiss();
              cx.notify();
            })),
        )
        .child(panel),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn preview_never_carries_fields_or_errors_across_dialogs() {
    let mut d = Dialog::default();
    d.open(Action::Email);
    assert_eq!(d.validation(true), Some("Enter a valid email"));
    d.filled[0] = true;
    d.error = d.validation(true);
    assert_eq!(d.error, Some("Enter your current password"));
    d.keep_sessions = true;
    d.open(Action::Password);
    assert_eq!(d.filled, [false; 3]);
    assert!(d.error.is_none() && !d.keep_sessions);
    assert_ne!(d.validation(true), d.validation(false));
    d.filled = [false, true, true];
    assert_eq!(d.validation(false), None);
    assert!(d.dismiss());
    assert!(!d.dismiss());
    assert_eq!(d.filled, [false; 3]);
  }
}
