use std::time::Duration;

use symphonia::core::codecs::audio::{AudioDecoder, AudioDecoderOptions};
use symphonia::core::codecs::registry::CodecRegistry;
use symphonia::core::errors::Error;
use symphonia::core::formats::probe::Hint;
use symphonia::core::formats::{FormatOptions, FormatReader, SeekMode, SeekTo, TrackType};
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::units::{Time, TimeBase, Timestamp};
use symphonia_adapter_libopus::OpusDecoder;

use crate::source::Input;

#[derive(Clone, Copy)]
pub struct Spec {
    pub rate: u32,
    pub channels: usize,
}

pub struct Decoder {
    format: Box<dyn FormatReader>,
    codec: Box<dyn AudioDecoder>,
    track_id: u32,
    pub duration: Option<Duration>,
    /// Time still to throw away after a seek.
    skip: Duration,
}

fn to_duration(base: TimeBase, ticks: i64) -> Option<Duration> {
    let time = base.calc_time(Timestamp::new(ticks))?;
    Duration::try_from_secs_f64(time.as_secs_f64()).ok()
}

impl Decoder {
    pub fn open(input: Input, from: Duration) -> Result<Self, Error> {
        let mut hint = Hint::new();
        if let Some(extension) = &input.extension {
            hint.with_extension(extension);
        }
        let stream = MediaSourceStream::new(input.media, Default::default());
        let mut format = symphonia::default::get_probe().probe(
            &hint,
            stream,
            FormatOptions::default(),
            MetadataOptions::default(),
        )?;

        let track = format
            .default_track(TrackType::Audio)
            .ok_or(Error::Unsupported("no audio track"))?;
        let params = track
            .codec_params
            .as_ref()
            .and_then(|params| params.audio())
            .ok_or(Error::Unsupported("no codec parameters"))?;

        // symphonia has no opus decoder of its own yet
        let mut codecs = CodecRegistry::new();
        symphonia::default::register_enabled_codecs(&mut codecs);
        codecs.register_audio_decoder::<OpusDecoder>();
        let codec = codecs.make_audio_decoder(params, &AudioDecoderOptions::default())?;

        let track_id = track.id;
        let time_base = track.time_base;
        let ticks = track.duration.map(|d| d.get()).or(track.num_frames);
        let own = time_base.zip(ticks);
        // webm only knows the length of the file as a whole
        let media = format.media_info();
        let whole = media.time_base.zip(media.duration.map(|d| d.get()));
        let duration = own
            .or(whole)
            .and_then(|(base, ticks)| to_duration(base, ticks as i64));

        let mut skip = Duration::ZERO;
        if !from.is_zero() {
            let time = Time::try_from_secs_f64(from.as_secs_f64())
                .ok_or(Error::Unsupported("seek position out of range"))?;
            let seeked = format.seek(
                SeekMode::Accurate,
                SeekTo::Time {
                    time,
                    track_id: Some(track_id),
                },
            )?;
            // the demuxer lands on a packet boundary before the target
            let early = seeked.required_ts.get() - seeked.actual_ts.get();
            skip = time_base
                .and_then(|base| to_duration(base, early))
                .unwrap_or_default();
        }

        Ok(Self {
            format,
            codec,
            track_id,
            duration,
            skip,
        })
    }

    /// Fills `out` with the next interleaved samples, `None` at the end.
    pub fn read(&mut self, out: &mut Vec<f32>) -> Result<Option<Spec>, Error> {
        loop {
            let Some(packet) = self.format.next_packet()? else {
                return Ok(None);
            };
            if packet.track_id != self.track_id {
                continue;
            }
            let audio = match self.codec.decode(&packet) {
                Ok(audio) => audio,
                // one broken packet is not worth stopping the song
                Err(Error::DecodeError(_)) => continue,
                Err(error) => return Err(error),
            };
            let spec = Spec {
                rate: audio.spec().rate(),
                channels: audio.spec().channels().count(),
            };
            audio.copy_to_vec_interleaved(out);

            if !self.skip.is_zero() {
                let frames = out.len() / spec.channels;
                // Symphonia truncates the packet offset to nanoseconds. A
                // second truncation here would replay one frame at 44.1 kHz.
                let remaining = (self.skip.as_secs_f64() * f64::from(spec.rate)).round() as usize;
                let drop = remaining.min(frames);
                out.drain(..drop * spec.channels);
                self.skip =
                    Duration::from_secs_f64((remaining - drop) as f64 / f64::from(spec.rate));
            }
            if !out.is_empty() {
                return Ok(Some(spec));
            }
        }
    }
}
