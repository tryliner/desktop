use std::{fs, io, path::Path};

use directories::ProjectDirs;
use serde::{Deserialize, Serialize};
use tempfile::NamedTempFile;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Settings {
    pub light: bool,
    pub volume: u8,
    pub locale: String,
}

macro_rules! locales {
    ($($tag:literal),+) => {
        pub const LOCALES: &[(&str, &str)] = &[$((
            $tag, include_str!(concat!("../../../src/languages/locales/", $tag, ".json"))
        )),+];
    };
}

locales!(
    "en", "ru", "uk", "es", "de", "it", "fr", "pl", "tr", "pt", "id"
);

fn language(tag: &str) -> &str {
    let code = tag.split(['_', '-', '.']).next().unwrap_or_default();
    let code = if code == "ua" { "uk" } else { code };
    LOCALES
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case(code))
        .map_or("en", |p| p.0)
}

impl Default for Settings {
    fn default() -> Self {
        let locale = ["LC_ALL", "LC_MESSAGES", "LANG"]
            .into_iter()
            .filter_map(|k| std::env::var(k).ok())
            .find(|s| !s.is_empty())
            .unwrap_or_default();
        Self {
            light: false,
            volume: 75,
            locale: language(&locale).into(),
        }
    }
}

pub fn path() -> Option<std::path::PathBuf> {
    ProjectDirs::from("fun", "tryliner", "liner-gpui")
        .map(|dirs| dirs.config_dir().join("settings-v1.json"))
}

impl Settings {
    pub fn load(path: &Path) -> io::Result<Self> {
        let bytes = match fs::read(path) {
            Ok(bytes) => bytes,
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Self::default()),
            Err(e) => return Err(e),
        };
        let mut settings: Self = serde_json::from_slice(&bytes)?;
        settings.volume = settings.volume.min(100);
        settings.locale = language(&settings.locale).into();
        Ok(settings)
    }

    pub fn save(&self, path: &Path) -> io::Result<()> {
        let dir = path.parent().ok_or(io::ErrorKind::InvalidInput)?;
        fs::create_dir_all(dir)?;
        let file = NamedTempFile::new_in(dir)?;
        serde_json::to_writer_pretty(file.as_file(), self)?;
        file.persist(path)?;
        Ok(())
    }

    pub fn next_locale(&mut self) {
        let index = LOCALES
            .iter()
            .position(|(tag, _)| *tag == self.locale)
            .unwrap_or_default();
        self.locale = LOCALES[(index + 1) % LOCALES.len()].0.into();
    }
}

pub struct Strings {
    local: serde_json::Value,
    english: serde_json::Value,
}

impl Strings {
    pub fn new(locale: &str) -> Self {
        let parse = |s| serde_json::from_str(s).expect("checked-in translation JSON");
        let text = LOCALES
            .iter()
            .find(|(tag, _)| *tag == locale)
            .unwrap_or(&LOCALES[0])
            .1;
        Self {
            local: parse(text),
            english: parse(LOCALES[0].1),
        }
    }

    pub fn get(&self, key: &'static str) -> String {
        [&self.local, &self.english]
            .into_iter()
            .find_map(|dict| dict.pointer(key)?.as_str())
            .unwrap_or(key)
            .to_owned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn settings_round_trip_and_replace() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("new/settings.json");
        let mut s = Settings::load(&path).unwrap();
        s.save(&path).unwrap();
        s.volume = 25;
        s.light = true;
        s.next_locale();
        s.save(&path).unwrap();
        assert_eq!(Settings::load(&path).unwrap(), s);
    }

    #[test]
    fn corrupt_or_unknown_data_is_not_overwritten() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        for bad in ["{", r#"{"unknown":true}"#, r#"{"volume":-2}"#] {
            fs::write(&path, bad).unwrap();
            assert!(Settings::load(&path).is_err());
            assert_eq!(fs::read_to_string(&path).unwrap(), bad);
        }
        fs::write(&path, r#"{"volume":250,"locale":"ua-UA"}"#).unwrap();
        let s = Settings::load(&path).unwrap();
        assert_eq!(s.volume, 100);
        assert_eq!(s.locale, "uk");
    }

    #[test]
    fn dictionaries_and_fallback() {
        for (locale, _) in LOCALES {
            let strings = Strings::new(locale);
            for key in [
                "/settings/title",
                "/settings/theme/light",
                "/settings/theme/dark",
                "/settings/language/label",
                "/player/volume",
                "/player/previous",
                "/player/next",
                "/settings/shortcuts/play_pause",
                "/player/nothing_playing",
                "/player/queue",
            ] {
                assert_ne!(strings.get(key), key);
            }
        }
        assert_eq!(language("ru_RU.UTF-8"), "ru");
        assert_eq!(Strings::new("xx").get("/player/volume"), "Volume");
    }
}
