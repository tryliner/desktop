use serde::Deserialize;

#[derive(Clone, Copy, Debug, Eq, PartialEq, Hash)]
pub(crate) enum Endpoint {
  ListeningNow,
  AllTime,
  Albums,
  Saved,
}

impl Endpoint {
  pub(crate) const ALL: [Self; 4] = [Self::ListeningNow, Self::AllTime, Self::Albums, Self::Saved];

  pub(crate) fn path(self) -> &'static str {
    match self {
      Self::ListeningNow => "/v1/charts/tracks?window=12h&limit=9",
      Self::AllTime => "/v1/charts/tracks?window=all&limit=20",
      Self::Albums => "/v1/charts/albums?window=7d&limit=40",
      Self::Saved => "/v1/charts/saved?type=all&limit=20",
    }
  }

  pub(crate) fn decode(self, bytes: &[u8]) -> serde_json::Result<Section> {
    Ok(match self {
      Self::ListeningNow => Section::ListeningNow(tracks(bytes, 9)?),
      Self::AllTime => Section::AllTime(tracks(bytes, 20)?),
      Self::Albums => {
        // fetch twice the shelf size so singles and short eps can drop out first
        let mut albums = serde_json::from_slice::<Chart<Album>>(bytes)?.items;
        albums.retain(|album| album.track_count >= 5);
        albums.truncate(20);
        Section::Albums(albums)
      }
      Self::Saved => {
        let mut saved = serde_json::from_slice::<Chart<Saved>>(bytes)?.items;
        saved.truncate(20);
        Section::Saved(saved)
      }
    })
  }
}

#[derive(Debug)]
pub(crate) enum Section {
  ListeningNow(Vec<Track>),
  AllTime(Vec<Track>),
  Albums(Vec<Album>),
  Saved(Vec<Saved>),
}

#[derive(Deserialize)]
struct Chart<T> {
  items: Vec<T>,
}

#[derive(Deserialize)]
struct RankedTrack {
  track: Track,
}

fn tracks(bytes: &[u8], limit: usize) -> serde_json::Result<Vec<Track>> {
  let chart = serde_json::from_slice::<Chart<RankedTrack>>(bytes)?;
  Ok(
    chart
      .items
      .into_iter()
      .take(limit)
      .map(|row| row.track)
      .collect(),
  )
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Track {
  pub id: String,
  pub title: String,
  pub artists: Vec<Artist>,
  pub duration_ms: Option<u64>,
  pub cover: Option<Cover>,
  #[serde(default)]
  pub explicit: bool,
}

#[derive(Debug, Deserialize)]
pub(crate) struct Artist {
  pub name: String,
}

#[derive(Debug, Deserialize)]
pub(crate) struct Cover {
  pub url: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Album {
  pub id: String,
  pub title: String,
  pub artist: String,
  pub cover_url: Option<String>,
  pub track_count: u32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Saved {
  #[serde(rename = "type")]
  pub kind: String,
  pub id: String,
  pub title: String,
  pub subtitle: String,
  pub cover_url: Option<String>,
}

#[cfg(test)]
pub(crate) mod fixtures {
  use super::{Endpoint, Section};

  pub(crate) const TRACKS: &str = r#"{"window":"12h","items":[
    {"track":{"id":"t1","title":"Upstream","artists":[{"id":null,"name":"Ada"},{"id":"a2","name":"Lou"}],
      "durationMs":152000,"cover":{"url":"https://example.test/t1.jpg","width":null,"height":null},"explicit":true},
      "playCount":23,"uniqueListeners":14},
    {"track":{"id":"t2","title":"Low Tide","artists":[],"durationMs":null},"playCount":12,"uniqueListeners":7}
  ]}"#;

  pub(crate) const ALBUMS: &str = r#"{"window":"7d","items":[
    {"id":"a1","title":"Short","artist":"Ada","coverUrl":null,"trackCount":4,"playCount":22,"uniqueListeners":11},
    {"id":"a2","title":"Long","artist":"Lou","coverUrl":null,"trackCount":5,"playCount":18,"uniqueListeners":10}
  ]}"#;

  pub(crate) const SAVED: &str = r#"{"items":[
    {"type":"album","id":"a2","title":"Long","subtitle":"Lou","coverUrl":"https://example.test/a2.jpg","saves":8},
    {"type":"playlist","id":"p1","title":"Night","subtitle":"Ada","coverUrl":"","saves":6}
  ]}"#;

  pub(crate) fn sample() -> [Section; 4] {
    Endpoint::ALL.map(|endpoint| {
      let body = match endpoint {
        Endpoint::ListeningNow | Endpoint::AllTime => TRACKS,
        Endpoint::Albums => ALBUMS,
        Endpoint::Saved => SAVED,
      };
      endpoint.decode(body.as_bytes()).unwrap()
    })
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn charts_keep_optional_metadata_and_skip_short_albums() {
    let [
      Section::ListeningNow(now),
      Section::AllTime(all),
      Section::Albums(albums),
      Section::Saved(saved),
    ] = fixtures::sample()
    else {
      panic!("wrong chart type")
    };
    assert_eq!(now[0].duration_ms, Some(152000));
    assert!(now[0].explicit);
    assert_eq!(all[1].duration_ms, None);
    assert!(!all[1].explicit);
    assert_eq!(albums.len(), 1);
    assert_eq!(albums[0].id, "a2");
    assert_eq!(saved[1].kind, "playlist");
  }

  #[test]
  fn an_error_body_is_not_an_empty_chart() {
    for endpoint in Endpoint::ALL {
      assert!(endpoint.decode(br#"{"error":"unavailable"}"#).is_err());
      assert!(endpoint.decode(br#"{"items":[]}"#).is_ok());
    }
  }
}
