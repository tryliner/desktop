use crate::decode::Spec;
use ssstretch::Stretch;

const BLOCK: usize = 1024;

/// Signalsmith works on planar buffers and defines its delay in two clock
/// domains. Strip the input lookahead at the requested speed, plus the fixed
/// output latency. Feed silence at EOF to recover the delayed last samples.
pub(super) struct PitchShift {
    stretch: Stretch,
    speed: f64,
    input: Vec<Vec<f32>>,
    output: Vec<Vec<f32>>,
    frames: u64,
    generated: u64,
    delay: u64,
}

impl PitchShift {
    pub fn new(spec: Spec, speed: f64, pitch: f32) -> Self {
        let mut stretch = Stretch::with_seed(42);
        stretch.preset_default(spec.channels as i32, spec.rate as f32);
        stretch.set_transpose_semitones(pitch, None);
        let delay = (f64::from(stretch.input_latency()) / speed).round() as u64
            + stretch.output_latency() as u64;
        Self {
            stretch,
            speed,
            delay,
            input: vec![Vec::new(); spec.channels],
            output: vec![Vec::new(); spec.channels],
            frames: 0,
            generated: 0,
        }
    }

    pub fn process(&mut self, samples: &[f32], finish: bool, out: &mut Vec<f32>) {
        let channels = self.input.len();
        for frame in samples.chunks_exact(channels) {
            for (channel, sample) in self.input.iter_mut().zip(frame) {
                channel.push(*sample);
            }
            self.frames += 1;
            if self.input[0].len() == BLOCK {
                self.block(self.target(), out);
            }
        }
        if finish {
            let end = self.delay + self.target();
            while self.generated < end {
                for channel in &mut self.input {
                    channel.resize(BLOCK, 0.0);
                }
                self.frames += BLOCK as u64 - self.frames % BLOCK as u64;
                self.block(self.target(), out);
            }
            out.truncate(out.len() - (self.generated - end) as usize * channels);
        }
    }

    fn target(&self) -> u64 {
        // Round the absolute count once, never each packet independently.
        (self.frames as f64 / self.speed).round() as u64
    }

    fn block(&mut self, end: u64, out: &mut Vec<f32>) {
        let count = (end - self.generated) as usize;
        self.stretch
            .process_vec(&self.input, BLOCK as i32, &mut self.output, count as i32);
        for i in self.delay.saturating_sub(self.generated) as usize..count {
            out.extend(self.output.iter().map(|channel| channel[i]));
        }
        for channel in &mut self.input {
            channel.clear();
        }
        self.generated = end;
    }
}
