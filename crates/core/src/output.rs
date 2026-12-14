use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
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
    flush: AtomicBool,
    frames: AtomicU64,
    latency_nanos: AtomicU64,
    error: Mutex<Option<cpal::Error>>,
}

impl Shared {
    fn record(&self, error: cpal::Error) {
        match error.kind() {
            // DeviceChanged means CPAL already rerouted the live stream.
            cpal::ErrorKind::Xrun
            | cpal::ErrorKind::RealtimeDenied
            | cpal::ErrorKind::DeviceChanged => {}
            _ => {
                if let Ok(mut slot) = self.error.lock() {
                    slot.get_or_insert(error);
                }
            }
        }
    }
}

/// Stable backend id and display name. None of the device handles cross
/// the thread boundary.
pub fn output_devices() -> Result<Vec<(String, String)>, String> {
    let devices = cpal::default_host()
        .output_devices()
        .map_err(|e| e.to_string())?;
    Ok(devices
        .filter_map(|device| {
            let id = device.id().ok()?.to_string();
            let name = device
                .description()
                .map(|d| d.to_string())
                .unwrap_or_else(|_| id.clone());
            Some((id, name))
        })
        .collect())
}

pub struct Output {
    producer: HeapProd<f32>,
    shared: Arc<Shared>,
    pub spec: Spec,
}

impl Output {
    /// Only follow the default when no specific output was requested.
    pub fn open(
        rate: u32,
        controls: Arc<Controls>,
        id: Option<&str>,
    ) -> Result<(Self, cpal::Stream), String> {
        let host = cpal::default_host();
        let device = match id {
            Some(id) => {
                let key = id.parse::<cpal::DeviceId>().map_err(|e| e.to_string())?;
                host.device_by_id(&key)
                    .filter(DeviceTrait::supports_output)
                    .ok_or_else(|| format!("audio output unavailable: {id}"))?
            }
            None => host
                .default_output_device()
                .ok_or("no audio output device")?,
        };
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
        let (output, renderer) = Self::buffer(spec, controls);
        let build = match default.sample_format() {
            SampleFormat::F32 => build::<f32>,
            SampleFormat::I16 => build::<i16>,
            SampleFormat::I32 => build::<i32>,
            SampleFormat::U16 => build::<u16>,
            other => return Err(format!("unsupported sample format {other}")),
        };
        let stream = build(&device, config, renderer).map_err(|error| error.to_string())?;
        stream.play().map_err(|error| error.to_string())?;

        Ok((output, stream))
    }

    pub(crate) fn buffer(spec: Spec, controls: Arc<Controls>) -> (Self, Renderer) {
        let buffer = HeapRb::new(spec.rate as usize * spec.channels * BUFFER_SECONDS);
        let (producer, consumer) = buffer.split();
        let shared = Arc::new(Shared::default());
        let renderer = Renderer {
            consumer,
            controls,
            shared: shared.clone(),
            channels: spec.channels,
        };
        (
            Self {
                producer,
                shared,
                spec,
            },
            renderer,
        )
    }

    /// The consumer owns the read cursor. Don't write the new position until
    /// the callback has discarded the old samples and reset its clock.
    pub fn flush(&self) {
        self.shared.flush.store(true, Ordering::Release);
    }

    pub fn flushing(&self) -> bool {
        self.shared.flush.load(Ordering::Acquire)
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

    pub fn error(&self) -> Option<cpal::Error> {
        self.shared.error.lock().ok()?.take()
    }
}

pub(crate) struct Renderer {
    consumer: HeapCons<f32>,
    controls: Arc<Controls>,
    shared: Arc<Shared>,
    channels: usize,
}

impl Renderer {
    #[cfg(test)]
    pub fn signal(&self, kind: cpal::ErrorKind) {
        self.shared.record(cpal::Error::new(kind));
    }

    #[cfg(test)]
    pub fn buffered(&self) -> usize {
        self.consumer.occupied_len()
    }

    // Real-time thread: no locks, no allocations, no syscalls.
    pub fn render<T: SizedSample + FromSample<f32>>(&mut self, data: &mut [T], latency: Duration) {
        self.shared
            .latency_nanos
            .store(latency.as_nanos() as u64, Ordering::Relaxed);
        if self.shared.flush.load(Ordering::Acquire) {
            self.consumer.clear();
            self.shared.frames.store(0, Ordering::Relaxed);
            self.shared.flush.store(false, Ordering::Release);
        }
        if self.controls.is_paused() || self.controls.is_stopped() {
            data.fill(T::EQUILIBRIUM);
            return;
        }
        let volume = self.controls.volume();
        let mut taken = 0;
        for (slot, sample) in data.iter_mut().zip(self.consumer.pop_iter()) {
            *slot = T::from_sample(sample * volume);
            taken += 1;
        }
        data[taken..].fill(T::EQUILIBRIUM);
        self.shared
            .frames
            .fetch_add((taken / self.channels) as u64, Ordering::Relaxed);
    }
}

fn build<T>(
    device: &cpal::Device,
    config: StreamConfig,
    mut renderer: Renderer,
) -> Result<cpal::Stream, cpal::Error>
where
    T: SizedSample + FromSample<f32>,
{
    let errors = renderer.shared.clone();
    device.build_output_stream(
        config,
        move |data: &mut [T], info: &cpal::OutputCallbackInfo| {
            let time = info.timestamp();
            renderer.render(data, time.playback.duration_since(time.callback));
        },
        move |error| errors.record(error),
        None,
    )
}
