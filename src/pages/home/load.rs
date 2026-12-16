use std::{
  collections::{HashSet, VecDeque},
  rc::Rc,
  sync::Arc,
};

use futures::stream::{FuturesUnordered, StreamExt};
use gpui::{Context, RenderImage, Task};

use super::{
  HomeState,
  feed::{self, Feed, Layout, Sections},
};
use crate::shared::{
  api::{ApiError, Endpoint, LinerClient, Section},
  config::Config,
};

enum Response {
  Chart(Result<Section, ApiError>),
  Cover(String, Option<Arc<RenderImage>>),
}

struct Batch {
  remaining: usize,
  errors: bool,
  queue: VecDeque<String>,
  seen: HashSet<String>,
}

impl Batch {
  fn new() -> Self {
    Self {
      remaining: Endpoint::ALL.len(),
      errors: false,
      queue: VecDeque::new(),
      seen: HashSet::new(),
    }
  }

  fn update(&mut self, feed: &mut Feed, response: Response, failed: &Feed) -> bool {
    match response {
      Response::Chart(result) => {
        self.remaining -= 1;
        match result {
          Ok(section) => {
            if !matches!(feed, Feed::Ready(_)) {
              *feed = Feed::Ready(Rc::new(Sections::default()));
            }
            if let Feed::Ready(current) = feed {
              let urls = feed::apply(Rc::make_mut(current), section);
              self
                .queue
                .extend(urls.into_iter().filter(|url| self.seen.insert(url.clone())));
            }
          }
          Err(_) => self.errors = true,
        }

        // don't flash the empty state while other charts are still loading
        if !matches!(feed.layout(), Layout::Populated(_)) {
          if self.remaining > 0 {
            *feed = Feed::Loading;
            return false;
          }
          if self.errors {
            *feed = failed.clone();
          }
        }
      }
      Response::Cover(url, Some(art)) => {
        if let Feed::Ready(sections) = feed {
          feed::apply_cover(Rc::make_mut(sections), &url, art);
        }
      }
      Response::Cover(_, None) => return false,
    }
    true
  }
}

fn failure(cx: &Context<HomeState>) -> Feed {
  let home = cx.weak_entity();
  Feed::Failed(Some(Rc::new(move |_, cx| {
    let _ = home.update(cx, |state, cx| {
      if matches!(state.feed, Feed::Failed(_)) {
        state.feed = Feed::Loading;
        state.request = Some(start(cx));
        cx.notify();
      }
    });
  })))
}

// the view owns the task, so closing the window cancels the entire batch
pub(super) fn start(cx: &Context<HomeState>) -> Task<()> {
  let background = cx.background_executor().clone();
  let failed = failure(cx);
  cx.spawn(async move |home, cx| {
    let config = Config::from_env();
    let Ok(client) = background
      .spawn(async move { LinerClient::new(&config.api_url) })
      .await
    else {
      let _ = home.update(cx, |state, cx| {
        state.feed = failed;
        cx.notify();
      });
      return;
    };
    let mut requests = FuturesUnordered::new();
    for endpoint in Endpoint::ALL {
      let client = client.clone();
      requests.push(background.spawn(async move { Response::Chart(client.get(endpoint).await) }));
    }
    let mut batch = Batch::new();
    while let Some(response) = requests.next().await {
      let result = home.update(cx, |state, cx| {
        if batch.update(&mut state.feed, response, &failed) {
          cx.notify();
        }
      });
      if result.is_err() {
        break;
      }

      // charts get first dibs; spare slots can start on art straight away
      while requests.len() < 4 {
        let Some(url) = batch.queue.pop_front() else {
          break;
        };
        let client = client.clone();
        let proxy = config.covers_url.clone();
        requests.push(background.spawn(async move {
          let art = feed::cover(&client, &proxy, &url).await;
          Response::Cover(url, art)
        }));
      }
    }
  })
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn a_late_error_keeps_the_first_populated_chart() {
    let mut batch = Batch::new();
    let mut feed = Feed::Loading;
    let failed = Feed::Failed(None);
    let [first, ..] = crate::shared::api::liner::fixtures::sample();
    assert!(batch.update(&mut feed, Response::Chart(Ok(first)), &failed));
    for _ in 1..Endpoint::ALL.len() {
      batch.update(&mut feed, Response::Chart(Err(ApiError::Network)), &failed);
    }
    assert!(matches!(feed.layout(), Layout::Populated(_)));
  }

  #[test]
  fn empty_charts_wait_for_the_last_result() {
    for fail in [false, true] {
      let mut batch = Batch::new();
      let mut feed = Feed::Loading;
      let failed = Feed::Failed(None);
      for endpoint in Endpoint::ALL {
        let response = if fail && endpoint == Endpoint::ListeningNow {
          Err(ApiError::Timeout)
        } else {
          endpoint
            .decode(br#"{"items":[]}"#)
            .map_err(|_| ApiError::Decode)
        };
        let changed = batch.update(&mut feed, Response::Chart(response), &failed);
        assert_eq!(changed, batch.remaining == 0);
        if batch.remaining > 0 {
          assert!(matches!(feed, Feed::Loading));
        }
      }
      assert_eq!(matches!(feed, Feed::Failed(_)), fail);
      assert_eq!(matches!(feed, Feed::Ready(_)), !fail);
    }
  }
}
