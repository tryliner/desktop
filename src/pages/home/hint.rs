use std::{
  fs,
  path::{Path, PathBuf},
  time::Duration,
};

use gpui::{
  App, Div, Entity, FontWeight, PathBuilder, Rgba, Role, Window, canvas, div, point, prelude::*,
  px, rgb,
};
use gpui_base::motion::TransitionState;
use serde::{Deserialize, Serialize};

use super::{HomeState, UI_FONT};
use crate::shared::{config::Config, motion::smooth};

const FADE: Duration = Duration::from_millis(200);
const EXPAND: Duration = Duration::from_millis(220);
const HIDE_WIDTH: f32 = 43.;

#[derive(Default, Deserialize, Serialize)]
struct Flags {
  clicked: bool,
  hidden: bool,
}

pub(super) struct Hint {
  file: Option<PathBuf>,
  flags: Flags,
  fade: TransitionState<f32>,
  expand: TransitionState<f32>,
  primed: bool,
}

impl Hint {
  pub fn load() -> Self {
    let file = directories::BaseDirs::new().map(|dirs| {
      dirs
        .config_dir()
        .join(Config::from_env().app_id())
        .join("wave-hint.json")
    });
    let flags = file
      .as_deref()
      .and_then(|path| fs::read(path).ok())
      .and_then(|data| serde_json::from_slice(&data).ok())
      .unwrap_or_default();
    Self {
      file,
      flags,
      fade: Default::default(),
      expand: Default::default(),
      primed: false,
    }
  }

  pub fn note_configure(&mut self) {
    if !self.flags.clicked {
      self.flags.clicked = true;
      self.save();
    }
  }

  fn hide(&mut self) {
    if self.flags.clicked && !self.flags.hidden {
      self.flags.hidden = true;
      self.save();
    }
  }

  fn save(&self) {
    if let Some(path) = &self.file {
      let _ = write_flags(path, &self.flags);
    }
  }

  pub fn frame(&mut self, window: &mut Window, cx: &mut App) -> Frame {
    if !self.primed {
      self.primed = true;
      self.fade.sample(0., smooth(FADE), window, cx);
    }
    Frame {
      interactive: !self.flags.hidden,
      opacity: self
        .fade
        .sample(
          if self.flags.hidden { 0. } else { 1. },
          smooth(FADE),
          window,
          cx,
        )
        .value,
      expansion: self
        .expand
        .sample(
          if self.flags.clicked { 1. } else { 0. },
          smooth(EXPAND),
          window,
          cx,
        )
        .value,
      clicked: self.flags.clicked,
    }
  }
}

fn write_flags(path: &Path, flags: &Flags) -> std::io::Result<()> {
  let Some(dir) = path.parent() else {
    return Ok(());
  };
  fs::create_dir_all(dir)?;
  let file = tempfile::NamedTempFile::new_in(dir)?;
  serde_json::to_writer(file.as_file(), flags)?;
  file.persist(path)?;
  Ok(())
}

pub(super) struct Frame {
  interactive: bool,
  opacity: f32,
  expansion: f32,
  clicked: bool,
}

pub(super) fn element(
  f: Frame,
  state: &Entity<HomeState>,
  dark: bool,
  accent: Rgba,
  inert: bool,
) -> Div {
  let placement = div()
    .absolute()
    .left_0()
    .right_0()
    .bottom(px(-28.))
    .flex()
    .justify_center();
  if !f.interactive && f.opacity <= 0. {
    return placement;
  }
  let live = f.interactive && !inert;
  let bg = rgb(if dark { 0x141414 } else { 0xe6e6eb });
  let border = rgb(if dark { 0x1a1a1a } else { 0xe4e4e7 });
  let fg = rgb(if dark { 0xffffff } else { 0x18181b });
  let muted = Rgba {
    a: if dark { 0.70 } else { 0.65 },
    ..rgb(if dark { 0xffffff } else { 0 })
  };
  let click_state = state.clone();
  let hide_state = state.clone();
  placement.child(
    div()
      .id("my-wave-hint")
      .relative()
      .h(px(30.))
      .top(px(-4. * (1. - f.opacity)))
      .when(live, |tip| tip.role(Role::Tooltip))
      .opacity(f.opacity)
      .flex()
      .items_center()
      .rounded(px(8.))
      .border_1()
      .border_color(border)
      .bg(bg)
      .px(px(12.))
      .font_family(UI_FONT)
      .font_weight(FontWeight::MEDIUM)
      .text_size(px(13.))
      .line_height(px(13.))
      .text_color(fg)
      .whitespace_nowrap()
      .child(arrow(bg, border))
      .child(
        div()
          .id("my-wave-hint-configure")
          .flex()
          .items_center()
          .gap(px(6.))
          .child(div().text_color(accent).child("New!"))
          .child("Click to configure")
          .when(live, |button| {
            button
              .role(Role::Button)
              .tab_index(0)
              .cursor_pointer()
              .on_click(move |_, window, cx| {
                click_state.update(cx, |home, cx| home.open_settings(true, window, cx));
              })
          }),
      )
      .children(f.clicked.then(|| {
        div()
          .h_full()
          .w(px(HIDE_WIDTH * f.expansion))
          .overflow_hidden()
          .opacity(f.expansion)
          .child(
            div()
              .w(px(HIDE_WIDTH))
              .h_full()
              .flex()
              .items_center()
              .child(
                div()
                  .mx(px(7.))
                  .w(px(1.))
                  .h(px(12.))
                  .flex_shrink_0()
                  .bg(Rgba { a: 0.15, ..fg }),
              )
              .child(
                div()
                  .id("my-wave-hint-hide")
                  .text_color(muted)
                  .child("Hide")
                  .when(live, |button| {
                    button
                      .role(Role::Button)
                      .tab_index(0)
                      .cursor_pointer()
                      .hover(move |style| style.text_color(fg))
                      .on_click(move |_, _, cx| {
                        cx.stop_propagation();
                        hide_state.update(cx, |home, cx| {
                          home.hint.borrow_mut().hide();
                          cx.notify();
                        });
                      })
                  }),
              ),
          )
      })),
  )
}

fn arrow(bg: Rgba, border: Rgba) -> impl gpui::IntoElement {
  canvas(
    |_, _, _| (),
    move |bounds, (), window, _| {
      let p = |x: f32, y: f32| point(bounds.center().x + px(x - 6.), bounds.top() + px(y));
      let mut fill = PathBuilder::fill();
      fill.move_to(p(0., 6.));
      fill.line_to(p(5.1, 0.9));
      fill.cubic_bezier_to(p(6.9, 0.9), p(5.6, 0.4), p(6.4, 0.4));
      fill.line_to(p(12., 6.));
      fill.close();
      if let Ok(path) = fill.build() {
        window.paint_path(path, bg);
      }
      let mut line = PathBuilder::stroke(px(1.));
      line.move_to(p(0.7, 6.));
      line.line_to(p(5.2, 1.5));
      line.cubic_bezier_to(p(6.8, 1.5), p(5.65, 1.05), p(6.35, 1.05));
      line.line_to(p(11.3, 6.));
      if let Ok(path) = line.build() {
        window.paint_path(path, border);
      }
    },
  )
  .absolute()
  .left_0()
  .right_0()
  .top(px(-6.))
  .h(px(6.))
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn hide_is_unlocked_by_configuring_and_survives_reload() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("wave-hint.json");
    let mut hint = Hint {
      file: Some(path.clone()),
      flags: Flags::default(),
      fade: Default::default(),
      expand: Default::default(),
      primed: false,
    };
    hint.hide();
    assert!(!path.exists());
    hint.note_configure();
    hint.hide();
    let flags: Flags = serde_json::from_slice(&fs::read(path).unwrap()).unwrap();
    assert!(flags.clicked && flags.hidden);
  }
}
