use std::{sync::LazyLock, time::Duration};

use gpui::{Context, Div, FontWeight, Rgba, Window, div, prelude::*, px, rgb};
use gpui_base::motion::{Easing, transition};

use super::{Settings, controls::measure_text};
use crate::shared::motion::{
  CONFIRM_SWAP, ControlMotion, PILL_SWAP, TextSwap, color_transition, smooth,
};

const SIGN_IN: &str = "Sign in to Liner";
const SIGNED_OUT: &str = "Not currently signed in to a recognized session.";

// SettingsModal searches all locales, even if the current UI is in English.
// The tab label and most individual row titles occur in the longer strings.
const SEARCH: &[&str] = &[
  "deine e-mail, dein passwort und die geräte, die bei liner angemeldet sind.",
  "anmeldemethoden",
  "konto löschen",
  "your email, password and the devices signed in to liner.",
  "sign-in methods",
  "delete account",
  "tu correo, tu contraseña y los dispositivos con sesión iniciada en liner.",
  "métodos de inicio de sesión",
  "eliminar cuenta",
  "ton e-mail, ton mot de passe et les appareils connectés à liner.",
  "méthodes de connexion",
  "supprimer le compte",
  "email, kata sandi, dan perangkat yang masuk ke liner.",
  "metode masuk",
  "hapus akun",
  "la tua email, la tua password e i dispositivi connessi a liner.",
  "metodi di accesso",
  "elimina account",
  "twój e-mail, hasło i urządzenia zalogowane do linera.",
  "metody logowania",
  "usuń konto",
  "seu e-mail, sua senha e os dispositivos conectados ao liner.",
  "métodos de login",
  "excluir conta",
  "почта, пароль и устройства, на которых выполнен вход в liner.",
  "способы входа",
  "удалить аккаунт",
  "hesap",
  "e-postan, şifren ve liner'a giriş yapmış cihazlar.",
  "giriş yöntemleri",
  "hesabı sil",
  "пошта, пароль і пристрої, на яких виконано вхід у liner.",
  "способи входу",
  "видалити акаунт",
];

const PROFILE: &str = "Local listener profile";

pub(super) fn matches_query(query: &str) -> bool {
  SEARCH.iter().any(|text| text.contains(query))
    || matches_signed_out(query)
    || PROFILE.to_lowercase().contains(query)
}

fn matches_signed_out(query: &str) -> bool {
  SIGN_IN.to_lowercase().contains(query) || SIGNED_OUT.to_lowercase().contains(query)
}

// Visual input only. Authentication is not part of the GPUI app yet. Use the
// synthetic identity from tools/ui-parity; never load a user's actual profile.
struct AccountView {
  name: &'static str,
  subtitle: &'static str,
  email: &'static str,
  has_password: bool,
  google: Option<&'static str>,
  discord: Option<&'static str>,
}

fn fixture(name: &str) -> Option<AccountView> {
  let has_password = match name {
    "account-signed-in" => false,
    "account-password" => true,
    _ => return None,
  };
  Some(AccountView {
    name: "Fixture Listener",
    subtitle: "@fixture · in Liner since January 2024",
    email: "fixture@example.invalid",
    has_password,
    google: (!has_password).then_some("fixture@example.invalid"),
    discord: None,
  })
}

static PREVIEW: LazyLock<Option<AccountView>> = LazyLock::new(|| {
  if !cfg!(debug_assertions) {
    return None;
  }
  fixture(&std::env::var("LINER_SETTINGS_FIXTURE").ok()?)
});

mod dialogs;
use dialogs::Action;
pub(super) use dialogs::Dialog;

impl Settings {
  pub(super) fn account(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let card = || {
      div()
        .flex()
        .flex_col()
        .flex_shrink_0()
        .py(px(4.))
        .rounded(px(12.))
        .bg(c.fill)
    };
    let list = div()
      .flex()
      .flex_col()
      .w_full()
      .px(px(20.))
      .pt(px(2.))
      .pb(px(20.))
      .gap(px(22.));

    let nav = self.nav.clone();
    let list = list.when(PROFILE.to_lowercase().contains(query), |list| {
      let open = div()
        .id("open-account-profile")
        .role(gpui::Role::Button)
        .aria_label("Open profile")
        .rounded(px(8.))
        .px(px(12.))
        .py(px(6.))
        .bg(c.hover)
        .font_weight(FontWeight::MEDIUM)
        .when(!self.passive_body, |button| {
          button
            .track_focus(&self.profile_entry_focus)
            .tab_index(0)
            .cursor_pointer()
            .pointer_motion(window, cx)
            .on_click(move |_, _, cx| {
              crate::features::navigation::Navigation::send(
                &nav,
                crate::features::navigation::NavigationAction::OpenProfile,
                cx,
              );
            })
        })
        .child("Open");
      list.child(card().child(self.setting_row(
        PROFILE,
        "Edit a profile saved on this device. It isn’t published.".into(),
        None,
        open,
        window,
        cx,
      )))
    });

    let Some(profile) = PREVIEW.as_ref() else {
      // The reference signed-out row is informative, not a login button.
      return list.when(matches_signed_out(query), |list| {
        list.child(
          card().child(
            self
              .setting_row(SIGN_IN, SIGNED_OUT.into(), None, div(), window, cx)
              .gap(px(0.)),
          ),
        )
      });
    };

    let email = if profile.has_password {
      profile.email.to_owned()
    } else {
      format!("{} · set a password to change it", profile.email)
    };
    let email_action = div().when(profile.has_password, |slot| {
      slot.child(self.account_pill("account-email", "Change", window, cx))
    });
    let (password, action) = if profile.has_password {
      ("Not changed since sign-up", "Change")
    } else {
      ("Not set · you sign in with Google or Discord", "Set")
    };
    let methods = card()
      .child(self.row(
        "Email",
        email,
        Some("settings/account-mail.svg"),
        email_action,
        window,
        cx,
      ))
      .child(self.row(
        "Password",
        password.into(),
        Some("settings/account-lock.svg"),
        self.account_pill("account-password", action, window, cx),
        window,
        cx,
      ))
      .children(
        [
          ("Google", "settings/account-google.svg", profile.google),
          ("Discord", "settings/discord.svg", profile.discord),
        ]
        .into_iter()
        .map(|(provider, icon, handle)| {
          let locked = !profile.has_password
            && handle.is_some()
            && (profile.google.is_none() || profile.discord.is_none());
          let description = match handle {
            Some(name) if locked => format!("{name} · your only way to sign in"),
            Some(name) => name.to_owned(),
            None => "Not connected".into(),
          };
          let switch = self
            .setting_switch(provider, handle.is_some(), false, window, cx, |_, _| {})
            .when(!locked, |view| view.opacity(1.));
          self.row(provider, description, Some(icon), switch, window, cx)
        }),
      );

    let devices = card()
      .child(self.row(
        "Linux · Liner 2.2.0",
        "This device · signed in January 1, 2024".into(),
        Some("settings/account-linux.svg"),
        div().text_color(c.muted).child("Now"),
        window,
        cx,
      ))
      .child(self.row(
        "iOS · Safari",
        "Signed in January 1, 2024".into(),
        Some("settings/account-cellphone.svg"),
        self.account_pill("account-device", "2 hours ago", window, cx),
        window,
        cx,
      ));
    let section = |title: &'static str, action: Div, rows: Div| {
      div()
        .flex()
        .flex_col()
        .flex_shrink_0()
        .gap(px(8.))
        .child(
          div()
            .flex()
            .items_center()
            .justify_between()
            .px(px(2.))
            .child(
              div()
                .text_size(px(14.))
                .line_height(px(20.))
                .font_weight(FontWeight::SEMIBOLD)
                .child(title),
            )
            .child(action),
        )
        .child(rows)
    };
    let content = list
      .when(query.is_empty(), |list| {
        list.child(self.account_profile(profile))
      })
      .child(section("Sign-in", div(), methods))
      .child(section("Devices", self.account_exit(window, cx), devices))
      .child(
        div()
          .flex()
          .justify_center()
          .text_color(c.danger_text)
          .font_weight(FontWeight::MEDIUM)
          .child(
            div()
              .id("account-delete")
              .when(!self.passive_body, |element| element.cursor_pointer())
              .when(!self.passive_body, |element| {
                element.pointer_motion(window, cx)
              })
              .when(!self.passive_body, |element| {
                element.on_click(cx.listener(|v, _, _, cx| v.preview_action(Action::Delete, cx)))
              })
              .child("Delete account…"),
          ),
      );

    div().flex_1().min_h_0().child(
      div()
        .id("account-scroll")
        .size_full()
        .map(|list| self.bind_body_scroll(list, cx.entity_id()))
        .child(content),
    )
  }

  fn account_profile(&self, profile: &AccountView) -> Div {
    let c = self.colors;
    let avatar = div()
      .relative()
      .flex_shrink_0()
      .flex()
      .items_center()
      .justify_center()
      .size(px(64.))
      .rounded(px(12.))
      .bg(rgb(if c.dark { 0x1a1a1a } else { 0xdedee3 }))
      .text_size(px(26.))
      .line_height(px(32.))
      .font_weight(FontWeight::MEDIUM)
      .child(
        profile
          .name
          .chars()
          .next()
          .unwrap_or_default()
          .to_uppercase()
          .to_string(),
      )
      .child(
        div()
          .absolute()
          .right(px(-7.))
          .bottom(px(-7.))
          .size(px(22.))
          .rounded_full()
          .bg(c.surface)
          .flex()
          .items_center()
          .justify_center()
          .child(div().rounded_full().size(px(14.)).bg(rgb(0x00bc7d))),
      );
    div()
      .flex()
      .items_center()
      .flex_shrink_0()
      .gap(px(14.))
      .px(px(2.))
      .py(px(4.))
      .child(avatar)
      .child(
        div()
          .flex()
          .flex_col()
          .min_w_0()
          .gap(px(2.))
          .child(
            div()
              .truncate()
              .text_size(px(28.))
              .line_height(px(32.2))
              .pb(px(2.))
              .font_weight(FontWeight::SEMIBOLD)
              .child(profile.name),
          )
          .child(
            div()
              .truncate()
              .text_color(c.secondary)
              .child(profile.subtitle),
          ),
      )
  }

  // Preview only: hover and roll, but no device, credential or account commands.
  fn account_pill(
    &self,
    id: &'static str,
    label: &'static str,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let c = self.colors;
    let active = self.hovered_pill == Some(id);
    let session = id == "account-device";
    let action = match id {
      "account-device" => Action::Device,
      "account-email" => Action::Email,
      _ => Action::Password,
    };
    let armed = session && self.account_dialog.is(action);
    let active = active || armed;
    let shown = if armed {
      "Sign out iOS"
    } else if session && active {
      "Sign out"
    } else {
      label
    };
    let tint = if session {
      c.danger_text
    } else {
      rgb(if c.dark { 0x00d492 } else { 0x009966 })
    };
    let duration = Duration::from_millis(300);
    let bg = color_transition(
      (id, "bg"),
      if armed {
        c.danger_fill
      } else if active {
        if session {
          c.danger_tint
        } else {
          Rgba {
            a: 0.15,
            ..rgb(0x00bc7d)
          }
        }
      } else {
        c.fill
      },
      duration,
      Easing::EaseOut,
      window,
      cx,
    );
    let fg = color_transition(
      (id, "fg"),
      if armed {
        rgb(0xffffff)
      } else if active {
        tint
      } else {
        c.secondary
      },
      duration,
      Easing::EaseOut,
      window,
      cx,
    );
    let layers = TextSwap::sample(
      (id, "roll"),
      u64::from(active) + u64::from(armed),
      shown,
      if session { CONFIRM_SWAP } else { PILL_SWAP },
      true,
      window,
      cx,
    );
    let width = transition(
      (id, "width"),
      measure_text(
        if armed { shown } else { label },
        13.,
        FontWeight::MEDIUM,
        window,
      ) + px(24.),
      smooth(Duration::from_millis(300)),
      window,
      cx,
    );
    div().flex_shrink_0().child(
      div()
        .id(id)
        .when(!self.passive_body, |element| element.cursor_pointer())
        .when(!self.passive_body, |element| {
          element.press_motion(window, cx)
        })
        .when(!self.passive_body, |element| {
          element.on_click(cx.listener(move |v, _, _, cx| {
            if session {
              v.pill_settle(id, cx);
            }
            v.preview_action(action, cx)
          }))
        })
        .relative()
        .w(width)
        .h(px(30.))
        .rounded_full()
        .overflow_hidden()
        .bg(bg)
        .text_color(fg)
        .font_weight(FontWeight::MEDIUM)
        .when(!self.passive_body, |element| {
          element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
            if !*on {
              view.pill_leave(id, None, cx);
              if session && view.account_dialog.is(action) {
                view.account_dialog.dismiss();
                cx.notify();
              }
            } else if session {
              view.pill_enter(id, cx);
            } else {
              view.pill_settle(id, cx);
            }
          }))
        })
        .when(session, |pill| {
          pill.when(!self.passive_body, |element| {
            element.on_mouse_move(
              cx.listener(move |view, event: &gpui::MouseMoveEvent, _, cx| {
                view.pill_move(id, event.position, cx);
              }),
            )
          })
        })
        .children(layers.into_iter().map(|layer| {
          div()
            .absolute()
            .left_0()
            .right_0()
            .top(px(layer.frame.y))
            .h(px(30.))
            .flex()
            .items_center()
            .justify_center()
            .opacity(layer.frame.opacity)
            .child(layer.frame.label(layer.text).whitespace_nowrap())
        })),
    )
  }

  fn account_exit(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    const ID: &str = "account-other-devices";
    const LABEL: &str = "Sign out of others";
    let c = self.colors;
    let armed = self.account_dialog.is(Action::Others);
    let open = armed || self.hovered_pill == Some(ID);
    let target = if open {
      measure_text(LABEL, 12., FontWeight::MEDIUM, window) + px(42.)
    } else {
      px(32.)
    };
    let width = transition(
      (ID, "width"),
      target,
      smooth(Duration::from_millis(400)),
      window,
      cx,
    );
    let alpha = transition(
      (ID, "label"),
      if open { 1_f32 } else { 0. },
      smooth(Duration::from_millis(300)),
      window,
      cx,
    );
    div().mr(px(4.)).child(
      div()
        .id(ID)
        .when(!self.passive_body, |element| element.cursor_pointer())
        .when(!self.passive_body, |element| {
          element.press_motion(window, cx)
        })
        .when(!self.passive_body, |element| {
          element.on_click(cx.listener(|v, _, _, cx| v.preview_action(Action::Others, cx)))
        })
        .w(width)
        .h(px(28.))
        .flex()
        .items_center()
        .justify_end()
        .overflow_hidden()
        .rounded_full()
        .pr(px(4.))
        .text_size(px(12.))
        .font_weight(FontWeight::MEDIUM)
        .text_color(if armed {
          c.danger_text
        } else if open {
          c.primary
        } else {
          c.muted
        })
        .bg(Rgba {
          a: c.fill.a * alpha,
          ..if armed { c.danger_tint } else { c.fill }
        })
        .when(!self.passive_body, |element| {
          element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
            if *on {
              view.pill_settle(ID, cx);
            } else {
              view.pill_leave(ID, None, cx);
              if armed {
                view.account_dialog.dismiss();
                cx.notify();
              }
            }
          }))
        })
        .child(
          div()
            .relative()
            .flex_shrink_0()
            .left(px(8. * (1. - alpha)))
            .whitespace_nowrap()
            .opacity(alpha)
            .child(if armed { "Sign out 1 more" } else { LABEL }),
        )
        .child(
          div()
            .size(px(28.))
            .flex_shrink_0()
            .flex()
            .items_center()
            .justify_center()
            .child(
              self
                .wave_icon(
                  "settings/account-exit.svg",
                  if armed {
                    c.danger_text
                  } else if open {
                    c.primary
                  } else {
                    c.muted
                  },
                  move |p| {
                    if armed {
                      p.danger_text
                    } else if open {
                      p.primary
                    } else {
                      p.muted
                    }
                  },
                )
                .size(px(16.)),
            ),
        ),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn account_search_finds_reference_items_across_locales() {
    for query in [
      "account",
      "email",
      "devices",
      "sign-in methods",
      "delete account",
      "пароль",
      "urządzenia",
      "şifre",
    ] {
      assert!(matches_query(query), "{query}");
    }
    assert!(!matches_query("cache limit"));
    assert!(matches_signed_out(""));
    assert!(matches_signed_out("sign in"));
    assert!(matches_signed_out("recognized session"));
    assert!(!matches_signed_out("password"));
  }

  #[test]
  fn only_named_preview_modes_supply_a_synthetic_profile() {
    assert!(fixture("").is_none());
    assert!(fixture("signed-in").is_none());
    let preview = fixture("account-signed-in").unwrap();
    assert_eq!(preview.email, "fixture@example.invalid");
    assert!(!preview.has_password);
    assert!(fixture("account-password").unwrap().has_password);
  }
}
