#![cfg_attr(windows, windows_subsystem = "windows")]

#[cfg(windows)]
mod backend;
#[cfg(any(windows, test))]
mod render;
#[cfg(windows)]
mod window;

#[cfg(any(windows, test))]
#[derive(Default)]
struct Options {
  silent: bool,
  no_launch: bool,
}

#[cfg(any(windows, test))]
impl Options {
  fn parse(args: impl IntoIterator<Item = std::ffi::OsString>) -> Result<Self, String> {
    let mut options = Self::default();
    for arg in args {
      match arg.to_str() {
        Some("--silent") => {
          options.silent = true;
          options.no_launch = true;
        }
        Some("--no-launch") => options.no_launch = true,
        _ => return Err(format!("Unknown option: {}", arg.to_string_lossy())),
      }
    }
    Ok(options)
  }
}

#[cfg(windows)]
fn install(progress: impl FnMut(u8)) -> Result<std::path::PathBuf, String> {
  let payload = include_bytes!(env!("LINER_SETUP_PAYLOAD"));
  if payload.is_empty() {
    return Err("Missing installer payload.".into());
  }
  backend::install(payload, progress).map_err(|error| error.to_string())
}

#[cfg(windows)]
fn run(options: Options) -> Result<(), String> {
  let executable = if options.silent {
    install(|_| {})?
  } else {
    window::run()?
  };

  if !options.no_launch {
    let directory = executable.parent().ok_or("Missing application directory")?;
    std::process::Command::new(&executable)
      .current_dir(directory)
      .spawn()
      .map_err(|error| format!("Liner was installed but could not start: {error}"))?;
  }
  Ok(())
}

#[cfg(windows)]
fn main() -> std::process::ExitCode {
  use windows_sys::Win32::UI::WindowsAndMessaging::{MB_ICONERROR, MB_OK, MessageBoxW};
  let silent = std::env::args_os().skip(1).any(|arg| arg == "--silent");
  match Options::parse(std::env::args_os().skip(1)).and_then(run) {
    Ok(()) => std::process::ExitCode::SUCCESS,
    Err(error) => {
      if silent {
        eprintln!("{error}");
      } else {
        let message: Vec<_> = error.encode_utf16().chain([0]).collect();
        // both strings are terminated and outlive the modal dialog
        unsafe {
          MessageBoxW(
            std::ptr::null_mut(),
            message.as_ptr(),
            windows_sys::w!("Liner Setup"),
            MB_OK | MB_ICONERROR,
          );
        }
      }
      std::process::ExitCode::FAILURE
    }
  }
}

#[cfg(not(windows))]
fn main() -> std::process::ExitCode {
  eprintln!("Liner Setup requires Windows.");
  std::process::ExitCode::FAILURE
}

#[cfg(test)]
mod tests {
  use super::Options;

  #[test]
  fn silent_installs_never_launch_the_player() {
    let options = Options::parse(["--silent".into()]).unwrap();
    assert!(options.silent && options.no_launch);
    let interactive = Options::parse(["--no-launch".into()]).unwrap();
    assert!(!interactive.silent && interactive.no_launch);
    let defaults = Options::parse([]).unwrap();
    assert!(!defaults.silent && !defaults.no_launch);
  }

  #[test]
  fn unknown_arguments_never_reach_the_installer() {
    assert!(Options::parse(["--silent".into(), "/DIR=elsewhere".into()]).is_err());
  }
}
