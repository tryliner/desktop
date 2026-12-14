//! Buffered processing belongs on the decoder thread. Only volume and the
//! equalizer run in the output callback.
mod reverb;
mod stretch;

use crate::decode::Spec;
use crate::resample::Converter;
use reverb::Reverb;
use stretch::PitchShift;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Effects {
    pub speed: f64,
    /// None links pitch to speed. Some(0) preserves the original pitch.
    pub pitch: Option<f32>,
    /// Wet gain. The dry path always stays at unity.
    pub reverb: f32,
}

impl Effects {
    pub const MIN_SPEED: f64 = 0.5;
    pub const MAX_SPEED: f64 = 2.0;
}

impl Default for Effects {
    fn default() -> Self {
        Self {
            speed: 1.0,
            pitch: None,
            reverb: 0.0,
        }
    }
}

enum Tempo {
    Bypass,
    Linked(Box<Converter>),
    Independent(PitchShift),
}

impl Tempo {
    fn new(output: Spec, effects: Effects) -> Result<Self, String> {
        let pitch = effects
            .pitch
            .filter(|p| p.abs() >= 0.05)
            .unwrap_or_default();
        if effects.speed == 1.0 && pitch == 0.0 {
            Ok(Self::Bypass)
        } else if effects.pitch.is_some() {
            Ok(Self::Independent(PitchShift::new(
                output,
                effects.speed,
                pitch,
            )))
        } else {
            // Use the exact slider ratio. Rounding a device rate multiplied
            // by the speed can make the synchronous FFT impractically large.
            let input = Spec {
                rate: (effects.speed * 100.0).round() as u32,
                ..output
            };
            let target = Spec {
                rate: 100,
                ..output
            };
            Ok(Self::Linked(Box::new(Converter::new(input, target)?)))
        }
    }
}

pub(super) struct Pipeline {
    converter: Converter,
    tempo: Tempo,
    converted: Vec<f32>,
    room: Option<Reverb>,
}

impl Pipeline {
    pub fn new(input: Spec, output: Spec, effects: Effects) -> Result<Self, String> {
        Ok(Self {
            converter: Converter::new(input, output)?,
            tempo: Tempo::new(output, effects)?,
            converted: Vec::new(),
            room: (effects.reverb > 0.01).then(|| Reverb::new(output, effects.reverb)),
        })
    }

    /// Keep the room ringing across gapless transitions. Resampling and
    /// stretching have already emitted exactly this track's frame count.
    pub fn next_track(
        &mut self,
        input: Spec,
        output: Spec,
        effects: Effects,
    ) -> Result<(), String> {
        self.converter = Converter::new(input, output)?;
        self.tempo = Tempo::new(output, effects)?;
        Ok(())
    }

    pub fn pending_frames(&self) -> usize {
        self.room.as_ref().map_or(0, Reverb::pending_frames)
    }

    /// A missing packet drains the track filters before the next track.
    pub fn process(&mut self, packet: Option<&[f32]>, out: &mut Vec<f32>) -> Result<(), String> {
        debug_assert!(out.is_empty());
        self.converted.clear();
        match packet {
            Some(data) => self.converter.push(data, &mut self.converted)?,
            None => self.converter.finish(&mut self.converted)?,
        }
        match &mut self.tempo {
            Tempo::Bypass => std::mem::swap(out, &mut self.converted),
            Tempo::Linked(speed) => {
                speed.push(&self.converted, out)?;
                if packet.is_none() {
                    speed.finish(out)?;
                }
            }
            Tempo::Independent(stretch) => stretch.process(&self.converted, packet.is_none(), out),
        }
        if let Some(room) = &mut self.room {
            room.process(out);
        }
        Ok(())
    }

    pub fn finish(&mut self, out: &mut Vec<f32>) {
        if let Some(room) = self.room.take() {
            room.finish(out);
        }
    }
}

#[cfg(test)]
mod tests;
