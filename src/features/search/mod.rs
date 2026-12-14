use std::{fs, path::PathBuf};

use crate::shared::local_file::{SyncFile, atomic_replace};
use directories::BaseDirs;

const HISTORY_LIMIT: usize = 30;

#[derive(Default, Clone, Copy, PartialEq, Eq)]
pub enum Filter {
  #[default]
  All,
  Songs,
  Artists,
  Albums,
  Playlists,
  Users,
}

pub struct History {
  path: Option<PathBuf>,
  items: Vec<String>,
}

impl History {
  pub fn load(app_id: &str) -> Self {
    let path =
      BaseDirs::new().map(|dirs| dirs.config_dir().join(app_id).join("search-history.json"));
    Self::read(path)
  }

  fn read(path: Option<PathBuf>) -> Self {
    let mut items: Vec<String> = path
      .as_ref()
      .and_then(|path| fs::read(path).ok())
      .and_then(|bytes| serde_json::from_slice(&bytes).ok())
      .unwrap_or_default();
    items.truncate(HISTORY_LIMIT);
    Self { items, path }
  }

  pub fn items(&self) -> &[String] {
    &self.items
  }

  pub fn submit(&mut self, query: &str) {
    let query = query.trim();
    if query.is_empty() {
      return;
    }
    let key = query.to_lowercase();
    self.items.retain(|item| item.to_lowercase() != key);
    self.items.insert(0, query.to_owned());
    self.items.truncate(HISTORY_LIMIT);
    self.save();
  }

  pub fn remove(&mut self, query: &str) {
    self.items.retain(|item| item != query);
    self.save();
  }

  pub fn clear(&mut self) {
    self.items.clear();
    self.save();
  }

  fn save(&self) {
    if let Err(error) = self.write() {
      eprintln!("Could not save search history: {error}");
    }
  }

  fn write(&self) -> std::io::Result<()> {
    let Some(path) = &self.path else {
      return Ok(());
    };
    atomic_replace(path, SyncFile::No, |file| {
      serde_json::to_writer(file, &self.items).map_err(Into::into)
    })
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn recent_searches_are_trimmed_deduplicated_and_persisted() {
    let directory = tempfile::tempdir().unwrap();
    let path = Some(directory.path().join("history.json"));
    let mut history = History::read(path.clone());
    history.submit("Музыка");
    history.submit("Test");
    history.submit(" музыка ");
    history.submit("  ");
    assert_eq!(History::read(path.clone()).items(), ["музыка", "Test"]);
    history.remove("Test");
    assert_eq!(History::read(path.clone()).items(), ["музыка"]);
    history.clear();
    assert!(History::read(path).items().is_empty());
  }

  #[test]
  fn only_the_last_thirty_submissions_are_kept() {
    let mut history = History::read(None);
    for id in 0..31 {
      history.submit(&id.to_string());
    }
    assert_eq!(history.items().len(), 30);
    assert_eq!(history.items()[0], "30");
    assert_eq!(history.items()[29], "1");
  }
}
