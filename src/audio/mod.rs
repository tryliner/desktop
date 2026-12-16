//! Caller-driven, single-file audio pipeline, independent of application UI.
//!
//! Open the output, then open a file with its format. A non-real-time worker
//! calls [Output::pump] until the file is queued; on backpressure it yields
//! before retrying. Keep the output alive for its buffered tail to play.
//! The device callback never opens files, decodes, resamples, or allocates.

mod decode;
mod dsp;
mod output;

pub use output::{Output, OutputError};

use std::path::Path;

use decode::{DecodeError, Decoder};
use dsp::{Converter, DspError};
use output::PcmWriter;

#[derive(Debug, thiserror::Error)]
pub enum AudioError {
  #[error(transparent)]
  Decode(#[from] DecodeError),
  #[error(transparent)]
  Convert(#[from] DspError),
  #[error(transparent)]
  Output(#[from] OutputError),
  #[error("audio file was prepared for a different output PCM format")]
  FormatMismatch,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum PumpStatus {
  /// A source chunk was decoded or samples were submitted.
  Progress,
  /// No room for a whole frame. Yield before calling again.
  Backpressure,
  /// Source exhausted and all PCM submitted, not necessarily yet audible.
  Finished,
}

/// A decoder, converter and at most one converted chunk awaiting output.
/// This type owns no worker, audio stream, playback controls or queue.
pub struct AudioFile {
  decoder: Decoder,
  converter: Converter,
  format: (u32, u16),
  pending: Vec<f32>,
  cursor: usize,
  eof: bool,
}

impl AudioFile {
  pub fn open(path: &Path, format: (u32, u16)) -> Result<Self, AudioError> {
    let decoder = Decoder::open(path)?;
    let converter = Converter::new(decoder.format(), format)?;
    Ok(Self {
      decoder,
      converter,
      format,
      pending: Vec::new(),
      cursor: 0,
      eof: false,
    })
  }

  fn pump(&mut self, writer: &mut PcmWriter) -> Result<PumpStatus, AudioError> {
    if self.format != writer.format {
      return Err(AudioError::FormatMismatch);
    }
    if self.cursor < self.pending.len() {
      let written = writer.write_interleaved(&self.pending[self.cursor..])?;
      self.cursor += written;
      return Ok(if written == 0 {
        PumpStatus::Backpressure
      } else {
        PumpStatus::Progress
      });
    }
    if self.eof {
      return Ok(PumpStatus::Finished);
    }
    self.pending.clear();
    self.cursor = 0;
    if let Some(chunk) = self.decoder.next_chunk()? {
      self.converter.push(&chunk, &mut self.pending)?;
    } else {
      self.converter.finish(&mut self.pending)?;
      self.eof = true;
    }
    Ok(PumpStatus::Progress)
  }
}

impl Output {
  /// Advances at most one file chunk or one pending write. Decoding may block
  /// on filesystem I/O; call from a worker, not a UI or audio callback.
  pub fn pump(&mut self, file: &mut AudioFile) -> Result<PumpStatus, AudioError> {
    self.check_health()?;
    file.pump(&mut self.writer)
  }
}

#[cfg(test)]
mod integration_tests;
