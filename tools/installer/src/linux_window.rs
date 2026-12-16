use std::{
  ffi::{CString, c_char, c_int, c_void},
  path::PathBuf,
  ptr::null_mut,
  sync::atomic::{AtomicU8, Ordering},
  thread,
  time::{Duration, Instant},
};

use crate::render::Renderer;

const WIDTH: i32 = 250;
const HEIGHT: i32 = 264;

// GTK owns all widgets on the main thread. Link the runtime ABI directly;
// neither the installer nor its build host needs the GTK development SDK.
type Handle = *mut c_void;
type EventHandler = unsafe extern "C" fn(Handle, Handle, Handle) -> c_int;

#[link(name = "libgtk-3.so.0", kind = "dylib", modifiers = "+verbatim")]
unsafe extern "C" {
  fn gtk_init_check(argc: *mut c_int, argv: *mut *mut *mut c_char) -> c_int;
  fn gtk_window_new(kind: c_int) -> Handle;
  fn gtk_window_set_title(window: Handle, title: *const c_char);
  fn gtk_window_set_position(window: Handle, position: c_int);
  fn gtk_window_set_decorated(window: Handle, decorated: c_int);
  fn gtk_window_set_resizable(window: Handle, resizable: c_int);
  fn gtk_window_begin_move_drag(window: Handle, button: c_int, x: c_int, y: c_int, time: u32);
  fn gtk_widget_get_screen(widget: Handle) -> Handle;
  fn gtk_widget_set_visual(widget: Handle, visual: Handle);
  fn gtk_widget_set_app_paintable(widget: Handle, paintable: c_int);
  fn gtk_widget_set_opacity(widget: Handle, opacity: f64);
  fn gtk_widget_get_scale_factor(widget: Handle) -> c_int;
  fn gtk_widget_set_size_request(widget: Handle, width: c_int, height: c_int);
  fn gtk_widget_add_events(widget: Handle, events: c_int);
  fn gtk_widget_show_all(widget: Handle);
  fn gtk_widget_destroy(widget: Handle);
  fn gtk_image_new() -> Handle;
  fn gtk_image_set_from_surface(image: Handle, surface: Handle);
  fn gtk_container_add(container: Handle, child: Handle);
  fn gtk_settings_get_default() -> Handle;
  fn gtk_main_iteration_do(blocking: c_int) -> c_int;
  fn gtk_events_pending() -> c_int;
  fn gtk_message_dialog_new(
    parent: Handle,
    flags: c_int,
    kind: c_int,
    buttons: c_int,
    format: *const c_char,
    ...
  ) -> Handle;
  fn gtk_dialog_run(dialog: Handle) -> c_int;
}

#[link(name = "libgdk-3.so.0", kind = "dylib", modifiers = "+verbatim")]
unsafe extern "C" {
  fn gdk_screen_get_rgba_visual(screen: Handle) -> Handle;
  fn gdk_screen_is_composited(screen: Handle) -> c_int;
  fn gdk_event_get_button(event: Handle, button: *mut u32) -> c_int;
  fn gdk_event_get_root_coords(event: Handle, x: *mut f64, y: *mut f64) -> c_int;
  fn gdk_event_get_time(event: Handle) -> u32;
}

#[link(name = "libgobject-2.0.so.0", kind = "dylib", modifiers = "+verbatim")]
unsafe extern "C" {
  fn g_object_get(object: Handle, key: *const c_char, ...);
  fn g_signal_connect_data(
    object: Handle,
    signal: *const c_char,
    callback: EventHandler,
    data: Handle,
    destroy: Option<unsafe extern "C" fn(Handle, Handle)>,
    flags: c_int,
  ) -> usize;
}

#[link(name = "libcairo.so.2", kind = "dylib", modifiers = "+verbatim")]
unsafe extern "C" {
  fn cairo_image_surface_create(format: c_int, width: c_int, height: c_int) -> Handle;
  fn cairo_surface_status(surface: Handle) -> c_int;
  fn cairo_surface_destroy(surface: Handle);
  fn cairo_surface_set_device_scale(surface: Handle, x: f64, y: f64);
  fn cairo_image_surface_get_data(surface: Handle) -> *mut u8;
  fn cairo_surface_mark_dirty(surface: Handle);
}

fn init() -> bool {
  unsafe { gtk_init_check(null_mut(), null_mut()) != 0 }
}

pub fn show_error(message: &str) {
  if !init() {
    return;
  }
  let text = CString::new(message.replace('\0', " ")).unwrap();
  // GTK_MESSAGE_ERROR and GTK_BUTTONS_CLOSE. The message isn't a format string.
  unsafe {
    let dialog = gtk_message_dialog_new(null_mut(), 0, 3, 2, c"%s".as_ptr(), text.as_ptr());
    gtk_window_set_title(dialog, c"Liner Setup".as_ptr());
    gtk_dialog_run(dialog);
    gtk_widget_destroy(dialog);
  }
}

// A compositor close request must not interrupt a filesystem transaction.
unsafe extern "C" fn keep_open(_: Handle, _: Handle, _: Handle) -> c_int {
  1
}

unsafe extern "C" fn drag(window: Handle, event: Handle, _: Handle) -> c_int {
  let (mut button, mut x, mut y) = (0, 0., 0.);
  unsafe {
    if gdk_event_get_button(event, &mut button) != 0
      && button == 1
      && gdk_event_get_root_coords(event, &mut x, &mut y) != 0
    {
      gtk_window_begin_move_drag(window, 1, x as i32, y as i32, gdk_event_get_time(event));
      return 1;
    }
  }
  0
}

struct Window {
  widget: Handle,
  image: Handle,
  composited: bool,
  calm: bool,
}

impl Drop for Window {
  fn drop(&mut self) {
    unsafe { gtk_widget_destroy(self.widget) };
  }
}

impl Window {
  fn new() -> Result<Self, String> {
    if !init() {
      return Err(
        "Liner Setup needs a Wayland or X11 display. Use --silent for a headless install.".into(),
      );
    }
    unsafe {
      let widget = gtk_window_new(0);
      let screen = gtk_widget_get_screen(widget);
      let visual = gdk_screen_get_rgba_visual(screen);
      let composited = !visual.is_null() && gdk_screen_is_composited(screen) != 0;
      if composited {
        gtk_widget_set_visual(widget, visual);
      }
      gtk_widget_set_app_paintable(widget, 1);
      gtk_window_set_title(widget, c"Liner Setup".as_ptr());
      gtk_window_set_decorated(widget, 0);
      gtk_window_set_resizable(widget, 0);
      gtk_window_set_position(widget, 1); // center when the compositor permits it
      gtk_widget_add_events(widget, 1 << 8); // GDK_BUTTON_PRESS_MASK
      g_signal_connect_data(
        widget,
        c"button-press-event".as_ptr(),
        drag,
        null_mut(),
        None,
        0,
      );
      g_signal_connect_data(
        widget,
        c"delete-event".as_ptr(),
        keep_open,
        null_mut(),
        None,
        0,
      );
      let image = gtk_image_new();
      gtk_widget_set_size_request(image, WIDTH, HEIGHT);
      gtk_container_add(widget, image);
      let mut animate: c_int = 1;
      g_object_get(
        gtk_settings_get_default(),
        c"gtk-enable-animations".as_ptr(),
        &raw mut animate,
        null_mut::<c_char>(),
      );
      Ok(Self {
        widget,
        image,
        composited,
        calm: animate == 0,
      })
    }
  }

  fn scale(&self) -> i32 {
    unsafe { gtk_widget_get_scale_factor(self.widget).clamp(1, 4) }
  }

  fn draw(&self, scale: i32, bytes: &[u8], opacity: f64) -> Result<(), String> {
    let (w, h) = (WIDTH * scale, HEIGHT * scale);
    // GTK may retain the prior frame. Give Cairo its own tightly packed ARGB32
    // storage instead of borrowing the renderer's mutable BGRA scratch buffer.
    assert_eq!(bytes.len(), (w * h * 4) as usize);
    unsafe {
      let surface = cairo_image_surface_create(0, w, h);
      if cairo_surface_status(surface) != 0 {
        cairo_surface_destroy(surface);
        return Err("Couldn't allocate the Liner Setup window.".into());
      }
      let dest = cairo_image_surface_get_data(surface);
      std::ptr::copy_nonoverlapping(bytes.as_ptr(), dest, bytes.len());
      if !self.composited {
        // X11 without a compositor: matte the corners instead of showing the GTK theme.
        for pixel in std::slice::from_raw_parts_mut(dest, bytes.len())
          .as_chunks_mut::<4>()
          .0
        {
          if pixel[3] != 255 {
            let a = 255 - pixel[3] as u16;
            for (channel, bg) in pixel[..3].iter_mut().zip([24, 25, 24]) {
              *channel = channel.saturating_add(((bg * a + 127) / 255) as u8);
            }
            pixel[3] = 255;
          }
        }
      }
      cairo_surface_mark_dirty(surface);
      cairo_surface_set_device_scale(surface, scale.into(), scale.into());
      gtk_image_set_from_surface(self.image, surface);
      cairo_surface_destroy(surface);
      if self.composited {
        gtk_widget_set_opacity(self.widget, opacity);
      }
    }
    Ok(())
  }
}

// Keep the last measured value of each stage, not a queue of every buffer write.
// A fast SSD can finish the whole transaction before the first window event.
#[derive(Default)]
struct Milestones {
  copying: AtomicU8,
  finishing: AtomicU8,
}

impl Milestones {
  fn record(&self, n: u8) {
    let stage = if n < 90 {
      &self.copying
    } else {
      &self.finishing
    };
    stage.store(n.min(99), Ordering::Relaxed);
  }

  fn next(&self, shown: u8, can_roll: bool) -> u8 {
    let copy = self.copying.load(Ordering::Relaxed);
    let finish = self.finishing.load(Ordering::Relaxed);
    if shown >= 90 || (finish != 0 && can_roll && (shown != 0 || copy == 0)) {
      finish
    } else if shown != 0 || can_roll {
      copy
    } else {
      0
    }
  }
}

pub fn run() -> Result<PathBuf, String> {
  let window = Window::new()?;
  let mut scale = window.scale();
  let renderer = |s: i32| Renderer::new((WIDTH * s) as u32, (HEIGHT * s) as u32);
  let mut scene = renderer(scale);
  let calm = window.calm;
  window.draw(
    scale,
    scene.frame(0, false, Duration::ZERO, calm),
    if calm { 1. } else { 0. },
  )?;
  unsafe { gtk_widget_show_all(window.widget) };
  let start = Instant::now();
  let mut changed = start;
  let mut progress = 0;
  let mut installed = None;
  let milestones = Milestones::default();
  let mut next_roll = start + Duration::from_millis(177);
  let mut completed = None;
  thread::scope(|scope| {
    let mut worker = Some(scope.spawn(|| crate::install(|n| milestones.record(n))));
    loop {
      unsafe {
        while gtk_events_pending() != 0 {
          gtk_main_iteration_do(0);
        }
      }
      let now = Instant::now();
      let next_scale = window.scale();
      if next_scale != scale {
        scale = next_scale;
        scene = renderer(scale);
        changed = now;
      }
      if worker.as_ref().is_some_and(|job| job.is_finished()) {
        let path = worker
          .take()
          .unwrap()
          .join()
          .map_err(|_| "Setup stopped unexpectedly.")??;
        if calm {
          return Ok(path);
        }
        installed = Some(path);
      }
      let can_roll = calm || now >= next_roll;
      let n = milestones.next(progress, can_roll);
      if n != progress {
        if progress == 0 || (progress < 90 && n >= 90) {
          next_roll = now + Duration::from_millis(410);
        }
        progress = n;
        changed = now;
      } else if installed.is_some() && can_roll {
        completed.get_or_insert(now);
      }
      let age = now.duration_since(changed);
      let done = completed.is_some();
      let idle = !done && !age.is_zero() && (calm || age >= Duration::from_millis(450));
      if !idle {
        let elapsed = now.duration_since(start);
        let mut opacity = 1. - (1. - elapsed.as_secs_f64() / 0.177).max(0.).powi(3);
        if let Some(end) = completed {
          let fade = ((now.duration_since(end).as_secs_f64() - 0.9) / 0.193).clamp(0., 1.);
          if fade >= 1. {
            break;
          }
          opacity *= 1. - fade * fade * (3. - 2. * fade);
        }
        window.draw(
          scale,
          scene.frame(progress, done, elapsed, calm),
          if calm { 1. } else { opacity },
        )?;
      }
      let frame = if idle {
        Duration::from_millis(40)
      } else {
        Duration::from_micros(16667)
      };
      thread::sleep(frame.saturating_sub(now.elapsed()));
    }
    installed.ok_or_else(|| "Setup stopped unexpectedly.".to_owned())
  })
}

#[cfg(test)]
mod tests {
  use super::Milestones;

  #[test]
  fn fast_copies_do_not_skip_the_status_roll() {
    let stages = Milestones::default();
    for n in [3, 43, 87, 95, 98, 99] {
      stages.record(n);
    }
    assert_eq!(stages.next(0, false), 0);
    assert_eq!(stages.next(0, true), 87);
    assert_eq!(stages.next(87, false), 87);
    assert_eq!(stages.next(87, true), 99);
    assert_eq!(stages.next(99, false), 99);
    let single_chunk = Milestones::default();
    single_chunk.record(95);
    assert_eq!(single_chunk.next(0, true), 95);
  }
}
