use std::{
  io,
  mem::size_of,
  path::PathBuf,
  ptr::{null, null_mut},
  sync::atomic::{AtomicU8, Ordering},
  thread,
  time::{Duration, Instant},
};

use windows_sys::{
  Win32::{
    Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WAIT_FAILED, WPARAM},
    Graphics::Gdi::*,
    System::LibraryLoader::GetModuleHandleW,
    UI::{HiDpi::*, WindowsAndMessaging::*},
  },
  core::w,
};

use crate::render::Renderer;

fn failure() -> String {
  format!(
    "Could not display Liner Setup: {}",
    io::Error::last_os_error()
  )
}

unsafe extern "system" fn procedure(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
  match msg {
    WM_NCHITTEST => HTCAPTION as LRESULT,
    // closing the window cannot cancel a commit already in progress
    WM_CLOSE => 0,
    WM_DPICHANGED => {
      // windows owns the suggested rect until this callback returns
      unsafe {
        let r = &*(lp as *const RECT);
        SetWindowPos(
          hwnd,
          null_mut(),
          r.left,
          r.top,
          0,
          0,
          SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
        );
      }
      0
    }
    _ => unsafe { DefWindowProcW(hwnd, msg, wp, lp) },
  }
}

struct Window(HWND);

impl Drop for Window {
  fn drop(&mut self) {
    unsafe {
      DestroyWindow(self.0);
    }
  }
}

fn dimensions(dpi: u32) -> SIZE {
  let px = |dip: u32| ((dip * dpi + 48) / 96) as i32;
  SIZE {
    cx: px(250),
    cy: px(264),
  }
}

impl Window {
  fn new() -> Result<Self, String> {
    unsafe {
      SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
      let class = WNDCLASSW {
        hInstance: GetModuleHandleW(null()),
        hCursor: LoadCursorW(null_mut(), IDC_ARROW),
        lpfnWndProc: Some(procedure),
        lpszClassName: w!("LinerSetup"),
        ..Default::default()
      };
      if RegisterClassW(&class) == 0 {
        return Err(failure());
      }
      let mut work = RECT::default();
      if SystemParametersInfoW(SPI_GETWORKAREA, 0, (&raw mut work).cast(), 0) == 0 {
        return Err(failure());
      }
      let size = dimensions(GetDpiForSystem());
      let hwnd = CreateWindowExW(
        WS_EX_LAYERED | WS_EX_APPWINDOW,
        class.lpszClassName,
        w!("Liner Setup"),
        WS_POPUP,
        (work.left + work.right - size.cx) / 2,
        (work.top + work.bottom - size.cy) / 2,
        size.cx,
        size.cy,
        null_mut(),
        null_mut(),
        class.hInstance,
        null(),
      );
      if hwnd.is_null() {
        return Err(failure());
      }
      Ok(Self(hwnd))
    }
  }

  fn wait(&self, ms: u32) -> Result<(), String> {
    unsafe {
      if MsgWaitForMultipleObjectsEx(0, null(), ms, QS_ALLINPUT, MWMO_INPUTAVAILABLE) == WAIT_FAILED
      {
        return Err(failure());
      }
      let mut msg = MSG::default();
      while PeekMessageW(&mut msg, null_mut(), 0, 0, PM_REMOVE) != 0 {
        if msg.message == WM_QUIT {
          return Err("Setup window closed.".into());
        }
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
      }
    }
    Ok(())
  }
}

struct Surface {
  dc: HDC,
  bitmap: HBITMAP,
  pixels: *mut u8,
  size: SIZE,
  renderer: Renderer,
  dpi: u32,
}

impl Drop for Surface {
  fn drop(&mut self) {
    // deleting the private memory dc first deselects its bitmap
    unsafe {
      DeleteDC(self.dc);
      DeleteObject(self.bitmap);
    }
  }
}

impl Surface {
  fn new(dpi: u32) -> Result<Self, String> {
    if dpi == 0 {
      return Err(failure());
    }
    let size = dimensions(dpi);
    let info = BITMAPINFO {
      bmiHeader: BITMAPINFOHEADER {
        biSize: size_of::<BITMAPINFOHEADER>() as u32,
        biWidth: size.cx,
        biHeight: -size.cy,
        biPlanes: 1,
        biBitCount: 32,
        biCompression: BI_RGB,
        ..Default::default()
      },
      ..Default::default()
    };
    let renderer = Renderer::new(size.cx as u32, size.cy as u32);
    unsafe {
      let dc = CreateCompatibleDC(null_mut());
      if dc.is_null() {
        return Err(failure());
      }
      let mut bits = null_mut();
      let bitmap = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
      let surface = Self {
        dc,
        bitmap,
        pixels: bits.cast(),
        size,
        renderer,
        dpi,
      };
      if bitmap.is_null() || bits.is_null() || SelectObject(dc, bitmap).is_null() {
        return Err(failure());
      }
      Ok(surface)
    }
  }

  fn draw(
    &mut self,
    window: &Window,
    elapsed: Duration,
    progress: u8,
    done: bool,
    calm: bool,
    opacity: u8,
  ) -> Result<(), String> {
    let bytes = self.renderer.frame(progress, done, elapsed, calm);
    let blend = BLENDFUNCTION {
      BlendOp: AC_SRC_OVER as u8,
      BlendFlags: 0,
      SourceConstantAlpha: opacity,
      AlphaFormat: AC_SRC_ALPHA as u8,
    };
    // top-down 32-bit dib rows have no padding; keep the copy bounded
    assert_eq!(
      bytes.len(),
      self.size.cx as usize * self.size.cy as usize * 4
    );
    unsafe {
      std::ptr::copy_nonoverlapping(bytes.as_ptr(), self.pixels, bytes.len());
      if UpdateLayeredWindow(
        window.0,
        null_mut(),
        null(),
        &self.size,
        self.dc,
        &POINT::default(),
        0,
        &blend,
        ULW_ALPHA,
      ) == 0
      {
        return Err(failure());
      }
    }
    Ok(())
  }
}

pub fn run() -> Result<PathBuf, String> {
  let window = Window::new()?;
  let mut surface = Surface::new(unsafe { GetDpiForWindow(window.0) })?;
  let mut animations = 1i32;
  unsafe {
    SystemParametersInfoW(
      SPI_GETCLIENTAREAANIMATION,
      0,
      (&raw mut animations).cast(),
      0,
    );
  }
  let calm = animations == 0;
  surface.draw(
    &window,
    Duration::ZERO,
    0,
    false,
    calm,
    if calm { 255 } else { 1 },
  )?;
  unsafe {
    ShowWindow(window.0, SW_SHOW);
  }
  let started = Instant::now();
  let progress = AtomicU8::new(0);
  // the backend must finish even if presentation fails; never orphan setup
  thread::scope(|scope| {
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    let progress = &progress;
    scope.spawn(move || {
      let result = crate::install(|n| progress.store(n, Ordering::Relaxed));
      let _ = tx.send(result);
    });
    let mut installed = None;
    let mut last = 0;
    let mut changed = started;
    let mut next = Instant::now();
    let mut completed = None;
    loop {
      let now = Instant::now();
      if installed.is_none() {
        use std::sync::mpsc::TryRecvError;
        match rx.try_recv() {
          Ok(result) => {
            let path = result?;
            if calm {
              return Ok(path);
            }
            installed = Some(path);
          }
          Err(TryRecvError::Empty) => (),
          Err(TryRecvError::Disconnected) => {
            return Err("Setup stopped unexpectedly.".into());
          }
        }
      }
      let done = installed.is_some();
      let n = if done {
        100
      } else {
        progress.load(Ordering::Relaxed).min(99)
      };
      let dpi = unsafe { GetDpiForWindow(window.0) };
      let resized = dpi != surface.dpi;
      if resized {
        surface = Surface::new(dpi)?;
      }
      if resized || n != last {
        changed = now;
      }
      // once the line settles, poll the worker without repainting a static window
      let idle = !done
        && !resized
        && n == last
        && (calm || now.duration_since(changed) > Duration::from_millis(450));
      if !idle && (resized || now >= next) {
        let elapsed = now.duration_since(started);
        let mut opacity = 1.0 - (1.0 - elapsed.as_secs_f32() / 0.177).max(0.0).powi(3);
        if done {
          let age = now.duration_since(*completed.get_or_insert(now));
          let fade = ((age.as_secs_f32() - 0.9) / 0.193).clamp(0.0, 1.0);
          if fade >= 1.0 {
            break;
          }
          opacity *= 1.0 - fade * fade * (3.0 - 2.0 * fade);
        }
        surface.draw(
          &window,
          elapsed,
          n,
          done,
          calm,
          if calm { 255 } else { (opacity * 255.0) as u8 },
        )?;
        next = now + Duration::from_micros(16667);
        last = n;
      }
      window.wait(if idle {
        50
      } else {
        next
          .saturating_duration_since(Instant::now())
          .as_micros()
          .div_ceil(1000) as u32
      })?;
    }
    installed.ok_or_else(|| "Setup stopped unexpectedly.".to_owned())
  })
}
