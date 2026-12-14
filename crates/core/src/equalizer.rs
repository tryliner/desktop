//! The Web Audio equalizer used by the picker. Construct all coefficients
//! before starting the stream. Changing a preset needs one atomic load and
//! no allocation on the audio thread.
use std::f64::consts::{SQRT_2, TAU};

const BANDS: [u32; 10] = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const Q: f64 = 1.4;
const FLAT: usize = 24;
const STEPS: usize = 49;

pub fn normalize(gains: [f32; 10]) -> [f32; 10] {
    gains.map(|db| {
        if db.is_finite() {
            // Math.round in the picker rounds ties toward positive infinity.
            (db.clamp(-12.0, 12.0) * 2.0 + 0.5).floor() / 2.0
        } else {
            0.0
        }
    })
}

/// Six bits per normalized half-dB step, so presets change atomically.
pub fn pack(gains: [f32; 10]) -> u64 {
    normalize(gains).iter().rev().fold(0, |packed, db| {
        (packed << 6) | (db * 2.0 + FLAT as f32) as u64
    })
}

#[derive(Clone, Copy)]
struct Filter {
    b0: f64,
    b1: f64,
    b2: f64,
    a1: f64,
    a2: f64,
}

impl Filter {
    const BYPASS: Self = Self {
        b0: 1.0,
        b1: 0.0,
        b2: 0.0,
        a1: 0.0,
        a2: 0.0,
    };

    // Audio EQ Cookbook biquads, normalized by a0. The first and last
    // bands are shelves with slope 1, all others are peaking filters.
    fn new(rate: u32, hz: u32, db: f64) -> Self {
        if db == 0.0 || hz * 2 >= rate {
            return Self::BYPASS;
        }
        let (sin, cos) = (TAU * hz as f64 / rate as f64).sin_cos();
        let a = 10.0_f64.powf(db / 40.0);
        let plus = a + 1.0;
        let minus = a - 1.0;
        let beta = SQRT_2 * a.sqrt() * sin;
        let (b0, b1, b2, a0, a1, a2) = match hz {
            32 => (
                a * (plus - minus * cos + beta),
                2.0 * a * (minus - plus * cos),
                a * (plus - minus * cos - beta),
                plus + minus * cos + beta,
                -2.0 * (minus + plus * cos),
                plus + minus * cos - beta,
            ),
            16000 => (
                a * (plus + minus * cos + beta),
                -2.0 * a * (minus + plus * cos),
                a * (plus + minus * cos - beta),
                plus - minus * cos + beta,
                2.0 * (minus - plus * cos),
                plus - minus * cos - beta,
            ),
            _ => {
                let alpha = sin / (2.0 * Q);
                (
                    1.0 + alpha * a,
                    -2.0 * cos,
                    1.0 - alpha * a,
                    1.0 + alpha / a,
                    -2.0 * cos,
                    1.0 - alpha / a,
                )
            }
        };
        Self {
            b0: b0 / a0,
            b1: b1 / a0,
            b2: b2 / a0,
            a1: a1 / a0,
            a2: a2 / a0,
        }
    }

    fn process(&self, x: f64, delay: &mut [f64; 2]) -> f64 {
        let y = self.b0 * x + delay[0];
        delay[0] = self.b1 * x - self.a1 * y + delay[1];
        delay[1] = self.b2 * x - self.a2 * y;
        y
    }
}

struct Chain {
    filters: [Filter; 10],
    delays: Vec<[[f64; 2]; 10]>,
    preamp: f64,
    preset: u64,
}

impl Chain {
    fn new(channels: usize) -> Self {
        Self {
            filters: [Filter::BYPASS; 10],
            delays: vec![[[0.0; 2]; 10]; channels],
            preamp: 1.0,
            preset: pack([0.0; 10]),
        }
    }

    fn set(&mut self, preset: u64, table: &[[Filter; STEPS]]) {
        self.preset = preset;
        self.delays.fill([[0.0; 2]; 10]);
        let mut peak = FLAT;
        for (i, filter) in self.filters.iter_mut().enumerate() {
            let step = ((preset >> (i * 6)) & 63) as usize;
            *filter = table[i][step];
            peak = peak.max(step);
        }
        self.preamp = 10.0_f64.powf(-((peak - FLAT) as f64) / 40.0);
    }

    fn sample(&mut self, channel: usize, input: f32) -> f64 {
        let mut value = self.preamp * f64::from(input);
        for (filter, delay) in self.filters.iter().zip(&mut self.delays[channel]) {
            value = filter.process(value, delay);
        }
        value
    }
}

pub struct Equalizer {
    table: Vec<[Filter; STEPS]>,
    current: Chain,
    next: Chain,
    fade_frames: usize,
    channels: usize,
    remaining: usize,
    flat: u64,
}

impl Equalizer {
    pub fn new(rate: u32, channels: usize, preset: u64) -> Self {
        let table = BANDS
            .iter()
            .map(|&hz| {
                std::array::from_fn(|i| Filter::new(rate, hz, (i as f64 - FLAT as f64) / 2.0))
            })
            .collect();
        let mut eq = Self {
            table,
            current: Chain::new(channels),
            next: Chain::new(channels),
            fade_frames: (rate as usize / 50).max(1),
            channels,
            remaining: 0,
            flat: pack([0.0; 10]),
        };
        eq.reset(preset);
        eq
    }

    pub fn reset(&mut self, preset: u64) {
        self.current.set(preset, &self.table);
        self.remaining = 0;
    }

    /// Crossfade independent filter histories over 20 ms. Coalesce slider
    /// updates while a transition is already in progress.
    pub fn update(&mut self, preset: u64) {
        if self.remaining == 0 && self.current.preset != preset {
            self.next.set(preset, &self.table);
            self.remaining = self.fade_frames;
        }
    }

    pub fn sample(&mut self, channel: usize, input: f32) -> f32 {
        if self.remaining == 0 && self.current.preset == self.flat {
            return input;
        }
        let mut output = self.current.sample(channel, input);
        if self.remaining != 0 {
            let mix = 1.0 - self.remaining as f64 / self.fade_frames as f64;
            output += (self.next.sample(channel, input) - output) * mix;
            if channel + 1 == self.channels {
                self.remaining -= 1;
                if self.remaining == 0 {
                    std::mem::swap(&mut self.current, &mut self.next);
                }
            }
        }
        output as f32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ROCK: [f32; 10] = [3.0, 2.5, 1.0, -0.5, -1.0, -0.5, 1.0, 2.0, 2.5, 2.5];

    #[test]
    fn matches_the_web_audio_rock_preset() {
        // Unit impulse through the picker's 48 kHz OfflineAudioContext graph,
        // sampled across the attack and the low shelf's tail. Allow less
        // than half of one 16-bit PCM step for differences in rounding.
        let reference = [
            (0, 0.8718589),
            (1, -0.032737136),
            (2, 0.015967475),
            (8, -0.017692653),
            (32, 0.0028148387),
            (128, 0.0009119094),
            (512, 0.00006441541),
            (1024, -0.000072794566),
            (2048, -0.0000038563076),
        ];
        let mut eq = Equalizer::new(48000, 2, pack(ROCK));
        for i in 0..=2048 {
            let left = eq.sample(0, if i == 0 { 1.0 } else { 0.0 });
            assert_eq!(eq.sample(1, 0.0), 0.0);
            if let Some((_, expected)) = reference.iter().find(|(index, _)| *index == i) {
                assert!(
                    (left - expected).abs() < 1.0 / 65536.0,
                    "sample {i} was {left}"
                );
            }
        }
        eq.reset(pack(ROCK));
        assert_eq!(eq.sample(0, 0.0), 0.0);
    }

    #[test]
    fn both_channels_fade_together_and_flat_is_an_exact_bypass() {
        let flat = pack([0.0; 10]);
        for rate in [8000, 44100, 48000, 96000] {
            let mut eq = Equalizer::new(rate, 2, flat);
            for preset in [pack(ROCK), pack([-12.0; 10]), pack([12.0; 10]), flat] {
                eq.update(preset);
                for i in 0..rate / 40 {
                    let sample = if i % 2 == 0 { 0.25 } else { -0.1 };
                    let left = eq.sample(0, sample);
                    assert!(left.is_finite());
                    assert_eq!(eq.sample(1, sample), left);
                }
                assert_eq!(eq.current.preset, preset);
            }
            assert_eq!(eq.sample(0, 0.1234), 0.1234);
        }
    }
}
