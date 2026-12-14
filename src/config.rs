use std::env;

use url::Url;

pub const PRODUCT_NAME: &str = "Liner";
pub const APP_ID: &str = "com.hkamori.liner";
pub const DEEP_LINK_SCHEME: &str = "liner";
pub const DEFAULT_WINDOW_SIZE: (f32, f32) = (1200., 780.);
pub const MIN_WINDOW_SIZE: (f32, f32) = (1100., 705.);

pub struct Config {
  pub channel: String,
  pub api_url: String,
  pub covers_url: String,
  pub share_url: String,
}

impl Config {
  pub fn from_env() -> Self {
    Self::from_lookup(|key| env::var(key).ok())
  }

  fn from_lookup(mut get: impl FnMut(&str) -> Option<String>) -> Self {
    let channel = setting(get("LINER_CHANNEL"), "production");
    let default_api = if channel == "staging" {
      "https://staging.tryliner.fun"
    } else {
      "https://api.tryliner.fun"
    };
    let api_url = setting(get("VITE_API_URL"), default_api);
    let valid_api_url = Url::parse(&api_url).is_ok_and(|url| {
      url.scheme() == "https"
        || (url.scheme() == "http"
          && matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]")))
    });
    Self {
      channel,
      api_url: if valid_api_url {
        api_url
      } else {
        default_api.into()
      },
      covers_url: setting(get("VITE_COVERS_PROXY_URL"), "https://covers.tryliner.fun"),
      share_url: setting(get("VITE_SHARE_BASE_URL"), "https://liner.wtf"),
    }
  }

  pub fn product_name(&self) -> &'static str {
    if self.channel == "staging" {
      "Liner Staging"
    } else {
      PRODUCT_NAME
    }
  }

  pub fn app_id(&self) -> &'static str {
    if self.channel == "staging" {
      "com.hkamori.liner.staging"
    } else {
      APP_ID
    }
  }
}

fn setting(value: Option<String>, default: &str) -> String {
  value
    .as_deref()
    .map(str::trim)
    .map(|value| value.trim_end_matches('/'))
    .filter(|value| !value.is_empty())
    .unwrap_or(default)
    .to_owned()
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn production_defaults_match_main() {
    let config = Config::from_lookup(|_| None);
    assert_eq!(config.channel, "production");
    assert_eq!(config.app_id(), "com.hkamori.liner");
    assert_eq!(config.api_url, "https://api.tryliner.fun");
    assert_eq!(config.covers_url, "https://covers.tryliner.fun");
    assert_eq!(config.share_url, "https://liner.wtf");
  }

  #[test]
  fn staging_uses_its_own_identity_and_accepts_api_override() {
    let config = Config::from_lookup(|key| match key {
      "LINER_CHANNEL" => Some("staging".into()),
      _ => None,
    });
    assert_eq!(config.product_name(), "Liner Staging");
    assert_eq!(config.app_id(), "com.hkamori.liner.staging");
    assert_eq!(config.api_url, "https://staging.tryliner.fun");

    let config = Config::from_lookup(|key| match key {
      "LINER_CHANNEL" => Some("staging".into()),
      "VITE_API_URL" => Some(" http://localhost:1337/ ".into()),
      _ => None,
    });
    assert_eq!(config.api_url, "http://localhost:1337");
  }

  #[test]
  fn api_rejects_plain_http_outside_loopback() {
    let config =
      Config::from_lookup(|key| (key == "VITE_API_URL").then(|| "http://example.test".into()));
    assert_eq!(config.api_url, "https://api.tryliner.fun");
  }
}
