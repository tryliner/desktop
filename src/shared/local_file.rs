use std::{
  fs::{self, File},
  io,
  path::Path,
};

pub(crate) enum SyncFile {
  No,
  BeforeReplace,
}

pub(crate) fn atomic_replace(
  path: &Path,
  sync: SyncFile,
  write: impl FnOnce(&mut File) -> io::Result<()>,
) -> io::Result<()> {
  let parent = path
    .parent()
    .filter(|parent| !parent.as_os_str().is_empty())
    .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "Missing destination directory"))?;
  fs::create_dir_all(parent)?;
  // Use the same volume so a failed write leaves the old file in place.
  let mut pending = tempfile::NamedTempFile::new_in(parent)?;
  write(pending.as_file_mut())?;
  if matches!(sync, SyncFile::BeforeReplace) {
    pending.as_file().sync_all()?;
  }
  pending.persist(path)?;
  Ok(())
}

#[cfg(test)]
mod tests {
  use std::io::Write;

  use super::*;

  #[test]
  fn a_failed_write_leaves_the_previous_file_and_no_temp_file() -> io::Result<()> {
    let dir = tempfile::tempdir()?;
    let path = dir.path().join("nested").join("local.json");
    atomic_replace(&path, SyncFile::No, |file| file.write_all(b"old"))?;

    let result = atomic_replace(&path, SyncFile::BeforeReplace, |file| {
      file.write_all(b"unfinished")?;
      Err(io::Error::other("write failed"))
    });
    assert!(result.is_err());
    assert_eq!(fs::read(&path)?, b"old");
    assert_eq!(fs::read_dir(path.parent().unwrap())?.count(), 1);

    atomic_replace(&path, SyncFile::BeforeReplace, |file| {
      file.write_all(b"new")
    })?;
    assert_eq!(fs::read(path)?, b"new");
    Ok(())
  }
}
