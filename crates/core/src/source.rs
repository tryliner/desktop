use std::fs::File;
use std::io;
use std::path::Path;

use symphonia::core::io::MediaSource;

use crate::Track;

pub mod youtube;

pub struct Input {
    pub media: Box<dyn MediaSource>,
    /// Only a hint for the format probe.
    pub extension: Option<String>,
}

/// Where audio bytes come from. YouTube, SoundCloud and the offline cache will
/// each be one of these, so the player never learns about any of them.
pub trait Source: Send + Sync + 'static {
    /// Runs on the playback thread, so it is fine to block on the network here.
    fn open(&self, track: &Track) -> io::Result<Input>;
}

/// Local files, `track.id` is the path.
pub struct Files;

impl Source for Files {
    fn open(&self, track: &Track) -> io::Result<Input> {
        let path = Path::new(&track.id);
        Ok(Input {
            media: Box::new(File::open(path)?),
            extension: path
                .extension()
                .and_then(|ext| ext.to_str())
                .map(str::to_owned),
        })
    }
}
