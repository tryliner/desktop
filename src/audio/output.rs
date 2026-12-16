//! Nonblocking PCM handoff to the native output callback.

use std::sync::{
  Arc,
  atomic::{AtomicBool, Ordering},
};

use cpal::{
  Device, FromSample, SampleFormat, SizedSample, Stream, StreamConfig,
  traits::{DeviceTrait, HostTrait, StreamTrait},
};
use ringbuf::{
  HeapCons, HeapProd, HeapRb,
  traits::{Consumer, Observer, Producer, Split},
};

const MAX_SAMPLES: usize = 1 << 20;

#[derive(Debug, thiserror::Error)]
pub enum OutputError {
  #[error("there is no default output device")]
  NoDevice,
  #[error("could not query the default output configuration: {0}")]
  Config(#[from] cpal::DefaultStreamConfigError),
  #[error("unsupported output sample format: {0}")]
  SampleFormat(SampleFormat),
  #[error("invalid PCM format or buffer capacity")]
  InvalidFormat,
  #[error("PCM buffer does not contain whole interleaved frames")]
  PartialFrame,
  #[error("could not open the native output stream: {0}")]
  Build(#[from] cpal::BuildStreamError),
  #[error("could not start the native output stream: {0}")]
  Start(#[from] cpal::PlayStreamError),
  #[error("native output stopped after a device or stream error")]
  StreamFailed,
}

pub(super) struct PcmWriter {
  pub(super) format: (u32, u16),
  ring: HeapProd<f32>,
}

pub(super) struct PcmReader {
  channels: usize,
  ring: HeapCons<f32>,
}

pub(super) fn buffered(
  format: (u32, u16),
  frames: usize,
) -> Result<(PcmWriter, PcmReader), OutputError> {
  let channels = usize::from(format.1);
  let samples = frames
    .checked_mul(channels)
    .filter(|&samples| format.0 > 0 && (1..=MAX_SAMPLES).contains(&samples))
    .ok_or(OutputError::InvalidFormat)?;
  let (prod, cons) = HeapRb::new(samples).split();
  Ok((
    PcmWriter { format, ring: prod },
    PcmReader {
      channels,
      ring: cons,
    },
  ))
}

impl PcmWriter {
  pub(super) fn write_interleaved(&mut self, pcm: &[f32]) -> Result<usize, OutputError> {
    if !pcm.len().is_multiple_of(usize::from(self.format.1)) {
      return Err(OutputError::PartialFrame);
    }
    Ok(self.ring.push_slice(pcm))
  }
}

impl PcmReader {
  /// Always fills the buffer. Missing frames become digital silence.
  pub(super) fn render<T: FromSample<f32> + Copy>(&mut self, output: &mut [T]) -> usize {
    let len = output.len() - output.len() % self.channels;
    // Snapshot once. A producer commit midway through this callback must not
    // splice a new channel into a frame that has already started as silence.
    // The iterator publishes its consumed count on drop, once per callback.
    let samples = self.ring.pop_iter();
    let consumed = samples.len().min(len);
    for (sample, value) in output[..consumed].iter_mut().zip(samples) {
      *sample = T::from_sample_(if value.is_finite() {
        value.clamp(-1., 1.)
      } else {
        0.
      });
    }
    output[consumed..].fill(T::from_sample_(0.));
    consumed
  }
}

/// One system audio output stream. Dropping it releases the device.
/// Opening starts a silent callback until a producer supplies PCM.
pub struct Output {
  _stream: Stream,
  failed: Arc<AtomicBool>,
  pub(super) writer: PcmWriter,
}

impl Output {
  pub fn open_default() -> Result<Self, OutputError> {
    let device = cpal::default_host()
      .default_output_device()
      .ok_or(OutputError::NoDevice)?;
    let config = device.default_output_config()?;
    let format = (config.sample_rate().0, config.channels());
    let frames = usize::try_from((format.0 / 4).max(1)).map_err(|_| OutputError::InvalidFormat)?;
    let (writer, reader) = buffered(format, frames)?;
    let failed = Arc::new(AtomicBool::new(false));
    let state = failed.clone();
    let config_data = config.config();
    let stream = match config.sample_format() {
      SampleFormat::I8 => stream::<i8>(&device, &config_data, reader, state),
      SampleFormat::I16 => stream::<i16>(&device, &config_data, reader, state),
      SampleFormat::I24 => stream::<cpal::I24>(&device, &config_data, reader, state),
      SampleFormat::I32 => stream::<i32>(&device, &config_data, reader, state),
      SampleFormat::I64 => stream::<i64>(&device, &config_data, reader, state),
      SampleFormat::U8 => stream::<u8>(&device, &config_data, reader, state),
      SampleFormat::U16 => stream::<u16>(&device, &config_data, reader, state),
      SampleFormat::U32 => stream::<u32>(&device, &config_data, reader, state),
      SampleFormat::U64 => stream::<u64>(&device, &config_data, reader, state),
      SampleFormat::F32 => stream::<f32>(&device, &config_data, reader, state),
      SampleFormat::F64 => stream::<f64>(&device, &config_data, reader, state),
      other => return Err(OutputError::SampleFormat(other)),
    }?;
    stream.play()?;
    Ok(Self {
      _stream: stream,
      failed,
      writer,
    })
  }

  /// Sample rate (Hz) and interleaved channel count.
  pub fn format(&self) -> (u32, u16) {
    self.writer.format
  }

  /// Writes PCM without blocking. Returns the number of **samples** accepted,
  /// always a multiple of the channel count. Zero indicates backpressure.
  pub fn write_interleaved(&mut self, pcm: &[f32]) -> Result<usize, OutputError> {
    self.check_health()?;
    self.writer.write_interleaved(pcm)
  }

  /// Samples still waiting in Liner's ring. Zero does not guarantee that the
  /// operating system or hardware has presented the final frame.
  pub fn buffered_samples(&self) -> usize {
    self.writer.ring.occupied_len()
  }

  /// A stream fault is sticky; recreate the output to recover.
  pub fn check_health(&self) -> Result<(), OutputError> {
    if self.failed.load(Ordering::Acquire) {
      Err(OutputError::StreamFailed)
    } else {
      Ok(())
    }
  }
}

fn stream<T: SizedSample + FromSample<f32> + Copy>(
  device: &Device,
  config: &StreamConfig,
  mut reader: PcmReader,
  failed: Arc<AtomicBool>,
) -> Result<Stream, cpal::BuildStreamError> {
  device.build_output_stream(
    config,
    move |output: &mut [T], _| {
      reader.render(output);
    },
    move |_| {
      failed.store(true, Ordering::Release);
    },
    None,
  )
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn stereo_backpressure_never_splits_frames_and_underrun_is_silent() {
    let (mut writer, mut reader) = buffered((48_000, 2), 2).unwrap();
    assert!(matches!(
      writer.write_interleaved(&[0.3]),
      Err(OutputError::PartialFrame)
    ));
    assert_eq!(
      writer
        .write_interleaved(&[0.25, -0.5, 0.75, -1.0, 0.0, 0.0])
        .unwrap(),
      4
    );
    assert_eq!(writer.write_interleaved(&[0.0, 0.0]).unwrap(), 0);

    let mut uneven = [1.0_f32; 3];
    assert_eq!(reader.render(&mut uneven), 2);
    assert_eq!(uneven, [0.25, -0.5, 0.0]);
    assert_eq!(writer.write_interleaved(&[2.0, f32::NAN]).unwrap(), 2);

    let mut final_block = [1.0_f32; 6];
    assert_eq!(reader.render(&mut final_block), 4);
    assert_eq!(final_block, [0.75, -1.0, 1.0, 0.0, 0.0, 0.0]);
    let mut unsigned = [0_u16; 2];
    assert_eq!(reader.render(&mut unsigned), 0);
    assert_eq!(unsigned, [32768; 2]);
  }
}
