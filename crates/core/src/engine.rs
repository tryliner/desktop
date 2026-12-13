use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::thread;
use std::time::{Duration, Instant};

use crate::Track;
use crate::decode::Decoder;
use crate::output::Output;
use crate::resample::Converter;
use crate::source::Source;

/// What the player can change while a session is running. Atomics, because the
/// audio callback reads them.
pub struct Controls {
    paused: AtomicBool,
    stopped: AtomicBool,
    volume: AtomicU32,
}

impl Controls {
    pub fn new(paused: bool, volume: f32) -> Self {
        Self {
            paused: AtomicBool::new(paused),
            stopped: AtomicBool::new(false),
            volume: AtomicU32::new(volume.to_bits()),
        }
    }

    pub fn set_paused(&self, paused: bool) {
        self.paused.store(paused, Ordering::Relaxed);
    }

    pub fn is_paused(&self) -> bool {
        self.paused.load(Ordering::Relaxed)
    }

    pub fn stop(&self) {
        self.stopped.store(true, Ordering::Relaxed);
    }

    pub fn is_stopped(&self) -> bool {
        self.stopped.load(Ordering::Relaxed)
    }

    pub fn set_volume(&self, volume: f32) {
        self.volume.store(volume.to_bits(), Ordering::Relaxed);
    }

    pub fn volume(&self) -> f32 {
        f32::from_bits(self.volume.load(Ordering::Relaxed))
    }
}

#[derive(Debug)]
pub enum Report {
    Ready { duration: Option<Duration> },
    Progress { position: Duration, stalled: bool },
    Ended,
    Failed(String),
}

pub type Reporter = Box<dyn Fn(Report) + Send>;

/// Plays one track from one position. A seek or a track change is a new session,
/// the old one gets stopped. Tests swap this out for a fake.
pub trait Engine: Send + 'static {
    fn start(&mut self, track: &Track, from: Duration, controls: Arc<Controls>, report: Reporter);
}

pub struct AudioEngine {
    source: Arc<dyn Source>,
}

impl AudioEngine {
    pub fn new(source: impl Source) -> Self {
        Self {
            source: Arc::new(source),
        }
    }
}

impl Engine for AudioEngine {
    fn start(&mut self, track: &Track, from: Duration, controls: Arc<Controls>, report: Reporter) {
        let source = self.source.clone();
        let track = track.clone();
        thread::spawn(
            move || match play(&*source, &track, from, controls, &report) {
                Ok(true) => report(Report::Ended),
                Ok(false) => {}
                Err(error) => report(Report::Failed(error)),
            },
        );
    }
}

const TICK: Duration = Duration::from_millis(250);
const IDLE: Duration = Duration::from_millis(10);

/// `Ok(true)` when the track played to its end, `Ok(false)` when it was stopped.
fn play(
    source: &dyn Source,
    track: &Track,
    from: Duration,
    controls: Arc<Controls>,
    report: &Reporter,
) -> Result<bool, String> {
    let input = source.open(track).map_err(|error| error.to_string())?;
    let mut decoder = Decoder::open(input, from).map_err(|error| error.to_string())?;

    let mut decoded = Vec::new();
    let Some(spec) = decoder
        .read(&mut decoded)
        .map_err(|error| error.to_string())?
    else {
        return Ok(true);
    };
    let mut output = Output::open(spec.rate, controls.clone())?;
    let mut converter = Converter::new(spec, output.spec)?;

    let mut ready = Vec::new();
    converter.push(&decoded, &mut ready)?;
    report(Report::Ready {
        duration: decoder.duration,
    });

    let mut sent = 0;
    let mut finished = false;
    let mut last_tick = Instant::now();

    while !controls.is_stopped() {
        if let Some(error) = output.error() {
            return Err(error);
        }

        sent += output.push(&ready[sent..]);
        if sent == ready.len() && !finished {
            ready.clear();
            sent = 0;
            match decoder
                .read(&mut decoded)
                .map_err(|error| error.to_string())?
            {
                Some(_) => converter.push(&decoded, &mut ready)?,
                None => {
                    converter.finish(&mut ready)?;
                    finished = true;
                }
            }
        } else {
            thread::sleep(IDLE);
        }

        if finished && sent == ready.len() && output.is_drained() {
            // the last samples are still on their way to the speakers
            thread::sleep(output.latency());
            return Ok(!controls.is_stopped());
        }

        if last_tick.elapsed() >= TICK {
            report(Report::Progress {
                position: from + output.played(),
                // the callback ran out of audio and the decoder has not caught up
                stalled: !controls.is_paused() && !finished && output.is_drained(),
            });
            last_tick = Instant::now();
        }
    }
    Ok(false)
}
