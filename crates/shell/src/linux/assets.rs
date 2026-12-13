//! `liner://app/` serves the built UI from a folder.

use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, Mutex};

use cef::wrapper::byte_read_handler::{ByteReadHandler, ByteStream};
use cef::wrapper::stream_resource_handler::StreamResourceHandler;
use cef::*;

pub const ORIGIN: &str = "liner://app";

fn mime(path: &Path) -> &'static str {
    match path.extension().and_then(|ext| ext.to_str()) {
        Some("html") => "text/html",
        Some("js") => "text/javascript",
        Some("css") => "text/css",
        Some("json") => "application/json",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("woff2") => "font/woff2",
        Some("wasm") => "application/wasm",
        _ => "application/octet-stream",
    }
}

fn resolve(root: &Path, url: &str) -> Option<PathBuf> {
    let path = url.strip_prefix(ORIGIN)?;
    let path = path.split(['?', '#']).next()?.trim_start_matches('/');
    let relative = Path::new(path);
    // nothing outside the folder, no matter what the url says
    if !relative
        .components()
        .all(|part| matches!(part, Component::Normal(_)))
    {
        return None;
    }
    let file = root.join(relative);
    if file.is_file() {
        Some(file)
    } else if relative.extension().is_none() {
        // client side routes all load the app
        Some(root.join("index.html"))
    } else {
        None
    }
}

wrap_scheme_handler_factory! {
    pub struct Assets {
        root: PathBuf,
    }

    impl SchemeHandlerFactory {
        fn create(
            &self,
            _browser: Option<&mut Browser>,
            _frame: Option<&mut Frame>,
            _scheme_name: Option<&CefString>,
            request: Option<&mut Request>,
        ) -> Option<ResourceHandler> {
            let url = CefString::from(&request?.url()).to_string();
            let (status, path, body) = match resolve(&self.root, &url)
                .and_then(|path| std::fs::read(&path).ok().map(|body| (path, body)))
            {
                Some((path, body)) => (200, path, body),
                None => (404, PathBuf::new(), Vec::new()),
            };
            let mut reader = ByteReadHandler::new(Arc::new(Mutex::new(ByteStream::new(body))));
            let stream = stream_reader_create_for_handler(Some(&mut reader))?;
            Some(StreamResourceHandler::new(
                status,
                if status == 200 { "OK" } else { "Not Found" }.to_owned(),
                mime(&path).to_owned(),
                None,
                Some(stream),
            ))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_inside_the_folder() {
        let root = Path::new("/srv/ui");
        assert_eq!(resolve(root, "liner://app/../secret.txt"), None);
        assert_eq!(resolve(root, "liner://app//etc/passwd.txt"), None);
        assert_eq!(resolve(root, "https://example.com/index.html"), None);
        assert_eq!(
            resolve(root, "liner://app/library?tab=1"),
            Some(root.join("index.html"))
        );
    }
}
