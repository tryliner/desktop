use std::{
  env,
  fs::{self, File, Permissions},
  io::{self, ErrorKind, Write},
  os::unix::fs::PermissionsExt,
  path::{Path, PathBuf},
};

const FILES: &[(&str, &[u8])] = &[
  ("icon.png", include_bytes!("../../../assets/icon.png")),
  ("LICENSE", include_bytes!("../../../LICENSE")),
  ("Inter-OFL.txt", include_bytes!("../assets/OFL-Inter.txt")),
  (
    "Montserrat-OFL.txt",
    include_bytes!("../../../assets/fonts/montserrat/OFL.txt"),
  ),
  (
    "Roboto-Flex-OFL.txt",
    include_bytes!("../../../assets/fonts/OFL-Roboto-Flex.txt"),
  ),
];
const OWNER: &[u8] = b"Liner GPUI setup v1\n";

fn data_home() -> io::Result<PathBuf> {
  let absolute = |name| {
    env::var_os(name)
      .map(PathBuf::from)
      .filter(|p| p.is_absolute())
  };
  absolute("XDG_DATA_HOME")
    .or_else(|| absolute("HOME").map(|p| p.join(".local/share")))
    .ok_or_else(|| io::Error::other("no absolute user data directory"))
}

fn desktop(dir: &Path) -> io::Result<String> {
  let path = dir
    .to_str()
    .filter(|s| !s.chars().any(char::is_control))
    .ok_or_else(|| io::Error::other("unsupported launcher path"))?;
  if path.contains('%') {
    return Err(io::Error::other(
      "the user data directory must not contain a percent sign",
    ));
  }
  // Exec is unescaped twice: first as a desktop string, then as a quoted argument.
  let mut exec = String::new();
  for c in path.chars() {
    match c {
      '\\' => exec.push_str(r"\\\\"),
      '"' | '$' | '`' => {
        exec.push_str(r"\\");
        exec.push(c);
      }
      _ => exec.push(c),
    }
  }
  let icon = path.replace('\\', "\\\\");
  Ok(format!(
    "[Desktop Entry]\nType=Application\nName=Liner GPUI\nExec=\"{exec}/liner\"\nIcon={icon}/icon.png\nTerminal=false\nCategories=AudioVideo;Audio;Player;\n"
  ))
}

pub fn install(payload: &[u8], progress: impl FnMut(u8)) -> io::Result<PathBuf> {
  install_at(&data_home()?, payload, progress)
}

fn owned(dir: &Path) -> io::Result<bool> {
  match dir.symlink_metadata() {
    Err(err) if err.kind() == ErrorKind::NotFound => Ok(false),
    Err(err) => Err(err),
    Ok(meta) if meta.is_dir() && fs::read(dir.join(".setup"))? == OWNER => Ok(true),
    _ => Err(io::Error::other("not a Liner GPUI installation")),
  }
}

fn install_at(home: &Path, payload: &[u8], mut progress: impl FnMut(u8)) -> io::Result<PathBuf> {
  if !payload.starts_with(b"\x7fELF") {
    return Err(io::Error::other("missing Linux application payload"));
  }
  let dir = home.join("liner-gpui");
  let entry = desktop(&dir)?;
  let menu = home.join("applications");
  fs::create_dir_all(&menu)?;
  let lock = File::open(home)?;
  lock.try_lock()?;
  let update = owned(&dir)?;
  let shortcut = menu.join("liner-gpui.desktop");
  let create = !shortcut.try_exists()?;
  if !create && (!update || fs::read(&shortcut)? != entry.as_bytes()) {
    return Err(io::Error::other(
      "launcher already exists and is not managed by setup",
    ));
  }

  let stage = tempfile::tempdir_in(home)?;
  let mut exe = File::create_new(stage.path().join("liner"))?;
  let mut written = 0;
  for chunk in payload.chunks(256 * 1024) {
    exe.write_all(chunk)?;
    written += chunk.len();
    progress((written as u64 * 95 / payload.len() as u64) as u8);
  }
  exe.set_permissions(Permissions::from_mode(0o755))?;
  exe.sync_all()?;
  drop(exe);
  let check = std::process::Command::new(stage.path().join("liner"))
    .arg("--version")
    .output()?;
  if !check.status.success() {
    return Err(io::Error::other(format!(
      "Liner failed its startup check ({}): {}",
      check.status,
      String::from_utf8_lossy(&check.stderr).trim()
    )));
  }
  for &(name, bytes) in FILES {
    fs::write(stage.path().join(name), bytes)?;
  }
  fs::write(stage.path().join(".setup"), OWNER)?;
  progress(98);

  let mut launcher = tempfile::NamedTempFile::new_in(&menu)?;
  launcher.write_all(entry.as_bytes())?;
  launcher
    .as_file()
    .set_permissions(Permissions::from_mode(0o644))?;
  if create {
    launcher.persist_noclobber(&shortcut)?;
  }
  // swap the executable last so a failed update leaves the old binary runnable.
  let commit = || -> io::Result<()> {
    if !update {
      return fs::rename(stage.path(), &dir);
    }
    for &(name, _) in FILES {
      fs::rename(stage.path().join(name), dir.join(name))?;
    }
    fs::rename(stage.path().join("liner"), dir.join("liner"))
  };
  if let Err(err) = commit() {
    if create {
      let _ = fs::remove_file(shortcut);
    }
    return Err(err);
  }
  progress(99);
  Ok(dir.join("liner"))
}

pub fn uninstall() -> io::Result<()> {
  uninstall_at(&data_home()?)
}

fn uninstall_at(home: &Path) -> io::Result<()> {
  if !home.try_exists()? {
    return Ok(());
  }
  let lock = File::open(home)?;
  lock.try_lock()?;
  let dir = home.join("liner-gpui");
  if !owned(&dir)? {
    return Ok(());
  }
  let shortcut = home.join("applications/liner-gpui.desktop");
  if shortcut.try_exists()? && fs::read_to_string(&shortcut)? == desktop(&dir)? {
    fs::remove_file(shortcut)?;
  }
  for name in FILES.iter().map(|f| f.0).chain(["liner"]) {
    match fs::remove_file(dir.join(name)) {
      Err(err) if err.kind() == ErrorKind::NotFound => (),
      result => result?,
    }
  }
  // keep ownership information if the directory also contains user files.
  for entry in fs::read_dir(&dir)? {
    if entry?.file_name() != ".setup" {
      return Ok(());
    }
  }
  fs::remove_file(dir.join(".setup"))?;
  match fs::remove_dir(dir) {
    Err(err) if err.kind() == ErrorKind::DirectoryNotEmpty => Ok(()),
    result => result,
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn install_replace_remove() -> io::Result<()> {
    let home = tempfile::tempdir()?;
    let invalid = home.path().join("user data 100%");
    assert!(desktop(&invalid).is_err());
    let root = home.path().join("user data $");
    let app = fs::read("/bin/true")?;
    let broken = fs::read("/bin/false")?;
    let mut steps = Vec::new();
    let exe = install_at(&root, &app, |p| steps.push(p))?;
    assert!(steps.is_sorted() && steps.ends_with(&[95, 98, 99]));
    assert_eq!(exe.metadata()?.permissions().mode() & 0o777, 0o755);
    let shortcut = root.join("applications/liner-gpui.desktop");
    assert!(fs::read_to_string(&shortcut)?.contains(r"data \\$"));
    let profile = exe.with_file_name("profile");
    fs::write(&profile, "keep")?;
    install_at(&root, &app, |_| {})?;
    assert_eq!(fs::read(&exe)?, app);
    assert!(install_at(&root, &broken, |_| {}).is_err());
    assert_eq!(fs::read(&exe)?, app);
    uninstall_at(&root)?;
    assert!(!shortcut.exists() && !exe.exists());
    install_at(&root, &app, |_| {})?;
    assert_eq!(fs::read_to_string(profile)?, "keep");
    Ok(())
  }

  #[test]
  fn leaves_unmanaged_paths_alone() -> io::Result<()> {
    let home = tempfile::tempdir()?;
    let root = home.path();
    let dir = root.join("liner-gpui");
    fs::create_dir(&dir)?;
    fs::write(dir.join("liner"), "unrelated")?;
    assert!(install_at(root, b"\x7fELF", |_| {}).is_err());
    assert!(uninstall_at(root).is_err());
    assert_eq!(fs::read_to_string(dir.join("liner"))?, "unrelated");
    Ok(())
  }
}
