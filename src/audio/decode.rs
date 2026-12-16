//! Streaming file decoder. It owns the demuxer and never touches an audio callback.
use std::{fs::File, path::Path};

use symphonia::core::{
  codecs::{
    audio::{AudioDecoder, AudioDecoderOptions},
    registry::CodecRegistry,
  },
  errors::Error,
  formats::{FormatOptions, FormatReader, TrackType, probe::Hint},
  io::MediaSourceStream,
  meta::MetadataOptions,
};
use symphonia_adapter_libopus::OpusDecoder;

pub(super) type DecodeError = Error;

pub(super) struct Decoder {
  reader: Box<dyn FormatReader>,
  decoder: Box<dyn AudioDecoder>,
  track: u32,
  format: (u32, u16),
  first: Option<Vec<f32>>,
}

impl Decoder {
  pub(super) fn open(path: &Path) -> Result<Self, DecodeError> {
    let source = MediaSourceStream::new(Box::new(File::open(path)?), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = path.extension().and_then(|ext| ext.to_str()) {
      hint.with_extension(ext);
    }
    let reader = symphonia::default::get_probe().probe(
      &hint,
      source,
      FormatOptions::default(),
      MetadataOptions::default(),
    )?;
    let track = reader
      .default_track(TrackType::Audio)
      .ok_or(Error::Unsupported("no audio track"))?;
    let params = track
      .codec_params
      .as_ref()
      .and_then(|p| p.audio())
      .ok_or(Error::Unsupported("no audio codec parameters"))?;
    let mut registry = CodecRegistry::new();
    symphonia::default::register_enabled_codecs(&mut registry);
    registry.register_audio_decoder::<OpusDecoder>();
    let decoder = registry.make_audio_decoder(params, &AudioDecoderOptions::default())?;
    let track = track.id;
    let mut stream = Self {
      reader,
      decoder,
      track,
      format: (0, 0),
      first: None,
    };
    stream.first = stream.read_packet()?;
    if stream.first.is_none() {
      return Err(Error::DecodeError("file contains no decodable audio"));
    }
    Ok(stream)
  }

  /// Sample rate in Hz and channel count for the interleaved PCM.
  pub(super) fn format(&self) -> (u32, u16) {
    self.format
  }

  pub(super) fn next_chunk(&mut self) -> Result<Option<Vec<f32>>, DecodeError> {
    if let Some(samples) = self.first.take() {
      return Ok(Some(samples));
    }
    self.read_packet()
  }

  fn read_packet(&mut self) -> Result<Option<Vec<f32>>, DecodeError> {
    while let Some(packet) = self.reader.next_packet()? {
      if packet.track_id != self.track {
        continue;
      }
      let audio = self.decoder.decode(&packet)?;
      let channels = u16::try_from(audio.spec().channels().count())
        .map_err(|_| Error::Unsupported("too many audio channels"))?;
      let spec = (audio.spec().rate(), channels);
      let mut pcm: Vec<f32> = Vec::new();
      audio.copy_to_vec_interleaved(&mut pcm);
      if pcm.is_empty() {
        continue;
      }
      if spec.0 == 0 || channels == 0 || !pcm.len().is_multiple_of(usize::from(channels)) {
        return Err(Error::DecodeError("invalid PCM format"));
      }
      if self.format != (0, 0) && self.format != spec {
        return Err(Error::Unsupported("audio format changed within the stream"));
      }
      self.format = spec;
      return Ok(Some(pcm));
    }
    Ok(None)
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::io::Write;

  #[test]
  fn stereo_pcm_preserves_rate_and_interleaving_and_returns_eof() {
    let mut wav = tempfile::NamedTempFile::new().unwrap();
    wav.write_all(b"RIFF\x2c\0\0\0WAVEfmt \x10\0\0\0\x01\0\x02\0\x80\xbb\0\0\0\xee\x02\0\x04\0\x10\0data\x08\0\0\0").unwrap();
    for sample in [-32768_i16, 16384, 0, -8192] {
      wav.write_all(&sample.to_le_bytes()).unwrap();
    }
    let mut decoder = Decoder::open(wav.path()).unwrap();
    assert_eq!(decoder.format(), (48000, 2));
    assert_eq!(
      decoder.next_chunk().unwrap().unwrap(),
      [-1., 0.5, 0., -0.25]
    );
    assert!(decoder.next_chunk().unwrap().is_none());
    assert!(decoder.next_chunk().unwrap().is_none());
  }

  #[test]
  fn rejects_missing_or_unknown_files() {
    let temp = tempfile::tempdir().unwrap();
    assert!(Decoder::open(&temp.path().join("missing.wav")).is_err());
    let junk = temp.path().join("not-a-song.mp3");
    std::fs::write(&junk, b"not an audio stream").unwrap();
    assert!(Decoder::open(&junk).is_err());
  }
}
