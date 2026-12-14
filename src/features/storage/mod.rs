//! Only the native player's media directory belongs to this store.
mod files;

use directories::BaseDirs;
use serde::{Deserialize, Serialize};
use std::{fs, io, path::PathBuf};
use tempfile::NamedTempFile;

pub const GB: u64 = 1024 * 1024 * 1024;
const MB: u64 = 1024 * 1024;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SignOut {
  #[default]
  Ask,
  Remove,
  Keep,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct Preferences {
  pub download_likes: bool,
  pub download_limit: u64,
  pub cache_limit: u64,
  pub on_sign_out: SignOut,
  pub show_cached: bool,
}

impl Default for Preferences {
  fn default() -> Self {
    Self {
      download_likes: true,
      download_limit: 5 * GB,
      cache_limit: 3 * GB,
      on_sign_out: SignOut::Ask,
      show_cached: true,
    }
  }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Category {
  Liked,
  Imported,
  Shared,
  Cache,
}

impl Category {
  pub fn folder(self) -> &'static str {
    match self {
      Self::Liked => "downloads/liked",
      Self::Imported => "downloads/imported",
      Self::Shared => "downloads/shared",
      Self::Cache => "cache",
    }
  }
}

#[derive(Clone, Copy, Default)]
pub struct Usage {
  pub bytes: u64,
  pub count: usize,
}

#[derive(Clone, Copy, Default)]
pub struct Overview {
  pub liked: Usage,
  pub imported: Usage,
  pub shared: Usage,
  pub cache: Usage,
  pub free: Option<u64>,
}

impl Overview {
  pub fn music(self) -> u64 {
    self.liked.bytes + self.imported.bytes + self.shared.bytes
  }
  pub fn total(self) -> u64 {
    self.music() + self.cache.bytes
  }

  pub fn songs(self, bytes: u64) -> u64 {
    let average = [self.liked, self.imported, self.shared]
      .into_iter()
      .find(|u| u.bytes > 0 && u.count > 0)
      .map(|u| (u.bytes / u.count as u64).clamp(2 * MB, 12 * MB))
      .unwrap_or(4 * MB);
    let count = bytes as f64 / average as f64;
    let step = if count >= 1000. {
      100.
    } else if count >= 100. {
      10.
    } else {
      1.
    };
    ((count / step).round() * step).max(1.) as u64
  }
}

pub fn format_bytes(bytes: u64) -> String {
  match bytes {
    ..1024 => format!("{bytes} B"),
    1024..MB => format!("{:.1} KB", bytes as f64 / 1024.),
    MB..GB => format!("{:.1} MB", bytes as f64 / MB as f64),
    _ => format!("{:.2} GB", bytes as f64 / GB as f64),
  }
}

#[derive(Clone, Serialize, Deserialize, Default)]
#[serde(default)]
struct Config {
  preferences: Preferences,
  location: Option<PathBuf>,
}

#[derive(Clone)]
pub struct Storage {
  file: PathBuf,
  default_base: PathBuf,
  app_id: &'static str,
  config: Config,
}

impl Storage {
  pub fn load(app_id: &'static str) -> io::Result<Self> {
    let dirs = BaseDirs::new().ok_or_else(|| io::Error::other("Home folder unavailable"))?;
    Self::read(
      dirs.config_dir().join(app_id).join("storage.json"),
      dirs.data_local_dir().to_owned(),
      app_id,
    )
  }

  fn read(file: PathBuf, default_base: PathBuf, app_id: &'static str) -> io::Result<Self> {
    let config = match fs::read(&file) {
      Ok(bytes) => serde_json::from_slice(&bytes)?,
      Err(e) if e.kind() == io::ErrorKind::NotFound => Config::default(),
      Err(e) => return Err(e),
    };
    Ok(Self {
      file,
      default_base,
      app_id,
      config,
    })
  }

  pub fn prefs(&self) -> &Preferences {
    &self.config.preferences
  }
  pub fn custom(&self) -> bool {
    self.config.location.is_some()
  }
  pub fn root(&self) -> PathBuf {
    self.destination(self.config.location.as_ref())
  }
  pub fn destination(&self, base: Option<&PathBuf>) -> PathBuf {
    base
      .unwrap_or(&self.default_base)
      .join(self.app_id)
      .join("media")
  }

  pub fn save(&mut self, preferences: Preferences) -> io::Result<()> {
    self.commit(Config {
      preferences,
      location: self.config.location.clone(),
    })
  }

  fn commit(&mut self, next: Config) -> io::Result<()> {
    let dir = self.file.parent().unwrap();
    fs::create_dir_all(dir)?;
    let mut tmp = NamedTempFile::new_in(dir)?;
    serde_json::to_writer(&tmp, &next)?;
    tmp.as_file_mut().sync_all()?;
    tmp.persist(&self.file)?;
    self.config = next;
    Ok(())
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn estimates_and_units_match_the_storage_panel() {
    let mut stats = Overview::default();
    assert_eq!(stats.songs(5 * GB), 1300);
    assert_eq!(stats.songs(3 * GB), 770);
    stats.liked = Usage {
      bytes: 32 * MB,
      count: 4,
    };
    assert_eq!(stats.songs(2 * GB), 260);
    assert_eq!(format_bytes(0), "0 B");
    assert_eq!(format_bytes(1536), "1.5 KB");
    assert_eq!(format_bytes(5 * GB / 4), "1.25 GB");
  }
}
