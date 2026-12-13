use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{FromSample, SampleFormat, SizedSample, StreamConfig};
use ringbuf::traits::{Consumer, Observer, Producer, Split};
use ringbuf::{HeapCons, HeapProd, HeapRb};

use crate::decode::Spec;
use crate::engine::Controls;

/// How much decoded audio sits between the decoder and the sound card.
const BUFFER_SECONDS: usize = 2;

#[derive(Default)]
struct Shared {
    frames: AtomicU64,
    latency_nanos: AtomicU64,
    error: Mutex<Option<String>>,
}

pub struct Output {
    _stream: cpal::Stream,
    producer: HeapProd<f32>,
    shared: Arc<Shared>,
    pub spec: Spec,
}

impl Output {
    /// Opens the default device, at the track's own rate when it can do that.
    pub fn open(rate: u32, controls: Arc<Controls>) -> Result<Self, String> {
        let device = cpal::default_host()
            .default_output_device()
            .ok_or("no audio output device")?;
        let default = device
            .default_output_config()
            .map_err(|error| error.to_string())?;

        let native = device.supported_output_configs().is_ok_and(|mut configs| {
            configs.any(|config| {
                config.channels() == default.channels()
                    && config.sample_format() == default.sample_format()
                    && config.min_sample_rate() <= rate
                    && config.max_sample_rate() >= rate
            })
        });
        let mut config: StreamConfig = default.config();
        if native {
            config.sample_rate = rate;
        }

        let spec = Spec {
            rate: config.sample_rate,
            channels: usize::from(config.channels),
        };
        let buffer = HeapRb::new(spec.rate as usize * spec.channels * BUFFER_SECONDS);
        let (producer, consumer) = buffer.split();
        let shared = Arc::new(Shared::default());

        let build = match default.sample_format() {
            SampleFormat::F32 => build::<f32>,
            SampleFormat::I16 => build::<i16>,
            SampleFormat::I32 => build::<i32>,
            SampleFormat::U16 => build::<u16>,
            other => return Err(format!("unsupported sample format {other}")),
        };
        let stream = build(&device, config, consumer, controls, shared.clone())
            .map_err(|error| error.to_string())?;
        stream.play().map_err(|error| error.to_string())?;

        Ok(Self {
            _stream: stream,
            producer,
            shared,
            spec,
        })
    }

    /// Takes as many whole frames as fit and says how many samples that was.
    pub fn push(&mut self, samples: &[f32]) -> usize {
        let fits = self.producer.vacant_len().min(samples.len());
        let whole = fits - fits % self.spec.channels;
        self.producer.push_slice(&samples[..whole])
    }

    pub fn is_drained(&self) -> bool {
        self.producer.is_empty()
    }

    pub fn latency(&self) -> Duration {
        Duration::from_nanos(self.shared.latency_nanos.load(Ordering::Relaxed))
    }

    /// How much has actually been heard, not merely decoded.
    pub fn played(&self) -> Duration {
        let frames = self.shared.frames.load(Ordering::Relaxed);
        Duration::from_secs_f64(frames as f64 / f64::from(self.spec.rate))
            .saturating_sub(self.latency())
    }

    pub fn error(&self) -> Option<String> {
        self.shared.error.lock().ok()?.take()
    }
}

fn build<T>(
    device: &cpal::Device,
    config: StreamConfig,
    mut consumer: HeapCons<f32>,
    controls: Arc<Controls>,
    shared: Arc<Shared>,
) -> Result<cpal::Stream, cpal::Error>
where
    T: SizedSample + FromSample<f32>,
{
    let channels = u64::from(config.channels);
    let errors = shared.clone();
    device.build_output_stream(
        config,
        // real-time thread: no locks, no allocations, no syscalls
        move |data: &mut [T], info: &cpal::OutputCallbackInfo| {
            let time = info.timestamp();
            let latency = time.playback.duration_since(time.callback);
            shared
                .latency_nanos
                .store(latency.as_nanos() as u64, Ordering::Relaxed);

            let silent = controls.is_paused() || controls.is_stopped();
            let volume = controls.volume();
            let mut taken = 0;
            for slot in data.iter_mut() {
                let sample = if silent { None } else { consumer.try_pop() };
                *slot = match sample {
                    Some(sample) => {
                        taken += 1;
                        T::from_sample(sample * volume)
                    }
                    None => T::EQUILIBRIUM,
                };
            }
            shared.frames.fetch_add(taken / channels, Ordering::Relaxed);
        },
        move |error| match error.kind() {
            // the stream survives these
            cpal::ErrorKind::Xrun
            | cpal::ErrorKind::RealtimeDenied
            | cpal::ErrorKind::DeviceChanged => {}
            _ => {
                if let Ok(mut slot) = errors.error.lock() {
                    *slot = Some(error.to_string());
                }
            }
        },
        None,
    )
}
