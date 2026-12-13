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
        while self.pending.len() >= self.next_len() {
            self.process(out)?;
        }
        Ok(())
    }

    /// Pads the last partial chunk with silence so the tail is not lost.
    pub fn finish(&mut self, out: &mut Vec<f32>) -> Result<(), String> {
        if self.resampler.is_some() && !self.pending.is_empty() {
            self.pending.resize(self.next_len(), 0.0);
            self.process(out)?;
        }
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
        self.pending.drain(..frames * channels);
        Ok(())
    }
}
