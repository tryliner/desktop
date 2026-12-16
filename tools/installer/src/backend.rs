use std::{
  env,
  ffi::OsString,
  fs,
  io::{self, Write},
  path::PathBuf,
  process::Command,
  thread,
  time::Duration,
};

pub fn install(payload: &[u8], mut progress: impl FnMut(u8)) -> io::Result<PathBuf> {
  let local = env::var_os("LOCALAPPDATA")
    .map(PathBuf::from)
    .filter(|path| path.is_absolute())
    .ok_or_else(|| io::Error::other("Windows did not provide a local app data folder."))?;
  let destination = local.join("Programs").join("Liner GPUI");
  let mut dir_arg = OsString::from("/DIR=");
  dir_arg.push(&destination);

  let stage = tempfile::Builder::new().prefix("liner-setup-").tempdir()?;
  let setup = stage.path().join("payload.exe");
  let report = stage.path().join("progress.txt");
  progress(0);
  fs::File::create_new(&setup)?.write_all(payload)?;
  let mut child = Command::new(&setup)
    .current_dir(stage.path())
    .args([
      "/SP-",
      "/VERYSILENT",
      "/SUPPRESSMSGBOXES",
      "/NORESTART",
      "/RESTARTEXITCODE=3010",
    ])
    .arg(dir_arg)
    .spawn()?;

  let mut last = 0;
  loop {
    let status = child.try_wait()?;
    // the file is private to this run and contains at most 99 short lines.
    if let Ok(data) = fs::read_to_string(&report)
      && let Some(percent) = latest_progress(&data, last)
    {
      progress(percent);
      last = percent;
    }
    if let Some(status) = status {
      if !status.success() {
        return Err(io::Error::other(format!(
          "Liner setup failed ({status}). Close Liner and try again."
        )));
      }
      break;
    }
    thread::sleep(Duration::from_millis(20));
  }

  let app = destination.join("liner.exe");
  if !app.is_file() {
    return Err(io::Error::other("Setup finished but liner.exe is missing."));
  }
  progress(100);
  Ok(app)
}

fn latest_progress(data: &str, last: u8) -> Option<u8> {
  // a read can race the last write. ignore the unfinished line.
  data
    .rsplit_once('\n')?
    .0
    .lines()
    .filter_map(|line| line.trim().parse::<u8>().ok())
    .filter(|&value| value > last && value < 100)
    .max()
}

#[cfg(test)]
mod tests {
  use super::latest_progress;

  #[test]
  fn progress_ignores_partial_stale_and_invalid_updates() {
    assert_eq!(latest_progress("16\r\n29\r\n4", 16), Some(29));
    assert_eq!(latest_progress("16\r\n29\r\n40\r\n", 29), Some(40));
    assert_eq!(latest_progress("65", 0), None);
    assert_eq!(latest_progress("18\n34\n12\n", 34), None);
    assert_eq!(latest_progress("bad\n100\n101\n", 0), None);
    assert_eq!(latest_progress("99\r\n100\r\n", 0), Some(99));
  }
}
