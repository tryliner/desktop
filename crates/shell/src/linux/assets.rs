//! `liner://app/` serves the built UI from a folder.

pub use crate::assets::ORIGIN;
use crate::assets::{mime, resolve};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use cef::wrapper::byte_read_handler::{ByteReadHandler, ByteStream};
use cef::wrapper::stream_resource_handler::StreamResourceHandler;
use cef::*;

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
