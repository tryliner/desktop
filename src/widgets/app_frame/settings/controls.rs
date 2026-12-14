use super::{Screen, Settings};
use crate::features::storage::{Category, GB, Preferences, SignOut, Usage, format_bytes};
use gpui::{
  Context, Div, FontWeight, Role, Stateful, Toggled, Window, div, prelude::*, px, rgb, svg,
};
use gpui_base::motion::{Spring, spring};
use std::time::Duration;

const SLIDE: Spring = Spring::new(Duration::from_millis(205));

impl Settings {
  pub(super) fn row(
    &self,
    title: &'static str,
    description: String,
    icon: Option<&'static str>,
    control: impl IntoElement,
  ) -> Div {
    let c = self.colors;
    div()
      .w_full()
      .flex()
      .flex_shrink_0()
      .items_center()
      .gap(px(14.))
      .min_h(px(58.))
      .px(px(16.))
      .py(px(10.))
      .when_some(icon, |row, path| {
        row.child(
          div()
            .flex()
            .items_center()
            .justify_center()
            .size(px(36.))
            .flex_shrink_0()
            .rounded(px(8.))
            .bg(c.fill)
            .child(svg().path(path).size(px(18.)).text_color(c.secondary)),
        )
      })
      .child(
        div()
          .flex_1()
          .min_w_0()
          .flex()
          .flex_col()
          .gap(px(3.))
          .child(
            div()
              .text_size(px(14.))
              .line_height(px(18.))
              .font_weight(FontWeight::MEDIUM)
              .child(title),
          )
          .child(
            div()
              .text_color(c.muted)
              .text_size(px(12.))
              .line_height(px(17.))
              .child(description),
          ),
      )
      .child(control)
  }

  pub(super) fn toggle(
    &self,
    liked: bool,
    checked: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let c = self.colors;
    let label = if liked {
      "Download automatically"
    } else {
      "Show cached songs in library"
    };
    let x = spring(label, px(if checked { 18. } else { 2. }), SLIDE, window, cx);
    div()
      .id(label)
      .role(Role::Switch)
      .aria_label(label)
      .aria_toggled(if checked {
        Toggled::True
      } else {
        Toggled::False
      })
      .tab_index(0)
      .cursor_pointer()
      .relative()
      .flex_shrink_0()
      .w(px(38.))
      .h(px(22.))
      .rounded_full()
      .bg(if checked { c.primary } else { c.hover })
      .child(
        div()
          .absolute()
          .left(x)
          .top(px(2.))
          .size(px(18.))
          .rounded_full()
          .bg(if checked { c.canvas } else { c.secondary }),
      )
      .on_click(cx.listener(move |view, _, _, cx| {
        view.change(
          |p| {
            if liked {
              p.download_likes = !checked
            } else {
              p.show_cached = !checked
            }
          },
          cx,
        )
      }))
  }

  pub(super) fn limits(
    &self,
    downloads: bool,
    prefs: &Preferences,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let (id, values, current) = if downloads {
      (
        "downloads-limit",
        [(2, 52.), (5, 52.), (20, 60.), (0, 69.)],
        prefs.download_limit,
      )
    } else {
      (
        "cache-limit",
        [(1, 49.), (3, 52.), (10, 60.), (0, 69.)],
        prefs.cache_limit,
      )
    };
    let enabled = !downloads || prefs.download_likes;
    let selected = values
      .iter()
      .position(|(gb, _)| *gb * GB == current)
      .unwrap_or(1);
    let mut group = self
      .segments(id, values.map(|(_, width)| width), selected, 2., window, cx)
      .when(!enabled, |g| g.opacity(0.45));
    for (index, (gb, width)) in values.into_iter().enumerate() {
      let label = if gb == 0 {
        "No limit".to_owned()
      } else {
        format!("{gb} GB")
      };
      group = group.child(
        self
          .option(id, index, width, label, selected == index)
          .font_weight(FontWeight::SEMIBOLD)
          .text_size(px(12.))
          .when(enabled, |button| {
            button
              .cursor_pointer()
              .tab_index(0)
              .on_click(cx.listener(move |view, _, _, cx| {
                view.change(
                  |p| {
                    if downloads {
                      p.download_limit = gb * GB
                    } else {
                      p.cache_limit = gb * GB
                    }
                  },
                  cx,
                );
              }))
          }),
      );
    }
    group
  }

  pub(super) fn sign_out(
    &self,
    choice: SignOut,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let options = [
      (SignOut::Ask, "Ask", 47.),
      (SignOut::Remove, "Remove", 74.),
      (SignOut::Keep, "Keep", 55.),
    ];
    let selected = options.iter().position(|(v, _, _)| *v == choice).unwrap();
    let mut group = self.segments(
      "on-sign-out",
      options.map(|(_, _, w)| w),
      selected,
      0.,
      window,
      cx,
    );
    for (index, (value, label, width)) in options.into_iter().enumerate() {
      group = group.child(
        self
          .option(
            "on-sign-out",
            index,
            width,
            label.to_owned(),
            index == selected,
          )
          .font_weight(FontWeight::MEDIUM)
          .cursor_pointer()
          .tab_index(0)
          .on_click(cx.listener(move |view, _, _, cx| view.change(|p| p.on_sign_out = value, cx))),
      );
    }
    group
  }

  fn segments<const N: usize>(
    &self,
    id: &'static str,
    widths: [f32; N],
    selected: usize,
    gap: f32,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Div {
    let widths = widths.map(|w| window.pixel_snap(px(w)));
    let gap = window.pixel_snap(px(gap));
    let offset = widths[..selected].iter().fold(px(0.), |x, w| x + *w + gap);
    let left = spring((id, "left"), offset, SLIDE, window, cx);
    let width = spring((id, "width"), widths[selected], SLIDE, window, cx);
    div()
      .flex()
      .relative()
      .flex_shrink_0()
      .p(px(3.))
      .gap(gap)
      .bg(self.colors.fill)
      .rounded(px(12.))
      .child(
        div()
          .absolute()
          .left(left + px(3.))
          .top(px(3.))
          .w(width)
          .h(px(28.))
          .bg(self.colors.hover)
          .rounded(px(8.)),
      )
  }

  fn option(
    &self,
    id: &'static str,
    index: usize,
    width: f32,
    label: String,
    active: bool,
  ) -> Stateful<Div> {
    let c = self.colors;
    div()
      .id((id, index))
      .role(Role::Button)
      .aria_selected(active)
      .aria_label(label.clone())
      .flex()
      .items_center()
      .justify_center()
      .w(px(width))
      .h(px(28.))
      .rounded(px(8.))
      .text_color(if active { c.primary } else { c.secondary })
      .hover(move |s| s.text_color(c.primary))
      .child(label)
  }

  pub(super) fn pill(
    &self,
    id: &'static str,
    label: &str,
    action: &'static str,
    enabled: bool,
    cx: &Context<Self>,
  ) -> Stateful<Div> {
    let c = self.colors;
    let active = enabled && self.hovered == Some(id);
    div()
      .id(id)
      .role(Role::Button)
      .aria_label(action)
      .flex_shrink_0()
      .flex()
      .items_center()
      .justify_center()
      .px(px(12.))
      .h(px(30.))
      .rounded_full()
      .bg(if active { c.hover } else { c.fill })
      .text_color(if active { c.primary } else { c.secondary })
      .font_weight(FontWeight::MEDIUM)
      .when(enabled, |b| {
        b.cursor_pointer()
          .tab_index(0)
          .on_hover(cx.listener(move |v, on: &bool, _, cx| {
            v.hovered = on.then_some(id);
            cx.notify();
          }))
      })
      .child(if active {
        action.to_owned()
      } else {
        label.to_owned()
      })
  }

  pub(super) fn size_action(
    &self,
    kind: Category,
    usage: Usage,
    cx: &Context<Self>,
  ) -> Stateful<Div> {
    let cache = kind == Category::Cache;
    let action = if cache { "Clear" } else { "Remove" };
    let label = format_bytes(usage.bytes);
    let enabled = usage.count > 0;
    let id = kind.folder();
    if self.armed == Some(kind) {
      let confirm = format!("{action} {label}");
      return div()
        .id(id)
        .role(Role::Button)
        .aria_label(confirm.clone())
        .tab_index(0)
        .cursor_pointer()
        .bg(rgb(0xd33645))
        .text_color(rgb(0xffffff))
        .rounded_full()
        .px(px(12.))
        .h(px(30.))
        .flex()
        .items_center()
        .child(confirm)
        .on_click(cx.listener(move |v, _, _, cx| v.confirm_clear(kind, cx)));
    }
    self
      .pill(id, &label, action, enabled, cx)
      .min_w(px(if cache { 61. } else { 74. }))
      .when(enabled, |button| {
        button.on_click(cx.listener(move |view, _, _, cx| view.confirm_clear(kind, cx)))
      })
  }

  pub(super) fn folder_button(
    &self,
    cache: bool,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Stateful<Div> {
    let id = if cache {
      "open-cache"
    } else {
      "open-downloads"
    };
    let c = self.colors;
    let hover = self.hovered == Some(id);
    let width = spring(id, px(if hover { 113. } else { 32. }), SLIDE, window, cx);
    div()
      .id(id)
      .role(Role::Button)
      .aria_label(if cache {
        "Open cache folder"
      } else {
        "Open downloads folder"
      })
      .tab_index(0)
      .cursor_pointer()
      .flex()
      .items_center()
      .justify_end()
      .rounded_full()
      .w(width)
      .h(px(28.))
      .pr(px(10.))
      .overflow_hidden()
      .gap(px(7.))
      .text_color(c.muted)
      .hover(move |s| s.bg(c.fill).text_color(c.primary))
      .on_hover(cx.listener(move |view, on: &bool, _, cx| {
        view.hovered = on.then_some(id);
        cx.notify();
      }))
      .on_click(cx.listener(move |view, _, _, cx| {
        if let Ok(store) = &view.store {
          match store.prepare() {
            Ok(root) => cx.open_with_system(&root.join(if cache { "cache" } else { "downloads" })),
            Err(e) => {
              view.error(e);
              cx.notify();
            }
          }
        }
      }))
      .when(width > px(34.), |b| {
        b.child(
          div()
            .flex_shrink_0()
            .text_size(px(12.))
            .whitespace_nowrap()
            .child("Open folder"),
        )
      })
      .child(
        svg()
          .path("settings/folder.svg")
          .size(px(16.))
          .flex_shrink_0(),
      )
  }

  pub(super) fn location(&self, cx: &Context<Self>) -> Div {
    let custom = self.store.as_ref().is_ok_and(|s| s.custom());
    div()
      .flex()
      .gap(px(8.))
      .flex_shrink_0()
      .when(custom, |row| {
        row.child(
          self
            .pill("reset-location", "Reset", "Reset", true, cx)
            .on_click(cx.listener(|view, _, _, cx| {
              view.screen = Screen::Move(None);
              cx.notify();
            })),
        )
      })
      .child(
        self
          .pill(
            "location",
            if custom { "Custom" } else { "Default" },
            "Change",
            true,
            cx,
          )
          .min_w(px(72.))
          .on_click(cx.listener(|view, _, _, cx| view.pick(cx))),
      )
  }
}
