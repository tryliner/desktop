use std::time::Duration;

use gpui::{
  Context, Div, FontWeight, Pixels, Rgba, Role, Window, div, prelude::*, px, relative, rgb,
};
use gpui_base::motion::{Easing, Transition, transition};

use super::Settings;
use crate::shared::{
  motion::{ACCENT_EASE, ControlMotion, color_transition},
  ui::{AccentTones, ThemePreference},
};

mod custom;
mod labels;

use labels::{LABELS, LANGUAGES, Label, Labels};

pub(super) struct Preview {
  language: usize,
  morph: bool,
  remember_bounds: bool,
  cached: bool,
  local: bool,
  pinned: bool,
  picker: custom::Picker,
}

impl Default for Preview {
  fn default() -> Self {
    Self {
      language: 0,
      morph: true,
      remember_bounds: false,
      cached: true,
      local: true,
      pinned: false,
      picker: custom::Picker::default(),
    }
  }
}

impl Preview {
  pub(super) fn dismiss(&mut self) -> bool {
    self.picker.dismiss()
  }
}

fn matches_row(query: &str, get: impl Fn(&Labels) -> Label) -> bool {
  query.is_empty()
    || LABELS.iter().any(|labels| {
      let (title, description) = get(labels);
      title.to_lowercase().contains(query) || description.to_lowercase().contains(query)
    })
}

fn matches_theme(query: &str) -> bool {
  matches_row(query, |labels| labels.theme)
    || LABELS.iter().any(|labels| {
      labels
        .modes
        .iter()
        .any(|mode| mode.to_lowercase().contains(query))
    })
}

fn matches_sidebar(query: &str) -> bool {
  LABELS
    .iter()
    .any(|labels| labels.sidebar.to_lowercase().contains(query))
}

pub(super) fn matches_query(query: &str) -> bool {
  matches_theme(query)
    || matches_sidebar(query)
    || matches_row(query, |labels| labels.language)
    || matches_row(query, |labels| labels.accent)
    || matches_row(query, |labels| labels.morph)
    || matches_row(query, |labels| labels.bounds)
    || matches_row(query, |labels| labels.cached)
    || matches_row(query, |labels| labels.local)
    || matches_row(query, |labels| labels.pinned)
}

const SWATCH_SIZE: f32 = 22.;
const SWATCH_GAP: f32 = 10.;
const RING_PAD: f32 = 4.;
// Snap the inset once per side, not the combined diameter. Otherwise at 110%
// a 33px ring encloses a 24px swatch with 4px above it and 5px below it.
struct AccentStrip {
  inset: Pixels,
  diameter: Pixels,
  offsets: [Pixels; Accent::ALL.len() + 1],
}

impl AccentStrip {
  fn new(snap: impl Fn(Pixels) -> Pixels) -> Self {
    let inset = snap(px(RING_PAD));
    Self {
      inset,
      diameter: snap(px(SWATCH_SIZE)) + inset * 2.,
      offsets: std::array::from_fn(|i| snap(px(i as f32 * (SWATCH_SIZE + SWATCH_GAP)))),
    }
  }

  fn width(&self) -> Pixels {
    self.offsets[Accent::ALL.len()] + self.diameter
  }
}

const LEGACY_ACCENT: u32 = 0xdcf4ca;
const DARK_INK: u32 = 0x10140d;

#[derive(Clone, Copy, PartialEq, Eq)]
pub(in crate::widgets) enum Accent {
  Mono,
  Preset(u32),
}

impl Accent {
  pub(super) const ALL: [Self; 9] = [
    Self::Mono,
    Self::Preset(0xfaff6e),
    Self::Preset(0x9fff57),
    Self::Preset(0xdcf4ca),
    Self::Preset(0x508bff),
    Self::Preset(0xfbcaff),
    Self::Preset(0xcaffe9),
    Self::Preset(0xff4545),
    Self::Preset(0x8d76ff),
  ];

  pub(super) fn label(self) -> &'static str {
    match self {
      Self::Mono => "Default",
      Self::Preset(0xfaff6e) => "Lemon",
      Self::Preset(0x9fff57) => "Lime",
      Self::Preset(0xdcf4ca) => "Pistachio",
      Self::Preset(0x508bff) => "Blue",
      Self::Preset(0xfbcaff) => "Pink",
      Self::Preset(0xcaffe9) => "Mint",
      Self::Preset(0xff4545) => "Red",
      Self::Preset(0x8d76ff) => "Violet",
      Self::Preset(_) => "Accent",
    }
  }

  /// Returns `{ fill, text, ink }` matching `accentTones` in Electron.
  pub(in crate::widgets) fn full_tones(self, dark: bool) -> AccentTones {
    match self {
      Self::Mono => {
        if dark {
          AccentTones {
            fill: rgb(0xffffff),
            text: rgb(0xffffff),
            ink: rgb(0x0a0a0a),
          }
        } else {
          AccentTones {
            fill: rgb(0x111111),
            text: rgb(0x111111),
            ink: rgb(0xffffff),
          }
        }
      }
      Self::Preset(hex) => {
        if dark {
          AccentTones {
            fill: rgb(hex),
            text: rgb(hex),
            ink: rgb(DARK_INK),
          }
        } else if hex == LEGACY_ACCENT {
          AccentTones {
            fill: rgb(0xc4e8a8),
            text: rgb(0x86b864),
            ink: rgb(DARK_INK),
          }
        } else {
          let (color, ink) = deep_tone(hex);
          AccentTones {
            fill: color,
            text: color,
            ink,
          }
        }
      }
    }
  }

  fn swatch(self, dark: bool) -> Rgba {
    self.full_tones(dark).fill
  }
}

fn to_linear(channel: u8) -> f64 {
  let c = f64::from(channel) / 255.;
  if c <= 0.04045 {
    c / 12.92
  } else {
    ((c + 0.055) / 1.055).powf(2.4)
  }
}

fn from_linear(channel: f64) -> f32 {
  let c = channel.clamp(0., 1.);
  let v = if c <= 0.0031308 {
    12.92 * c
  } else {
    1.055 * c.powf(1. / 2.4) - 0.055
  };
  (v * 255.).round() as f32 / 255.
}

fn hex_to_oklch(hex: u32) -> (f64, f64) {
  let r = to_linear(((hex >> 16) & 255) as u8);
  let g = to_linear(((hex >> 8) & 255) as u8);
  let b = to_linear((hex & 255) as u8);
  let l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b).cbrt();
  let m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b).cbrt();
  let s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b).cbrt();
  let a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  let bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  (a.hypot(bb), bb.atan2(a))
}

fn oklch_to_linear(lightness: f64, chroma: f64, hue: f64) -> [f64; 3] {
  let a = chroma * hue.cos();
  let b = chroma * hue.sin();
  let l = (lightness + 0.3963377774 * a + 0.2158037573 * b).powi(3);
  let m = (lightness - 0.1055613458 * a - 0.0638541728 * b).powi(3);
  let s = (lightness - 0.0894841775 * a - 1.291485548 * b).powi(3);
  [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

fn deep_tone(hex: u32) -> (Rgba, Rgba) {
  let (c, h) = hex_to_oklch(hex);
  let degrees = (h.to_degrees() + 360.) % 360.;
  let bright = (85. ..=185.).contains(&degrees);
  let lightness = if bright { 0.76 } else { 0.62 };
  let mut chroma = c.max(0.16);
  let mut lin = oklch_to_linear(lightness, chroma, h);
  while !lin.iter().all(|&v| (-0.0005..=1.0005).contains(&v)) && chroma > 0.01 {
    chroma -= 0.004;
    lin = oklch_to_linear(lightness, chroma, h);
  }
  let color = Rgba {
    r: from_linear(lin[0]),
    g: from_linear(lin[1]),
    b: from_linear(lin[2]),
    a: 1.,
  };
  let ink = rgb(if bright { DARK_INK } else { 0xffffff });
  (color, ink)
}

#[derive(Clone, Copy)]
struct MockupPalette {
  window: Rgba,
  panel: Rgba,
  item: Rgba,
  dot: Rgba,
  lead: Rgba,
}

impl MockupPalette {
  fn target(dark: bool, picked: bool) -> Self {
    match (dark, picked) {
      (true, false) => Self {
        window: rgb(0x0f0f10),
        panel: rgb(0x171718),
        item: rgb(0x252527),
        dot: rgb(0x2c2c2f),
        lead: rgb(0x5a5a5e),
      },
      (true, true) => Self {
        window: rgb(0x0b0b0c),
        panel: rgb(0x1a1a1b),
        item: rgb(0x36363a),
        dot: rgb(0x404044),
        lead: rgb(0xededef),
      },
      (false, false) => Self {
        window: rgb(0xf4f4f5),
        panel: rgb(0xffffff),
        item: rgb(0xececee),
        dot: rgb(0xe0e0e3),
        lead: rgb(0xc2c2c7),
      },
      (false, true) => Self {
        window: rgb(0xeeeef0),
        panel: rgb(0xffffff),
        item: rgb(0xdcdce0),
        dot: rgb(0xcfcfd4),
        lead: rgb(0x3f3f46),
      },
    }
  }

  fn animated(
    id: &'static str,
    dark: bool,
    picked: bool,
    window: &mut Window,
    cx: &mut gpui::App,
  ) -> Self {
    let target = Self::target(dark, picked);
    let dur = Duration::from_millis(200);
    let c = |slot, color, window: &mut Window, cx: &mut gpui::App| {
      color_transition((id, slot), color, dur, Easing::EaseOut, window, cx)
    };
    Self {
      window: c("win", target.window, window, cx),
      panel: c("panel", target.panel, window, cx),
      item: c("item", target.item, window, cx),
      dot: c("dot", target.dot, window, cx),
      lead: c("lead", target.lead, window, cx),
    }
  }
}

fn window_mockup(
  id: &'static str,
  dark: bool,
  picked: bool,
  window: &mut Window,
  cx: &mut gpui::App,
) -> Div {
  let p = MockupPalette::animated(id, dark, picked, window, cx);
  div()
    .size_full()
    .flex()
    .gap(px(5.))
    .p(px(5.))
    // GPUI clips overflowing children to a rectangle; round the painted window too.
    .rounded(px(10.))
    .bg(p.window)
    .child(
      div()
        .w(relative(0.09))
        .h_full()
        .flex()
        .flex_col()
        .items_center()
        .gap(px(8.))
        .py(px(6.))
        .child(div().size(px(7.)).rounded_full().bg(p.lead))
        .child(div().size(px(7.)).rounded_full().bg(p.dot))
        .child(div().size(px(7.)).rounded_full().bg(p.dot))
        .child(div().flex_1())
        .child(div().size(px(7.)).rounded_full().bg(p.dot)),
    )
    .child(
      div()
        .flex_1()
        .min_w_0()
        .h_full()
        .flex()
        .flex_col()
        .gap(px(5.))
        .child(
          div()
            .flex_1()
            .flex()
            .flex_col()
            .gap(px(7.))
            .rounded(px(7.))
            .p(px(8.))
            .bg(p.panel)
            .child(
              div()
                .h(px(7.))
                .w(relative(0.4))
                .flex_shrink_0()
                .rounded_full()
                .bg(if picked { p.lead } else { p.dot }),
            )
            .child(
              div()
                .flex_1()
                .grid()
                .grid_cols(3)
                .gap(px(6.))
                .child(div().rounded(px(5.)).bg(p.item))
                .child(div().rounded(px(5.)).bg(p.item))
                .child(div().rounded(px(5.)).bg(p.item)),
            ),
        )
        .child(
          div()
            .h(px(20.))
            .flex_shrink_0()
            .flex()
            .items_center()
            .gap(px(6.))
            .rounded(px(6.))
            .px(px(5.))
            .bg(p.panel)
            .child(div().size(px(11.)).rounded(px(3.)).bg(p.item))
            .child(div().h(px(5.)).flex_1().rounded_full().bg(p.dot)),
        ),
    )
}

impl Settings {
  fn theme_picker(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let [system, light, dark] = LABELS[self.appearance_preview.language].modes;
    let options = [
      (ThemePreference::System, "theme-system", system),
      (ThemePreference::Light, "theme-light", light),
      (ThemePreference::Dark, "theme-dark", dark),
    ];
    div()
      .grid()
      .grid_cols(3)
      .gap(px(14.))
      .children(options.into_iter().map(|(mode, id, label)| {
        let picked = self.theme == mode;
        let hovered = self.hovered_theme == Some(mode);
        let frame_alpha = if picked {
          0.11
        } else if hovered {
          0.08
        } else {
          0.05
        };
        let frame_bg = color_transition(
          (id, "frame"),
          Rgba {
            a: frame_alpha,
            ..c.primary
          },
          Duration::from_millis(200),
          Easing::EaseOut,
          window,
          cx,
        );
        let label_fg = color_transition(
          (id, "label"),
          if picked {
            c.primary
          } else if hovered {
            c.secondary
          } else {
            c.muted
          },
          Duration::from_millis(200),
          Easing::EaseOut,
          window,
          cx,
        );
        let preview = match mode {
          ThemePreference::System => div()
            .relative()
            .w_full()
            .aspect_ratio(16. / 9.)
            .rounded(px(10.))
            .overflow_hidden()
            .child(
              div()
                .absolute()
                .top_0()
                .bottom_0()
                .left_0()
                .w(relative(0.5))
                .overflow_hidden()
                .child(
                  div()
                    .absolute()
                    .top_0()
                    .bottom_0()
                    .left_0()
                    .w(relative(2.))
                    .child(window_mockup("sys-light", false, picked, window, cx)),
                ),
            )
            .child(
              div()
                .absolute()
                .top_0()
                .bottom_0()
                .right_0()
                .w(relative(0.5))
                .overflow_hidden()
                .child(
                  div()
                    .absolute()
                    .top_0()
                    .bottom_0()
                    .left(relative(-1.))
                    .w(relative(2.))
                    .child(window_mockup("sys-dark", true, picked, window, cx)),
                ),
            ),
          ThemePreference::Light => div()
            .w_full()
            .aspect_ratio(16. / 9.)
            .rounded(px(10.))
            .overflow_hidden()
            .child(window_mockup("card-light", false, picked, window, cx)),
          ThemePreference::Dark => div()
            .w_full()
            .aspect_ratio(16. / 9.)
            .rounded(px(10.))
            .overflow_hidden()
            .child(window_mockup("card-dark", true, picked, window, cx)),
        };

        div()
          .id(id)
          .when(!self.passive_body, |element| {
            element.role(Role::RadioButton)
          })
          .when(!self.passive_body, |element| element.aria_label(label))
          .when(!self.passive_body, |element| {
            element.aria_toggled(if picked {
              gpui::Toggled::True
            } else {
              gpui::Toggled::False
            })
          })
          .when(!self.passive_body, |element| element.tab_index(0))
          .when(!self.passive_body, |element| element.cursor_pointer())
          .flex()
          .flex_col()
          .gap(px(10.))
          .when(!self.passive_body, |element| {
            element.on_hover(cx.listener(move |view, on: &bool, _, cx| {
              if *on {
                view.hovered_theme = Some(mode);
              } else if view.hovered_theme == Some(mode) {
                view.hovered_theme = None;
              }
              cx.notify();
            }))
          })
          .when(!self.passive_body, |element| {
            element.on_click(
              cx.listener(move |view, event: &gpui::ClickEvent, window, cx| {
                view.reveal.start(
                  view.theme.resolve(window.appearance()),
                  mode.resolve(window.appearance()),
                  event,
                  window,
                  cx,
                );
                view.theme = mode;
                view.colors =
                  super::Palette::new(view.theme.resolve(window.appearance()), view.accent);
                view.sync_editor_style(window, cx, false);
                cx.emit(super::Changed);
                cx.notify();
              }),
            )
          })
          .child(
            div()
              .w_full()
              .rounded(px(16.))
              .p(px(6.))
              .bg(frame_bg)
              .child(preview),
          )
          .child(
            div()
              .pl(px(4.))
              .text_size(px(13.))
              .font_weight(if picked {
                FontWeight::SEMIBOLD
              } else {
                FontWeight::MEDIUM
              })
              .text_color(label_fg)
              .child(label),
          )
      }))
  }

  fn accent_picker(&self, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let dark = self.colors.dark;
    let index = Accent::ALL
      .iter()
      .position(|a| *a == self.accent)
      .unwrap_or(Accent::ALL.len());
    let strip = AccentStrip::new(|value| window.pixel_snap(value));
    let target_x = strip.offsets[index];
    let ring_x = transition(
      "accent-ring-x",
      target_x,
      Transition::new(Duration::from_millis(200)).easing(ACCENT_EASE),
      window,
      cx,
    );
    let ring_color = color_transition(
      "accent-ring-color",
      self.accent.swatch(dark),
      Duration::from_millis(200),
      ACCENT_EASE,
      window,
      cx,
    );

    div()
      .relative()
      .flex_shrink_0()
      .w(strip.width())
      .mx(-strip.inset)
      .h(strip.diameter)
      .child(
        div()
          .absolute()
          .left(ring_x)
          .top_0()
          .size(strip.diameter)
          .rounded_full()
          .border_2()
          .border_color(ring_color),
      )
      .children(Accent::ALL.into_iter().enumerate().map(|(i, accent)| {
        let selected = accent == self.accent;
        div()
          .id(("accent-swatch", i))
          .when(!self.passive_body, |element| {
            element.pointer_motion(window, cx)
          })
          .when(!self.passive_body, |element| {
            element.role(Role::RadioButton)
          })
          .when(!self.passive_body, |element| {
            element.aria_label(accent.label())
          })
          .when(!self.passive_body, |element| {
            element.aria_toggled(if selected {
              gpui::Toggled::True
            } else {
              gpui::Toggled::False
            })
          })
          .when(!self.passive_body, |element| element.tab_index(0))
          .when(!self.passive_body, |element| element.cursor_pointer())
          .absolute()
          .left(strip.offsets[i] + strip.inset)
          .top(strip.inset)
          .size(px(SWATCH_SIZE))
          .rounded_full()
          .bg(accent.swatch(dark))
          .when(!self.passive_body, |element| {
            element.on_click(cx.listener(move |view, _, _, cx| {
              view.appearance_preview.dismiss();
              view.accent = accent;
              cx.emit(super::Changed);
              cx.notify();
            }))
          })
      }))
      .child(self.custom_swatch(index == Accent::ALL.len(), window, cx))
  }

  pub(super) fn appearance(&self, query: &str, window: &mut Window, cx: &mut Context<Self>) -> Div {
    let c = self.colors;
    let preview = &self.appearance_preview;
    let labels = &LABELS[preview.language];
    let regular = if query == "appearance" { "" } else { query };
    let sidebar = if matches_sidebar(regular) {
      ""
    } else {
      regular
    };
    let mut general = Vec::new();
    if matches_row(regular, |l| l.language) {
      let (label, desc) = labels.language;
      let width = f32::from(super::controls::measure_text(
        LANGUAGES[preview.language],
        13.,
        FontWeight::MEDIUM,
        window,
      )) + 44.;
      let menu = self.menu_select(
        label,
        LANGUAGES,
        preview.language,
        width.max(130.),
        true,
        window,
        cx,
        |view, selected, cx| {
          view.appearance_preview.language = selected;
          cx.notify();
        },
      );
      general.push(self.setting_row(label, desc.into(), None, menu, window, cx));
    }
    if matches_theme(regular) {
      let (caption, c) = self.theme_label("theme-caption");
      general.push(
        div()
          .flex()
          .flex_col()
          .gap(px(12.))
          .px(px(16.))
          .py(px(10.))
          .flex_shrink_0()
          .child(
            caption
              .flex()
              .flex_col()
              .gap(px(3.))
              .child(
                div()
                  .text_size(px(14.))
                  .line_height(px(18.))
                  .font_weight(FontWeight::MEDIUM)
                  .child(labels.theme.0),
              )
              .child(
                div()
                  .text_size(px(12.))
                  .line_height(px(17.))
                  .text_color(c.muted)
                  .child(labels.theme.1),
              ),
          )
          .child(self.theme_picker(window, cx)),
      );
    }
    if matches_row(regular, |l| l.accent) {
      general.push(self.setting_row(
        labels.accent.0,
        labels.accent.1.into(),
        None,
        self.accent_picker(window, cx),
        window,
        cx,
      ));
    }

    // Desktop Electron exposes setRememberWindowBounds on every OS. These
    // switches preview its controls only; they never alter window or library state.
    let mut shortcuts = Vec::new();
    type Toggle = (fn(&Labels) -> Label, bool, fn(&mut Preview) -> &mut bool);
    let primary: [Toggle; 2] = [
      (|l| l.morph, preview.morph, |p| &mut p.morph),
      (
        |l| l.bounds,
        preview.remember_bounds,
        |p| &mut p.remember_bounds,
      ),
    ];
    let library: [Toggle; 3] = [
      (|l| l.cached, preview.cached, |p| &mut p.cached),
      (|l| l.local, preview.local, |p| &mut p.local),
      (|l| l.pinned, preview.pinned, |p| &mut p.pinned),
    ];
    for (rows, toggles, filter) in [
      (&mut general, primary.as_slice(), regular),
      (&mut shortcuts, library.as_slice(), sidebar),
    ] {
      for &(copy, checked, field) in toggles {
        if !matches_row(filter, copy) {
          continue;
        }
        let (label, desc) = copy(labels);
        let control = self.setting_switch(label, checked, true, window, cx, move |view, cx| {
          let switch = field(&mut view.appearance_preview);
          *switch = !*switch;

          cx.notify();
        });
        rows.push(self.setting_row(label, desc.into(), None, control, window, cx));
      }
    }

    let card = |rows| {
      div()
        .flex()
        .flex_col()
        .flex_shrink_0()
        .py(px(4.))
        .bg(c.fill)
        .rounded(px(12.))
        .when_some(self.disk, |card, d| {
          d.paint(card, |a| {
            let palette = super::Palette::new(a, self.accent);
            palette.surface.blend(palette.fill)
          })
        })
        .children(rows)
    };
    let content = div()
      .flex()
      .flex_col()
      .w_full()
      .gap(px(28.))
      .px(px(20.))
      .pt(px(2.))
      .pb(px(20.))
      .when(!general.is_empty(), |body| body.child(card(general)))
      .when(!shortcuts.is_empty(), |body| {
        body.child(
          div()
            .flex()
            .flex_col()
            .flex_shrink_0()
            .gap(px(8.))
            .child(
              self
                .theme_label("appearance-sidebar")
                .0
                .px(px(2.))
                .line_height(px(20.))
                .text_size(px(14.))
                .font_weight(FontWeight::SEMIBOLD)
                .child(labels.sidebar),
            )
            .child(card(shortcuts)),
        )
      });
    div().flex_1().min_h_0().child(
      div()
        .id("appearance-scroll")
        .size_full()
        .map(|list| self.bind_body_scroll(list, cx.entity_id()))
        .child(content),
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn preview_defaults_and_search_match_appearance() {
    let preview = Preview::default();
    assert_eq!(LANGUAGES.len(), 11);
    assert_eq!(LANGUAGES.len(), LABELS.len());
    assert_eq!(preview.language, 0);
    assert!(preview.morph && preview.cached && preview.local);
    assert!(!preview.remember_bounds && !preview.pinned);
    for term in [
      "accent color",
      "popup",
      "window size",
      "cached songs",
      "only pinned",
      "тёмная",
      "боковая панель",
      "język",
      "interfaz",
    ] {
      assert!(matches_query(term), "{term}");
    }
    assert!(!matches_query("sign-in methods"));
  }

  #[test]
  fn selected_ring_and_swatch_share_a_device_pixel_center() {
    for scale in [1., 1.1, 1.125, 1.25, 1.5, 1.75, 2.] {
      // Work directly in device pixels, with GPUI's half-toward-zero rounding.
      let snap = |value: Pixels| px((f32::from(value) * scale - 0.5_f32).ceil());
      let strip = AccentStrip::new(snap);
      let swatch = snap(px(SWATCH_SIZE));
      let pad = snap(px(RING_PAD));
      assert_eq!(strip.diameter, swatch + pad * 2.);
      for (i, offset) in strip.offsets.iter().copied().enumerate() {
        let left = if i == Accent::ALL.len() {
          strip.width() - pad - swatch
        } else {
          offset + strip.inset
        };
        assert_eq!(offset + strip.diameter / 2., left + swatch / 2.);
      }
    }
  }

  #[test]
  fn accent_tones_match_electron_presets_and_custom() {
    fn check(accent: Accent, dark: bool, fill: u32, text: u32, ink: u32) {
      let expected = AccentTones {
        fill: rgb(fill),
        text: rgb(text),
        ink: rgb(ink),
      };
      assert_eq!(accent.full_tones(dark), expected);
    }
    check(Accent::Mono, true, 0xffffff, 0xffffff, 0x0a0a0a);
    check(Accent::Mono, false, 0x111111, 0x111111, 0xffffff);
    check(
      Accent::Preset(0xdcf4ca),
      false,
      0xc4e8a8,
      0x86b864,
      0x10140d,
    );
    check(
      Accent::Preset(0xcaffe9),
      false,
      0x12cf9e,
      0x12cf9e,
      0x10140d,
    );
    check(
      Accent::Preset(0x508bff),
      false,
      0x4680f3,
      0x4680f3,
      0xffffff,
    );
    check(
      Accent::Preset(0xf16821),
      false,
      0xdb5702,
      0xdb5702,
      0xffffff,
    );
    for hex in [0x508bff, 0xcaffe9, 0xf16821] {
      check(Accent::Preset(hex), true, hex, hex, 0x10140d);
    }
  }
}
