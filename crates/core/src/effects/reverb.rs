use realfft::{ComplexToReal, RealFftPlanner, RealToComplex, num_complex::Complex32};
use std::sync::Arc;

use crate::decode::Spec;

/// Uniform partitioned convolution. Keep one block of overlap per channel and
/// the spectra of the last 2.8 seconds. All FFTs run on the decoder thread.
pub(super) struct Reverb {
    channels: usize,
    block: usize,
    pending: Vec<f32>,
    filters: Vec<Channel>,
    head: usize,
    forward: Arc<dyn RealToComplex<f32>>,
    inverse: Arc<dyn ComplexToReal<f32>>,
    time: Vec<f32>,
    sum: Vec<Complex32>,
    scratch: Vec<Complex32>,
}

struct Channel {
    impulse: Vec<Vec<Complex32>>,
    history: Vec<Vec<Complex32>>,
    overlap: Vec<f32>,
}

impl Reverb {
    pub fn new(spec: Spec, level: f32) -> Self {
        let block = (spec.rate as usize / 48).next_power_of_two();
        let mut planner = RealFftPlanner::new();
        let forward = planner.plan_fft_forward(2 * block);
        let inverse = planner.plan_fft_inverse(2 * block);
        let mut time = forward.make_input_vec();
        let mut scratch =
            vec![Complex32::default(); forward.get_scratch_len().max(inverse.get_scratch_len())];
        let mut filters = Vec::new();
        for response in impulse_response(spec, level) {
            let mut impulse = Vec::new();
            for part in response.chunks(block) {
                time.fill(0.0);
                for (x, y) in time.iter_mut().zip(part) {
                    // realfft's inverse is unscaled.
                    *x = y / (2 * block) as f32;
                }
                let mut spectrum = forward.make_output_vec();
                forward
                    .process_with_scratch(&mut time, &mut spectrum, &mut scratch)
                    .unwrap();
                impulse.push(spectrum);
            }
            filters.push(Channel {
                history: vec![forward.make_output_vec(); impulse.len()],
                impulse,
                overlap: vec![0.0; block],
            });
        }
        Self {
            channels: spec.channels,
            block,
            pending: Vec::new(),
            filters,
            head: 0,
            sum: forward.make_output_vec(),
            forward,
            inverse,
            time,
            scratch,
        }
    }

    pub fn pending_frames(&self) -> usize {
        self.pending.len() / self.channels
    }

    pub fn process(&mut self, data: &mut Vec<f32>) {
        self.pending.append(data);
        let len = self.block * self.channels;
        let complete = self.pending.len() / len * len;
        data.extend(self.pending.drain(..complete));
        for chunk in data.chunks_exact_mut(len) {
            self.mix(chunk);
        }
    }

    /// Drain the dry frames, without extending the duration of the queue.
    pub fn finish(mut self, out: &mut Vec<f32>) {
        let valid = self.pending.len();
        self.pending.resize(self.channels * self.block, 0.0);
        std::mem::swap(out, &mut self.pending);
        self.mix(out);
        out.truncate(valid);
    }

    fn mix(&mut self, data: &mut [f32]) {
        for (c, channel) in self.filters.iter_mut().enumerate() {
            self.time[self.block..].fill(0.0);
            for (dest, frame) in self.time.iter_mut().zip(data.chunks_exact(self.channels)) {
                *dest = frame[c];
            }
            self.forward
                .process_with_scratch(
                    &mut self.time,
                    &mut channel.history[self.head],
                    &mut self.scratch,
                )
                .unwrap();
            self.sum.fill(Complex32::default());
            let (before, after) = channel.history.split_at(self.head);
            for (input, response) in after.iter().chain(before).zip(&channel.impulse) {
                for ((sum, sample), gain) in self.sum.iter_mut().zip(input).zip(response) {
                    *sum += sample * gain;
                }
            }
            self.inverse
                .process_with_scratch(&mut self.sum, &mut self.time, &mut self.scratch)
                .unwrap();
            for (i, frame) in data.chunks_exact_mut(self.channels).enumerate() {
                frame[c] += self.time[i] + channel.overlap[i];
            }
            channel.overlap.copy_from_slice(&self.time[self.block..]);
        }
        self.head = self
            .head
            .checked_sub(1)
            .unwrap_or(self.filters[0].history.len() - 1);
    }
}

/// Same attack, envelope and damping as pitchShifter.ts. Deterministic noise
/// keeps the room stable when seeking or changing tracks.
fn impulse_response(spec: Spec, level: f32) -> Vec<Vec<f32>> {
    let rate = spec.rate as f32;
    let len = (rate * 2.8) as usize;
    let mut noise = 0xa173c61bu32;
    let mut response = vec![vec![0.0; len]; spec.channels.min(2)];
    let mut energy = 0.0;
    for channel in &mut response {
        let mut low = 0.0;
        for (i, sample) in channel.iter_mut().enumerate() {
            noise ^= noise << 13;
            noise ^= noise >> 17;
            noise ^= noise << 5;
            let t = i as f32 / rate;
            let damping = (0.75 - 0.45 * t / 2.8).max(0.15);
            low += damping * (noise as i32 as f32 / 2147483648.0 - low);
            *sample = low * (t / 0.015).min(1.0) * (-2.5 * t / 2.4).exp();
            energy += f64::from(*sample).powi(2);
        }
    }
    // Web Audio ConvolverNode normalization uses the RMS across both
    // channels. The earlier peak normalization cancels out in this ratio.
    let rms = (energy / (len * response.len()) as f64).sqrt() as f32;
    let gain = level * 10.0_f32.powf(-58.0 / 20.0) * 44100.0 / (rate * rms);
    for channel in &mut response {
        highpass(channel, rate, gain);
    }
    response
}

/// Fold the wet path's linear 120 Hz high-pass into the impulse. Web Audio
/// defines Q in dB for high-pass filters. Use double precision near DC.
fn highpass(samples: &mut [f32], rate: f32, gain: f32) {
    let omega = std::f64::consts::TAU * 120.0 / f64::from(rate);
    let alpha = omega.sin() / (2.0 * 10.0_f64.powf(0.7 / 20.0));
    let b = (1.0 + omega.cos()) * 0.5 / (1.0 + alpha);
    let a1 = -2.0 * omega.cos() / (1.0 + alpha);
    let a2 = (1.0 - alpha) / (1.0 + alpha);
    let (mut z1, mut z2) = (0.0, 0.0);
    for x in samples {
        let v = b * f64::from(*x);
        let y = v + z1;
        z1 = -2.0 * v - a1 * y + z2;
        z2 = v - a2 * y;
        *x = y as f32 * gain;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn partitioned_mix_matches_direct_convolution_across_blocks_and_wraparound() {
        let spec = Spec {
            rate: 8000,
            channels: 2,
        };
        let response = impulse_response(spec, 0.35);
        assert_ne!(response[0], response[1]);
        let mut room = Reverb::new(spec, 0.35);
        let mut signal = vec![0.0; 2 * 25137];
        let impulses = [
            (0, 0, 1.0),
            (255, 0, -0.5),
            (258, 1, 0.9),
            (23281, 1, -0.25),
        ];
        for (i, c, v) in impulses {
            signal[2 * i + c] = v;
        }
        let mut actual = Vec::new();
        for packet in signal.chunks(2 * 139) {
            let mut chunk = packet.to_vec();
            room.process(&mut chunk);
            actual.extend(chunk);
        }
        let mut last = Vec::new();
        room.finish(&mut last);
        actual.extend(last);
        assert_eq!(actual.len(), signal.len());
        for (i, c, v) in impulses {
            for (dest, gain) in signal[2 * i + c..].iter_mut().step_by(2).zip(&response[c]) {
                *dest += v * gain;
            }
        }
        for (a, b) in actual.into_iter().zip(signal) {
            assert!((a - b).abs() < 1e-6);
        }
    }
}
