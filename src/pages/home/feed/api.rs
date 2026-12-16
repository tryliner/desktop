use std::{
  collections::{HashMap, HashSet, hash_map::RandomState},
  hash::BuildHasher,
  io::Cursor,
  sync::{Arc, LazyLock},
};

use gpui::RenderImage;
use image::{Frame, ImageFormat, ImageReader, Limits};
use url::Url;

use super::{Card, Sections};
use crate::shared::api::{
  LinerClient,
  liner::{Section, Track},
};

fn poster(id: String, title: String, subtitle: String, cover_url: Option<String>) -> Card {
  Card {
    id: id.into(),
    title: title.into(),
    subtitle: subtitle.into(),
    cover_url: cover_url.filter(|url| !url.is_empty()),
    art: None,
    explicit: false,
    duration_ms: None,
    activate: None,
  }
}

fn track_card(lane: &str, track: Track) -> Card {
  let artists = track
    .artists
    .into_iter()
    .map(|artist| artist.name)
    .collect::<Vec<_>>()
    .join(", ");
  Card {
    explicit: track.explicit,
    duration_ms: track.duration_ms,
    ..poster(
      format!("{lane}:{}", track.id),
      track.title,
      artists,
      track.cover.map(|cover| cover.url),
    )
  }
}

fn public_cards(s: &mut Sections) -> impl Iterator<Item = &mut Card> {
  s.popular_albums
    .iter_mut()
    .chain(&mut s.listening_now)
    .chain(&mut s.popular_tracks)
    .chain(&mut s.most_saved)
}

pub(in crate::pages::home) fn apply(s: &mut Sections, section: Section) -> Vec<String> {
  let cached: HashMap<_, _> = public_cards(s)
    .filter_map(|card| Some((card.cover_url.clone()?, card.art.clone()?)))
    .collect();
  let (target, mut cards): (_, Vec<Card>) = match section {
    Section::ListeningNow(tracks) => {
      // shuffle once per session, not on every refresh
      static RANK: LazyLock<RandomState> = LazyLock::new(RandomState::new);
      let mut cards: Vec<_> = tracks.into_iter().map(|t| track_card("now", t)).collect();
      cards.sort_by_key(|card| RANK.hash_one(&card.id));
      (&mut s.listening_now, cards)
    }
    Section::AllTime(tracks) => (
      &mut s.popular_tracks,
      tracks
        .into_iter()
        .map(|t| track_card("popular", t))
        .collect(),
    ),
    Section::Albums(albums) => (
      &mut s.popular_albums,
      albums
        .into_iter()
        .map(|a| poster(format!("album:{}", a.id), a.title, a.artist, a.cover_url))
        .collect(),
    ),
    Section::Saved(items) => (
      &mut s.most_saved,
      items
        .into_iter()
        .map(|item| {
          poster(
            format!("saved:{}:{}", item.kind, item.id),
            item.title,
            item.subtitle,
            item.cover_url,
          )
        })
        .collect(),
    ),
  };
  let mut seen = HashSet::new();
  cards.retain(|card| seen.insert(card.id.clone()));
  *target = cards;
  let mut urls = Vec::new();
  for card in target {
    if let Some(url) = &card.cover_url {
      card.art = cached.get(url).cloned();
      if card.art.is_none() && !urls.contains(url) {
        urls.push(url.clone());
      }
    }
  }
  urls
}

pub(in crate::pages::home) fn apply_cover(s: &mut Sections, url: &str, art: Arc<RenderImage>) {
  for card in public_cards(s).filter(|card| card.cover_url.as_deref() == Some(url)) {
    card.art = Some(art.clone());
  }
}

fn cover_url(proxy: &str, source: &str) -> Option<Url> {
  let base = Url::parse(proxy).ok()?;
  let mut url = base.join(source).ok()?;
  if url.scheme() != "https"
    || url.origin() != base.origin()
    || !url.username().is_empty()
    || url.password().is_some()
    || source.trim().is_empty()
  {
    return None;
  }
  // the cover service accepts a size alongside the signed track key
  if url.path().starts_with("/c/")
    && url.query_pairs().any(|(key, _)| key == "k")
    && !url.query_pairs().any(|(key, _)| key == "s")
  {
    url.query_pairs_mut().append_pair("s", "350");
  }
  Some(url)
}

pub(in crate::pages::home) async fn cover(
  client: &LinerClient,
  proxy: &str,
  source: &str,
) -> Option<Arc<RenderImage>> {
  let url = cover_url(proxy, source)?;
  let bytes = client.cover(url).await.ok()?;
  decode(&bytes)
}

fn decode(bytes: &[u8]) -> Option<Arc<RenderImage>> {
  let format = image::guess_format(bytes).ok()?;
  if !matches!(
    format,
    ImageFormat::Jpeg | ImageFormat::Png | ImageFormat::WebP
  ) {
    return None;
  }
  let mut reader = ImageReader::with_format(Cursor::new(bytes), format);
  let mut limits = Limits::default();
  limits.max_image_width = Some(2048);
  limits.max_image_height = Some(2048);
  limits.max_alloc = Some(32 << 20);
  reader.limits(limits);
  let image = reader.decode().ok()?;
  let mut pixels = if image.width().max(image.height()) > 350 {
    image.thumbnail(350, 350)
  } else {
    image
  }
  .into_rgba8();
  for pixel in pixels.pixels_mut() {
    pixel.0.swap(0, 2);
  }
  Some(Arc::new(RenderImage::new([Frame::new(pixels)])))
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::shared::api::liner::fixtures;

  #[test]
  fn matches_public_sections_without_fabricating_private_rows() {
    let mut s = Sections::default();
    for section in fixtures::sample() {
      apply(&mut s, section);
    }
    assert!(s.mixes.is_empty() && s.recently_played.is_empty());
    assert_eq!(s.popular_albums[0].title.as_str(), "Long");
    assert_eq!(s.most_saved[1].subtitle.as_str(), "Ada");
    assert_eq!(s.popular_tracks[0].subtitle.as_str(), "Ada, Lou");
    let track = s
      .listening_now
      .iter()
      .find(|c| c.title.as_str() == "Upstream")
      .unwrap();
    assert_eq!(track.duration_ms, Some(152000));
    assert!(track.explicit);
    assert_ne!(track.id, s.popular_tracks[0].id);
    let order: Vec<_> = s.listening_now.iter().map(|c| c.id.clone()).collect();
    apply(&mut s, fixtures::sample().into_iter().next().unwrap());
    assert!(s.listening_now.iter().map(|c| &c.id).eq(&order));
  }

  #[test]
  fn shares_artwork_when_a_second_lane_arrives_late() {
    let mut s = Sections::default();
    let [now, all, ..] = fixtures::sample();
    let urls = apply(&mut s, now);
    assert_eq!(urls, ["https://example.test/t1.jpg"]);
    let mut png = Cursor::new(Vec::new());
    image::RgbaImage::new(4, 4)
      .write_to(&mut png, ImageFormat::Png)
      .unwrap();
    let art = decode(png.get_ref()).unwrap();
    apply_cover(&mut s, &urls[0], art.clone());
    assert!(apply(&mut s, all).is_empty());
    assert!(Arc::ptr_eq(s.popular_tracks[0].art.as_ref().unwrap(), &art));
    assert!(s.popular_tracks[1].art.is_none());
    assert!(decode(b"not an image").is_none());
  }

  #[test]
  fn cover_urls_cannot_retarget_requests_to_arbitrary_hosts() {
    let proxy = "https://covers.tryliner.fun";
    assert_eq!(
      cover_url(proxy, "/c/track?k=test").unwrap().query(),
      Some("k=test&s=350")
    );
    for invalid in [
      "//localhost/secret",
      "http://covers.tryliner.fun/test",
      "https://covers.tryliner.fun.evil.test/",
      "https://auth@covers.tryliner.fun/test",
      "file:///etc/hosts",
      "",
    ] {
      assert!(cover_url(proxy, invalid).is_none());
    }
  }
}
