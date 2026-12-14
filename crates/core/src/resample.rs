use audioadapter_buffers::direct::InterleavedSlice;
use rubato::{Fft, FixedSync, Indexing, Resampler};

use crate::decode::Spec;

const CHUNK: usize = 1024;

/// Brings decoded audio to the rate and channel layout of the output device.
pub struct Converter {
    input: Spec,
    output: Spec,
    resampler: Option<Fft<f32>>,
    /// Remapped samples waiting for a full resampler chunk.
    pending: Vec<f32>,
    delay: usize,
    input_frames: u64,
    output_frames: u64,
}

impl Converter {
    pub fn new(input: Spec, output: Spec) -> Result<Self, String> {
        let resampler = if input.rate == output.rate {
            None
        } else {
            let resampler = Fft::new(
                input.rate as usize,
                output.rate as usize,
                CHUNK,
                output.channels,
                FixedSync::Input,
            );
            Some(resampler.map_err(|error| error.to_string())?)
        };
        Ok(Self {
            input,
            output,
            delay: resampler.as_ref().map_or(0, |r| r.output_delay()),
            input_frames: 0,
            output_frames: 0,
            resampler,
            pending: Vec::new(),
        })
    }

    pub fn push(&mut self, samples: &[f32], out: &mut Vec<f32>) -> Result<(), String> {
        for frame in samples.chunks_exact(self.input.channels) {
            for channel in 0..self.output.channels {
                // mono goes to both speakers, surround channels stay silent
                let sample = match channel {
                    0 => frame[0],
                    1 => frame[1.min(frame.len() - 1)],
                    _ => 0.0,
                };
                self.pending.push(sample);
            }
        }
        if self.resampler.is_none() {
            out.append(&mut self.pending);
            return Ok(());
        }
        self.input_frames += (samples.len() / self.input.channels) as u64;
        while self.pending.len() >= self.next_len() {
            self.process(out)?;
        }
        Ok(())
    }

    /// Flush the filter even for a whole number of chunks. Neither its startup
    /// delay nor the padding at the end belongs between consecutive tracks.
    pub fn finish(&mut self, out: &mut Vec<f32>) -> Result<(), String> {
        if self.resampler.is_none() {
            return Ok(());
        }
        let rate = u64::from(self.input.rate);
        let target = (self.input_frames * u64::from(self.output.rate) + rate / 2) / rate;
        while self.output_frames < target {
            self.pending.resize(self.next_len(), 0.0);
            self.process(out)?;
        }
        let padding = (self.output_frames - target) as usize * self.output.channels;
        out.truncate(out.len() - padding);
        self.output_frames = target;
        Ok(())
    }

    fn next_len(&self) -> usize {
        let frames = self.resampler.as_ref().map_or(0, |r| r.input_frames_next());
        frames * self.output.channels
    }

    fn process(&mut self, out: &mut Vec<f32>) -> Result<(), String> {
        let Some(resampler) = &mut self.resampler else {
            return Ok(());
        };
        let channels = self.output.channels;
        let frames = resampler.input_frames_next();
        let capacity = resampler.output_frames_max();
        let start = out.len();
        out.resize(start + capacity * channels, 0.0);

        let input = InterleavedSlice::new(&self.pending[..frames * channels], channels, frames)
            .map_err(|error| error.to_string())?;
        let mut output = InterleavedSlice::new_mut(&mut out[start..], channels, capacity)
            .map_err(|error| error.to_string())?;
        let (_, written) = resampler
            .process_into_buffer(&input, &mut output, Some(&Indexing::new()))
            .map_err(|error| error.to_string())?;

        out.truncate(start + written * channels);
        let skip = written.min(self.delay);
        self.delay -= skip;
        out.drain(start..start + skip * channels);
        self.output_frames += (written - skip) as u64;
        self.pending.drain(..frames * channels);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resampling_keeps_both_ends_and_only_the_expected_frames() {
        for (rate, target) in [
            (44100, 48000),
            (48000, 44100),
            (24000, 48000),
            (48000, 24000),
        ] {
            for frames in [17, CHUNK, CHUNK * 4 + 39] {
                let input = Spec { rate, channels: 1 };
                let output = Spec {
                    rate: target,
                    channels: 2,
                };
                let mut converter = Converter::new(input, output).unwrap();
                let mut samples = Vec::new();
                for chunk in vec![0.5; frames].chunks(313) {
                    converter.push(chunk, &mut samples).unwrap();
                }
                converter.finish(&mut samples).unwrap();
                let expected = (frames as f64 * target as f64 / rate as f64).round() as usize;
                assert_eq!(samples.len(), expected * 2);
                assert!(
                    samples[0] > 0.2 && samples.last().unwrap() > &0.2,
                    "{rate} -> {target}, {frames}"
                );
            }
        }
    }
}
