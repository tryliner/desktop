use std::{
  cell::Cell,
  fs,
  path::{Path, PathBuf},
};

use directories::BaseDirs;
use gpui::{
  App, Bounds, Pixels, TitlebarOptions, Window, WindowBackgroundAppearance, WindowBounds,
  WindowDecorations, WindowOptions,
};
use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

use super::geometry::{DEFAULT_SIZE, MIN_SIZE, centered, fit, minimum_for, overlap};

#[derive(Clone, Copy, Deserialize, Serialize)]
struct SavedWindow {
  bounds: Bounds<Pixels>,
  maximized: bool,
}

impl SavedWindow {
  fn read(path: &Path) -> Option<Self> {
    let saved: Self = serde_json::from_slice(&fs::read(path).ok()?).ok()?;
    (f32::from(saved.bounds.size.width) > 0. && f32::from(saved.bounds.size.height) > 0.)
      .then_some(saved)
  }

  fn write(&self, path: &Path) -> std::io::Result<()> {
    let parent = path
      .parent()
      .expect("window state lives in the app config directory");
    fs::create_dir_all(parent)?;
    let mut file = NamedTempFile::new_in(parent)?;
    serde_json::to_writer(file.as_file_mut(), self)?;
    file.persist(path)?;
    Ok(())
  }
}

pub struct WindowSession {
  path: Option<PathBuf>,
  saved: Cell<Option<SavedWindow>>,
  normal_bounds: Cell<Option<Bounds<Pixels>>>,
}

impl WindowSession {
  pub fn load(app_id: &str) -> Self {
    let path = (std::env::var("LINER_REMEMBER_WINDOW").as_deref() == Ok("1"))
      .then(BaseDirs::new)
      .flatten()
      .map(|dirs| dirs.config_dir().join(app_id).join("window-v1.json"));
    let saved = path.as_deref().and_then(SavedWindow::read);
    Self {
      path,
      saved: Cell::new(saved),
      normal_bounds: Cell::new(None),
    }
  }

  pub fn options(&self, title: &str, app_id: &str, cx: &App) -> WindowOptions {
    let saved = self.saved.get();
    let compositor_places_window =
      cfg!(target_os = "linux") && std::env::var_os("WAYLAND_DISPLAY").is_some();
    let matching_display = saved
      .filter(|_| !compositor_places_window)
      .and_then(|saved| {
        cx.displays()
          .into_iter()
          .map(|display| (overlap(saved.bounds, display.visible_bounds()), display))
          .filter(|(area, _)| *area > 0.)
          .max_by(|(left, _), (right, _)| left.total_cmp(right))
          .map(|(_, display)| display)
      });
    let display = matching_display.clone().or_else(|| cx.primary_display());

    let (bounds, minimum) = if let Some(display) = &display {
      let area = display.visible_bounds();
      let restored = saved.filter(|_| matching_display.is_some() || compositor_places_window);
      let bounds = match restored {
        Some(saved) if compositor_places_window => centered(saved.bounds.size, area),
        Some(saved) => fit(saved.bounds, area),
        None => centered(DEFAULT_SIZE, area),
      };
      self.normal_bounds.set(Some(bounds));
      let bounds = if restored.is_some_and(|saved| saved.maximized) {
        WindowBounds::Maximized(bounds)
      } else {
        WindowBounds::Windowed(bounds)
      };
      (bounds, minimum_for(area))
    } else {
      (WindowBounds::centered(None, DEFAULT_SIZE, cx), MIN_SIZE)
    };

    WindowOptions {
      window_bounds: Some(bounds),
      window_min_size: Some(minimum),
      display_id: display.map(|display| display.id()),
      titlebar: Some(TitlebarOptions {
        title: Some(title.into()),
        appears_transparent: cfg!(target_os = "windows"),
        ..Default::default()
      }),
      window_decorations: Some(WindowDecorations::Client),
      window_background: WindowBackgroundAppearance::Transparent,
      app_id: Some(app_id.into()),
      #[cfg(target_os = "linux")]
      icon: Some(std::sync::Arc::new(
        image::load_from_memory_with_format(
          include_bytes!("../../../../assets/icon.png"),
          image::ImageFormat::Png,
        )
        .expect("bundled Liner icon is a PNG")
        .into_rgba8(),
      )),
      ..Default::default()
    }
  }

  pub fn observe(&self, window: &Window) {
    if self.path.is_none() || window.is_fullscreen() {
      return;
    }
    let maximized = window.is_maximized();
    if !maximized {
      self
        .normal_bounds
        .set(Some(window.window_bounds().get_bounds()));
    }
    if let Some(bounds) = self.normal_bounds.get() {
      self.saved.set(Some(SavedWindow { bounds, maximized }));
    }
  }

  pub fn save(&self, window: &Window) {
    self.capture(window);
    if let (Some(path), Some(saved)) = (&self.path, self.saved.get())
      && let Err(error) = saved.write(path)
    {
      eprintln!("Could not save Liner window state: {error}");
    }
  }

  pub fn capture(&self, window: &Window) {
    self.observe(window);
    #[cfg(target_os = "linux")]
    if self.path.is_some()
      && !window.is_fullscreen()
      && !window.is_maximized()
      && let Some(mut saved) = self.saved.get()
      && let Some(origin) = x11_origin(window)
    {
      saved.bounds.origin = origin;
      self.normal_bounds.set(Some(saved.bounds));
      self.saved.set(Some(saved));
    }
  }
}

#[cfg(target_os = "linux")]
fn x11_origin(window: &Window) -> Option<gpui::Point<Pixels>> {
  use gpui::{point, px};
  use raw_window_handle::{HasWindowHandle, RawWindowHandle};
  use x11rb::{connection::Connection, protocol::xproto::ConnectionExt};

  let RawWindowHandle::Xcb(handle) = HasWindowHandle::window_handle(window).ok()?.as_raw() else {
    return None;
  };
  // ConfigureNotify can report client-relative coordinates after a reparent or resize.
  let (connection, screen) = x11rb::connect(None).ok()?;
  let root = connection.setup().roots.get(screen)?.root;
  let origin = connection
    .translate_coordinates(handle.window.get(), root, 0, 0)
    .ok()?
    .reply()
    .ok()?;
  let scale = window.scale_factor();
  Some(point(
    px(f32::from(origin.dst_x) / scale),
    px(f32::from(origin.dst_y) / scale),
  ))
}

#[cfg(test)]
mod tests {
  use super::*;
  use gpui::{point, px, size};

  #[test]
  fn replaces_the_saved_window_state() -> std::io::Result<()> {
    let dir = tempfile::tempdir()?;
    let path = dir.path().join("profile").join("window-v1.json");
    fs::create_dir_all(path.parent().unwrap())?;
    fs::write(&path, "invalid state")?;
    assert!(SavedWindow::read(&path).is_none());

    let bounds = Bounds::new(point(px(45.), px(60.)), size(px(1240.), px(820.)));
    SavedWindow {
      bounds,
      maximized: true,
    }
    .write(&path)?;

    let saved = SavedWindow::read(&path).unwrap();
    assert_eq!(saved.bounds, bounds);
    assert!(saved.maximized);
    Ok(())
  }
}
