use super::{Category, Config, Overview, Storage, Usage};
use std::{
  fs, io,
  path::{Path, PathBuf},
};
use sysinfo::Disks;

fn free_bytes(path: &Path) -> Option<u64> {
  Disks::new_with_refreshed_list()
    .iter()
    .filter(|disk| path.starts_with(disk.mount_point()))
    .max_by_key(|disk| disk.mount_point().components().count())
    .map(|disk| disk.available_space())
}

fn directory(path: &Path) -> io::Result<()> {
  if path.is_symlink() {
    return Err(io::Error::other("Media folders cannot be symbolic links."));
  }
  fs::create_dir_all(path)
}

fn visit(
  path: &Path,
  work: &mut impl FnMut(&Path, fs::Metadata) -> io::Result<()>,
) -> io::Result<()> {
  for entry in fs::read_dir(path)? {
    let entry = entry?;
    let kind = entry.file_type()?;
    if kind.is_dir() {
      visit(&entry.path(), work)?;
    } else if kind.is_file() {
      work(&entry.path(), entry.metadata()?)?;
    } else {
      return Err(io::Error::other(
        "Cannot manage links or special files in media storage.",
      ));
    }
  }
  Ok(())
}

// Never recursively delete the source. A new download may have arrived
// during the copy, in which case remove_dir will leave it in place.
fn remove_empty_tree(path: &Path) -> io::Result<()> {
  for entry in fs::read_dir(path)? {
    let entry = entry?;
    if entry.file_type()?.is_dir() {
      remove_empty_tree(&entry.path())?;
    }
  }
  fs::remove_dir(path)
}

fn usage(path: &Path) -> io::Result<Usage> {
  let mut result = Usage::default();
  visit(path, &mut |_, meta| {
    result.bytes += meta.len();
    result.count += 1;
    Ok(())
  })?;
  Ok(result)
}

impl Storage {
  pub fn prepare(&self) -> io::Result<PathBuf> {
    if self.config.location.as_ref().is_some_and(|p| !p.is_dir()) {
      return Err(io::Error::other(
        "Storage location unavailable. Reconnect the drive.",
      ));
    }
    let root = self.root();
    directory(root.parent().unwrap())?;
    directory(&root)?;
    directory(&root.join("downloads"))?;
    for category in [
      Category::Liked,
      Category::Imported,
      Category::Shared,
      Category::Cache,
    ] {
      directory(&root.join(category.folder()))?;
    }
    root.canonicalize()
  }

  pub fn overview(&self) -> io::Result<Overview> {
    let root = self.prepare()?;
    let measure = |category: Category| usage(&root.join(category.folder()));
    Ok(Overview {
      liked: measure(Category::Liked)?,
      imported: measure(Category::Imported)?,
      shared: measure(Category::Shared)?,
      cache: measure(Category::Cache)?,
      free: free_bytes(&root),
    })
  }

  pub fn clear(&self, category: Category) -> io::Result<u64> {
    let path = self.prepare()?.join(category.folder());
    let mut files = Vec::new();
    visit(&path, &mut |file, meta| {
      files.push((file.to_owned(), meta.len()));
      Ok(())
    })?;
    let mut freed = 0;
    for (file, size) in files {
      fs::remove_file(file)?;
      freed += size;
    }
    Ok(freed)
  }

  pub fn trim_cache(&self) -> io::Result<()> {
    let limit = self.prefs().cache_limit;
    if limit == 0 {
      return Ok(());
    }
    let path = self.prepare()?.join(Category::Cache.folder());
    let mut files = Vec::new();
    let mut bytes = 0;
    visit(&path, &mut |file, meta| {
      bytes += meta.len();
      files.push((meta.modified()?, file.to_owned(), meta.len()));
      Ok(())
    })?;
    files.sort_unstable();
    for (_, file, size) in files {
      if bytes <= limit {
        break;
      }
      fs::remove_file(file)?;
      bytes -= size;
    }
    Ok(())
  }

  pub fn relocate(&mut self, base: Option<PathBuf>) -> io::Result<()> {
    let source = self.prepare()?;
    let target = self.destination(base.as_ref());
    let parent = target.parent().unwrap();
    if base
      .as_ref()
      .is_some_and(|path| !path.is_absolute() || !path.is_dir())
    {
      return Err(io::Error::other("The selected folder is unavailable."));
    }
    if base
      .as_ref()
      .map(fs::canonicalize)
      .transpose()?
      .is_some_and(|p| p.starts_with(&source))
    {
      return Err(io::Error::other(
        "Choose a folder outside the current storage location.",
      ));
    }
    directory(parent)?;
    let target = parent.canonicalize()?.join("media");
    if target.starts_with(&source) || source.starts_with(&target) {
      return Err(io::Error::other(
        "Choose a different folder outside the current storage location.",
      ));
    }
    if target.is_symlink() || target.try_exists()? {
      return Err(io::Error::other(
        "The destination already contains Liner data. Choose another folder.",
      ));
    }
    let bytes = usage(&source)?.bytes;
    if free_bytes(parent).is_some_and(|free| free < bytes) {
      return Err(io::Error::other(
        "There is not enough free space in this folder.",
      ));
    }
    // Stage on the destination volume. Keep the original until the copy and
    // the settings file have both been committed successfully.
    let staging = tempfile::tempdir_in(parent)?;
    let mut copied = Vec::new();
    visit(&source, &mut |path, meta| {
      let out = staging.path().join(path.strip_prefix(&source).unwrap());
      fs::create_dir_all(out.parent().unwrap())?;
      let mut input = fs::File::open(path)?;
      let mut output = fs::File::create(out)?;
      let modified = meta.modified()?;
      if io::copy(&mut input, &mut output)? != meta.len()
        || input.metadata()?.modified()? != modified
      {
        return Err(io::Error::other("Media changed during the move."));
      }
      output.set_modified(modified)?;
      output.sync_all()?;
      copied.push((path.to_owned(), meta.len(), modified));
      Ok(())
    })?;
    fs::rename(staging.path(), &target)?;
    let next = Config {
      location: base,
      preferences: self.prefs().clone(),
    };
    if let Err(e) = self.commit(next) {
      fs::remove_dir_all(&target)?;
      return Err(e);
    }
    let cleanup = || -> io::Result<()> {
      for (path, size, modified) in copied {
        let current = fs::symlink_metadata(&path)?;
        if current.is_file() && current.len() == size && current.modified()? == modified {
          fs::remove_file(path)?;
        }
      }
      remove_empty_tree(&source)
    };
    cleanup().map_err(|_| io::Error::other("Storage moved. Some files remain in the old folder."))
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::features::storage::{GB, Preferences, SignOut};
  use std::time::{Duration, SystemTime};

  fn read(base: &Path) -> Storage {
    Storage::read(base.join("config/storage.json"), base.join("data"), "test").unwrap()
  }

  #[test]
  fn preferences_survive_a_restart() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = read(dir.path());
    store
      .save(Preferences {
        download_likes: false,
        download_limit: 20 * GB,
        cache_limit: 0,
        on_sign_out: SignOut::Keep,
        show_cached: false,
      })
      .unwrap();
    let reloaded = read(dir.path());
    let p = reloaded.prefs();
    assert!(!p.download_likes);
    assert_eq!(p.download_limit, 20 * GB);
    assert_eq!(p.cache_limit, 0);
    assert_eq!(p.on_sign_out, SignOut::Keep);
    assert!(!p.show_cached);
  }

  #[test]
  fn trimming_evicts_oldest_first_and_clear_only_removes_one_category() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = read(dir.path());
    let root = store.prepare().unwrap();
    fs::write(root.join("downloads/liked/song"), b"song").unwrap();
    fs::write(root.join("downloads/imported/local"), b"audio").unwrap();
    fs::write(root.join("cache/old"), b"old").unwrap();
    let old = fs::File::options()
      .write(true)
      .open(root.join("cache/old"))
      .unwrap();
    old
      .set_modified(SystemTime::now() - Duration::from_secs(60))
      .unwrap();
    drop(old);
    fs::create_dir(root.join("cache/art")).unwrap();
    fs::write(root.join("cache/art/new"), b"new").unwrap();
    let stats = store.overview().unwrap();
    assert_eq!(stats.total(), 15);
    assert_eq!(stats.cache.count, 2);
    store.config.preferences.cache_limit = 0;
    store.trim_cache().unwrap();
    assert_eq!(store.overview().unwrap().cache.bytes, 6);
    store.config.preferences.cache_limit = 3;
    store.trim_cache().unwrap();
    assert!(root.join("cache/art/new").is_file());
    assert_eq!(store.clear(Category::Cache).unwrap(), 3);
    assert_eq!(store.overview().unwrap().total(), 9);
    assert_eq!(store.clear(Category::Liked).unwrap(), 4);
    assert_eq!(
      fs::read(root.join("downloads/imported/local")).unwrap(),
      b"audio"
    );
  }

  #[test]
  fn move_and_reset_preserve_media_and_unrelated_files() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = read(dir.path());
    let source = store.prepare().unwrap();
    let dest = dir.path().join("drive");
    fs::create_dir(&dest).unwrap();
    fs::write(dest.join("unrelated"), b"keep").unwrap();
    fs::write(source.join("downloads/shared/song"), b"song").unwrap();
    fs::write(source.join("cache/art"), b"cover").unwrap();
    store.relocate(Some(dest.clone())).unwrap();
    assert!(!source.exists());
    let mut reloaded = read(dir.path());
    assert!(reloaded.custom());
    assert_eq!(reloaded.overview().unwrap().total(), 9);
    let moved = reloaded.root();
    reloaded.relocate(None).unwrap();
    assert!(!moved.exists());
    assert_eq!(read(dir.path()).prepare().unwrap(), source);
    assert_eq!(
      fs::read(source.join("downloads/shared/song")).unwrap(),
      b"song"
    );
    assert_eq!(fs::read(source.join("cache/art")).unwrap(), b"cover");
    assert_eq!(fs::read(dest.join("unrelated")).unwrap(), b"keep");
  }

  #[test]
  fn invalid_destinations_and_failed_config_write_keep_the_original() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = read(dir.path());
    let source = store.prepare().unwrap();
    fs::write(source.join("cache/song"), b"song").unwrap();
    assert!(store.relocate(Some(source.join("cache"))).is_err());
    let dest = dir.path().join("drive");
    let target = store.destination(Some(&dest));
    fs::create_dir_all(&target).unwrap();
    assert!(store.relocate(Some(dest.clone())).is_err());
    fs::remove_dir(&target).unwrap();
    fs::write(dir.path().join("config"), b"unwritable").unwrap();
    assert!(store.relocate(Some(dest)).is_err());
    assert!(!target.exists());
    assert!(!store.custom());
    assert_eq!(fs::read(source.join("cache/song")).unwrap(), b"song");
  }

  #[cfg(unix)]
  #[test]
  fn a_link_in_the_cache_aborts_cleanup_before_deleting_files() {
    let dir = tempfile::tempdir().unwrap();
    let store = read(dir.path());
    let root = store.prepare().unwrap();
    fs::write(root.join("cache/song"), b"song").unwrap();
    std::os::unix::fs::symlink(dir.path(), root.join("cache/link")).unwrap();
    assert!(store.clear(Category::Cache).is_err());
    assert!(root.join("cache/song").is_file());
  }
}
