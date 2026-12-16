//! Worker-side channel and sample-rate conversion for interleaved PCM.
use rubato::{
  Resampler, SincFixedIn, SincInterpolationParameters, SincInterpolationType, WindowFunction,
  calculate_cutoff,
};

const BLOCK: usize = 1024;
const SINC_LEN: usize = 256;

#[derive(Debug)]
pub enum DspError {
  UnsupportedFormat {
    source: (u32, u16),
    target: (u32, u16),
  },
  IncompleteFrame,
  Finished,
  LengthOverflow,
  Setup(rubato::ResamplerConstructionError),
  Process(rubato::ResampleError),
  NoProgress,
}

impl std::fmt::Display for DspError {
  fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
    match self {
      Self::UnsupportedFormat { source, target } => {
        write!(f, "unsupported PCM conversion: {source:?} to {target:?}")
      }
      Self::IncompleteFrame => write!(f, "input does not contain complete PCM frames"),
      Self::Finished => write!(f, "PCM converter already finished"),
      Self::LengthOverflow => write!(f, "PCM frame count overflow"),
      Self::Setup(error) => write!(f, "resampler setup failed: {error}"),
      Self::Process(error) => write!(f, "resampling failed: {error}"),
      Self::NoProgress => write!(f, "resampler did not produce any output"),
    }
  }
}

impl std::error::Error for DspError {
  fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
    match self {
      Self::Setup(error) => Some(error),
      Self::Process(error) => Some(error),
      _ => None,
    }
  }
}

/// Stateful conversion for one stream. Run it on a worker, not a device callback.
pub struct Converter {
  source: (u32, u16),
  target: (u32, u16),
  state: Option<Box<SincState>>,
  finished: bool,
}

struct SincState {
  filter: SincFixedIn<f32>,
  input: Vec<Vec<f32>>,
  output: Vec<Vec<f32>>,
  buffered: usize,
  read: u64,
  emitted: u64,
}

impl Converter {
  /// Formats are (sample rate in Hz, channel count). Identical channel counts
  /// retain their order; only mono/stereo are remapped without layout metadata.
  pub fn new(source: (u32, u16), target: (u32, u16)) -> Result<Self, DspError> {
    let ratio = f64::from(target.0) / f64::from(source.0);
    if !(1.0 / 16.0..=16.0).contains(&ratio)
      || !(1..=64).contains(&source.1)
      || !(1..=64).contains(&target.1)
      || (source.1 != target.1 && source.1.max(target.1) > 2)
    {
      return Err(DspError::UnsupportedFormat { source, target });
    }
    let state = if source.0 == target.0 {
      None
    } else {
      let window = WindowFunction::BlackmanHarris2;
      let filter = SincFixedIn::new(
        ratio,
        1.0,
        SincInterpolationParameters {
          sinc_len: SINC_LEN,
          f_cutoff: calculate_cutoff(SINC_LEN, window),
          oversampling_factor: 128,
          interpolation: SincInterpolationType::Linear,
          window,
        },
        BLOCK,
        usize::from(target.1),
      )
      .map_err(DspError::Setup)?;
      Some(Box::new(SincState {
        input: filter.input_buffer_allocate(true),
        output: filter.output_buffer_allocate(true),
        filter,
        buffered: 0,
        read: 0,
        emitted: 0,
      }))
    };
    Ok(Self {
      source,
      target,
      state,
      finished: false,
    })
  }

  /// Append any available output. Input chunks can end at any frame boundary.
  pub fn push(&mut self, input: &[f32], output: &mut Vec<f32>) -> Result<(), DspError> {
    if self.finished {
      return Err(DspError::Finished);
    }
    let source_channels = usize::from(self.source.1);
    let target_channels = usize::from(self.target.1);
    if !input.len().is_multiple_of(source_channels) {
      return Err(DspError::IncompleteFrame);
    }
    let Some(state) = self.state.as_mut() else {
      if source_channels == target_channels {
        output.extend_from_slice(input);
      } else {
        for frame in input.chunks_exact(source_channels) {
          if target_channels == 1 {
            output.push(mono(frame));
          } else {
            output.extend_from_slice(&[frame[0]; 2]);
          }
        }
      }
      return Ok(());
    };

    state.read = state
      .read
      .checked_add((input.len() / source_channels) as u64)
      .ok_or(DspError::LengthOverflow)?;
    let limit = output_frames(state.read, self.source.0, self.target.0)?;
    for frame in input.chunks_exact(source_channels) {
      for (index, channel) in state.input.iter_mut().enumerate() {
        channel[state.buffered] = match (source_channels, target_channels) {
          (1, 2) => frame[0],
          (2, 1) => mono(frame),
          _ => frame[index],
        };
      }
      state.buffered += 1;
      if state.buffered == BLOCK {
        state.process(output, limit)?;
        state.buffered = 0;
      }
    }
    Ok(())
  }

  /// Append delayed tail frames without adding leading delay or trailing
  /// zero-padding to the source duration. Safe to call again after success.
  pub fn finish(&mut self, output: &mut Vec<f32>) -> Result<(), DspError> {
    if self.finished {
      return Ok(());
    }
    if let Some(state) = self.state.as_mut() {
      let limit = output_frames(state.read, self.source.0, self.target.0)?;
      while state.emitted < limit {
        for channel in &mut state.input {
          channel[state.buffered..].fill(0.0);
        }
        state.process(output, limit)?;
        state.buffered = 0;
      }
    }
    self.finished = true;
    Ok(())
  }
}

impl SincState {
  fn process(&mut self, output: &mut Vec<f32>, limit: u64) -> Result<(), DspError> {
    let (_, frames) = self
      .filter
      .process_into_buffer(&self.input, &mut self.output, None)
      .map_err(DspError::Process)?;
    if frames == 0 {
      return Err(DspError::NoProgress);
    }
    // SincFixedIn withholds output until it has enough input look-ahead;
    // output_delay() describes that latency, not leading samples to discard.
    let count = frames.min(usize::try_from(limit - self.emitted).unwrap_or(usize::MAX));
    output.reserve(count * self.output.len());
    for frame in 0..count {
      output.extend(self.output.iter().map(|channel| channel[frame]));
    }
    self.emitted += count as u64;
    Ok(())
  }
}

fn output_frames(frames: u64, source_rate: u32, target_rate: u32) -> Result<u64, DspError> {
  let count = u128::from(frames) * u128::from(target_rate) / u128::from(source_rate);
  u64::try_from(count).map_err(|_| DspError::LengthOverflow)
}

fn mono(stereo: &[f32]) -> f32 {
  0.5 * stereo[0] + 0.5 * stereo[1]
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::f32::consts::TAU;

  #[test]
  fn exact_passthrough_and_channel_mapping() {
    let input = [0.25, 1.0, -0.5, 0.0];
    let mut output = Vec::new();
    Converter::new((48_000, 2), (48_000, 2))
      .unwrap()
      .push(&input, &mut output)
      .unwrap();
    assert_eq!(output, input);

    output.clear();
    Converter::new((48_000, 2), (48_000, 1))
      .unwrap()
      .push(&input, &mut output)
      .unwrap();
    assert_eq!(output, [0.625, -0.25]);

    let mut duplicated = Vec::new();
    Converter::new((48_000, 1), (48_000, 2))
      .unwrap()
      .push(&output, &mut duplicated)
      .unwrap();
    assert_eq!(duplicated, [0.625, 0.625, -0.25, -0.25]);
  }

  #[test]
  fn invalid_formats_and_partial_frames_are_explicit() {
    for source in [(0, 2), (1, 2), (44_100, 0), (44_100, 6)] {
      assert!(matches!(
        Converter::new(source, (48_000, 2)),
        Err(DspError::UnsupportedFormat { .. })
      ));
    }
    let mut stream = Converter::new((44_100, 2), (48_000, 2)).unwrap();
    let mut output = vec![1.0];
    assert!(matches!(
      stream.push(&[0.0], &mut output),
      Err(DspError::IncompleteFrame)
    ));
    stream.finish(&mut output).unwrap();
    stream.finish(&mut output).unwrap();
    assert_eq!(output, [1.0]);
    assert!(matches!(
      stream.push(&[], &mut output),
      Err(DspError::Finished)
    ));
  }

  fn resample(input: &[f32], from: u32, to: u32, chunk: usize) -> Vec<f32> {
    let mut stream = Converter::new((from, 1), (to, 1)).unwrap();
    let mut output = Vec::new();
    for input in input.chunks(chunk) {
      stream.push(input, &mut output).unwrap();
    }
    stream.finish(&mut output).unwrap();
    assert_eq!(output.len(), input.len() * to as usize / from as usize);
    output
  }

  #[test]
  fn resampling_is_chunk_invariant_and_keeps_short_clip_and_delayed_tail() {
    let input: Vec<_> = (0..5_047).map(|i| (i as f32 * 0.1).sin()).collect();
    let one = resample(&input, 44_100, 48_000, input.len());
    let many = resample(&input, 44_100, 48_000, 11);
    assert_eq!(one, many);
    assert!(
      many[many.len() - 12..]
        .iter()
        .any(|value| value.abs() > 0.1)
    );
    let short = resample(&[0.25; 5], 44_100, 48_000, 2);
    assert!(short.iter().any(|value| value.abs() > 0.1));
  }

  #[test]
  fn downsampling_preserves_passband_and_rejects_an_alias() {
    fn band_rms(frequency: f32) -> f32 {
      let source: Vec<_> = (0..24_000)
        .map(|frame| (TAU * frame as f32 * frequency / 48_000.0).sin())
        .collect();
      let output = resample(&source, 48_000, 24_000, 257);
      let stable = &output[512..output.len() - 512];
      (stable.iter().map(|s| s * s).sum::<f32>() / stable.len() as f32).sqrt()
    }
    assert!((band_rms(2_000.0) - 0.5_f32.sqrt()).abs() < 0.01);
    assert!(band_rms(18_000.0) < 0.001);
  }
}
