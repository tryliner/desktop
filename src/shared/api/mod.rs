pub(crate) mod liner;

use std::{sync::OnceLock, time::Duration};

use reqwest::{Client, RequestBuilder, redirect::Policy};
use tokio::runtime::{Builder, Runtime};
use url::Url;

pub(crate) use liner::{Endpoint, Section};

const RESPONSE_LIMIT: usize = 2 * 1024 * 1024;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum ApiError {
  InvalidUrl,
  Network,
  Timeout,
  Status(u16),
  TooLarge,
  Decode,
}

impl From<reqwest::Error> for ApiError {
  fn from(error: reqwest::Error) -> Self {
    if error.is_timeout() {
      Self::Timeout
    } else {
      Self::Network
    }
  }
}

#[derive(Clone)]
pub(crate) struct LinerClient {
  base: Url,
  http: Client,
}

impl LinerClient {
  pub(crate) fn new(base: &str) -> Result<Self, ApiError> {
    let base = Url::parse(base).map_err(|_| ApiError::InvalidUrl)?;
    if !valid_origin(&base) || base.query().is_some() || base.fragment().is_some() {
      return Err(ApiError::InvalidUrl);
    }
    let http = Client::builder()
      .user_agent(concat!("Liner/", env!("CARGO_PKG_VERSION"), " (desktop)"))
      .redirect(Policy::none())
      .connect_timeout(Duration::from_secs(5))
      .timeout(Duration::from_secs(12))
      .build()?;
    Ok(Self { base, http })
  }

  pub(crate) async fn get(&self, endpoint: Endpoint) -> Result<Section, ApiError> {
    let url = format!(
      "{}{}",
      self.base.as_str().trim_end_matches('/'),
      endpoint.path()
    );
    let request = self
      .http
      .get(url)
      .header("X-Api-Version", "2")
      .header("X-Liner-Platform", "desktop")
      .header("X-Liner-Version", env!("CARGO_PKG_VERSION"))
      .header("X-Liner-OS", std::env::consts::OS);
    let bytes = Self::fetch(request).await?;
    endpoint.decode(&bytes).map_err(|_| ApiError::Decode)
  }

  pub(crate) async fn cover(&self, url: Url) -> Result<Vec<u8>, ApiError> {
    if !valid_origin(&url) {
      return Err(ApiError::InvalidUrl);
    }
    Self::fetch(self.http.get(url)).await
  }

  async fn fetch(request: RequestBuilder) -> Result<Vec<u8>, ApiError> {
    // gpui has its own executor. only the socket work needs a tokio reactor.
    static IO: OnceLock<Result<Runtime, ApiError>> = OnceLock::new();
    let runtime = IO
      .get_or_init(|| {
        Builder::new_multi_thread()
          .worker_threads(1)
          .thread_name("liner-http")
          .enable_all()
          .build()
          .map_err(|_| ApiError::Network)
      })
      .as_ref()
      .map_err(|error| *error)?;
    let task = runtime.spawn(async move {
      let mut response = request.send().await?;
      if !response.status().is_success() {
        return Err(ApiError::Status(response.status().as_u16()));
      }
      if response
        .content_length()
        .is_some_and(|len| len > RESPONSE_LIMIT as u64)
      {
        return Err(ApiError::TooLarge);
      }
      let mut bytes = Vec::new();
      while let Some(chunk) = response.chunk().await? {
        if chunk.len() > RESPONSE_LIMIT - bytes.len() {
          return Err(ApiError::TooLarge);
        }
        bytes.extend_from_slice(&chunk);
      }
      Ok(bytes)
    });
    let _cancel = CancelOnDrop(task.abort_handle());
    task.await.map_err(|_| ApiError::Network)?
  }
}

struct CancelOnDrop(tokio::task::AbortHandle);

impl Drop for CancelOnDrop {
  fn drop(&mut self) {
    self.0.abort();
  }
}

fn valid_origin(url: &Url) -> bool {
  url.username().is_empty()
    && url.password().is_none()
    && (url.scheme() == "https"
      || (url.scheme() == "http"
        && matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"))))
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::{
    io::{BufRead, BufReader, Write},
    net::TcpListener,
    thread,
  };

  fn mock<T>(response: &'static str, call: impl FnOnce(LinerClient) -> T) -> T {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let base = format!("http://{}", listener.local_addr().unwrap());
    let server = thread::spawn(move || {
      let (mut stream, _) = listener.accept().unwrap();
      stream
        .set_read_timeout(Some(Duration::from_secs(2)))
        .unwrap();
      let request = BufReader::new(&stream)
        .lines()
        .map_while(Result::ok)
        .take_while(|line| !line.is_empty())
        .collect::<Vec<_>>()
        .join("\n")
        .to_lowercase();
      assert!(!request.contains("authorization:"));
      assert!(request.contains("user-agent: liner/"));
      if request.starts_with("get /probe ") {
        assert!(!request.contains("x-liner-"));
      } else {
        assert!(request.starts_with("get /v1/charts/tracks?window=12h&limit=9 "));
        assert!(request.contains("x-api-version: 2"));
        assert!(request.contains("x-liner-platform: desktop"));
      }
      stream.write_all(response.as_bytes()).unwrap();
    });
    let client = LinerClient::new(&base).unwrap();
    let result = call(client);
    server.join().unwrap();
    result
  }

  fn cover(response: &'static str) -> Result<Vec<u8>, ApiError> {
    mock(response, |client| {
      pollster::block_on(client.cover(client.base.join("/probe").unwrap()))
    })
  }

  #[test]
  fn charts_send_the_desktop_headers() {
    let result = mock(
      "HTTP/1.1 200 OK\r\nContent-Length: 12\r\n\r\n{\"items\":[]}",
      |client| pollster::block_on(client.get(Endpoint::ListeningNow)),
    );
    assert!(matches!(result, Ok(Section::ListeningNow(items)) if items.is_empty()));
  }

  #[test]
  fn rejects_unsafe_api_origins() {
    for base in [
      "http://example.test",
      "file:///tmp/foo",
      "https://a:b@example.test",
      "https://example.test?x=1",
    ] {
      assert!(matches!(LinerClient::new(base), Err(ApiError::InvalidUrl)));
    }
  }

  #[test]
  fn anonymous_request_reads_chunked_data() {
    assert_eq!(
      cover("HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n2\r\nok\r\n0\r\n\r\n").unwrap(),
      b"ok"
    );
  }

  #[test]
  fn never_follows_redirects_or_reads_oversized_bodies() {
    assert_eq!(
      cover("HTTP/1.1 302 Found\r\nLocation: /other\r\n\r\n"),
      Err(ApiError::Status(302))
    );
    assert_eq!(
      cover("HTTP/1.1 200 OK\r\nContent-Length: 2097153\r\n\r\n"),
      Err(ApiError::TooLarge)
    );
  }
}
