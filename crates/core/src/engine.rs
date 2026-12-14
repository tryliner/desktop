use std::collections::VecDeque;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread;
use std::time::{Duration, Instant};

use crate::Track;
use crate::decode::{Decoder, Spec};
use crate::effects::{Effects, Pipeline};
use crate::output::Output;
use crate::source::Source;

/// What the player can change while a session is running. Atomics, because the
/// audio callback reads them.
pub struct Controls {
    paused: AtomicBool,
    stopped: AtomicBool,
    volume: AtomicU32,
    eq: AtomicU64,
}

impl Controls {
    pub fn new(paused: bool, volume: f32) -> Self {
        Self {
            paused: AtomicBool::new(paused),
            stopped: AtomicBool::new(false),
            volume: AtomicU32::new(volume.to_bits()),
            eq: AtomicU64::new(crate::equalizer::pack([0.0; 10])),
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

    pub fn eq(&self) -> u64 {
        self.eq.load(Ordering::Relaxed)
    }

    pub fn set_eq(&self, gains: [f32; 10]) {
        self.eq
            .store(crate::equalizer::pack(gains), Ordering::Relaxed);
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
    Ready {
        duration: Option<Duration>,
    },
    Progress {
        position: Duration,
        stalled: bool,
    },
    Advanced {
        duration: Option<Duration>,
        position: Duration,
    },
    DeviceLost {
        position: Duration,
        error: String,
    },
    Ended,
    Failed(String),
}

pub type Reporter = Box<dyn Fn(Report) + Send>;

/// An immutable queue snapshot. The actor can replace it by stopping the
/// worker. Each seek supplies a new starting point and reporter.
pub struct Playback {
    pub queue: Arc<[Track]>,
    pub output_id: Option<String>,
    pub index: usize,
    pub effects: Effects,
    pub from: Duration,
    pub report: Reporter,
}

pub trait Engine: Send + 'static {
    fn start(&mut self, playback: Playback, controls: Arc<Controls>) -> Sender<Playback>;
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
    fn start(&mut self, playback: Playback, controls: Arc<Controls>) -> Sender<Playback> {
        let source = self.source.clone();
        let (sender, seeks) = mpsc::channel();
        thread::spawn(move || run(source, playback, controls, seeks, Output::open));
        sender
    }
}

const TICK: Duration = Duration::from_millis(250);
const IDLE: Duration = Duration::from_millis(10);

struct Prepared {
    decoder: Decoder,
    spec: Spec,
    decoded: Vec<f32>,
}

impl Prepared {
    /// Probe and decode the first packet without blocking the current track.
    /// On failure the channel closes and the actor loads that track normally
    /// after the buffered audio has played.
    fn ahead(source: &Arc<dyn Source>, track: &Track) -> Receiver<Self> {
        let source = source.clone();
        let track = track.clone();
        let (tx, rx) = mpsc::channel();
        thread::spawn(move || {
            if let Ok(Some(prepared)) = Self::open(&*source, &track, Duration::ZERO) {
                let _ = tx.send(prepared);
            }
        });
        rx
    }

    fn open(source: &dyn Source, track: &Track, from: Duration) -> Result<Option<Self>, String> {
        let input = source.open(track).map_err(|error| error.to_string())?;
        let mut decoder = Decoder::open(input, from).map_err(|error| error.to_string())?;
        let mut decoded = Vec::new();
        let spec = decoder
            .read(&mut decoded)
            .map_err(|error| error.to_string())?;
        Ok(spec.map(|spec| Self {
            decoder,
            spec,
            decoded,
        }))
    }
}

enum Outcome {
    Seek(Playback),
    Ended,
    DeviceLost { position: Duration, error: String },
}

fn output_failure(error: cpal::Error, position: Duration) -> Result<Outcome, String> {
    match error.kind() {
        cpal::ErrorKind::DeviceNotAvailable | cpal::ErrorKind::StreamInvalidated => {
            Ok(Outcome::DeviceLost {
                position,
                error: error.to_string(),
            })
        }
        _ => Err(error.to_string()),
    }
}

fn run<S>(
    source: Arc<dyn Source>,
    mut playback: Playback,
    controls: Arc<Controls>,
    seeks: Receiver<Playback>,
    open: impl Fn(u32, Arc<Controls>, Option<&str>) -> Result<(Output, S), String>,
) {
    let mut device: Option<(Output, S)> = None;
    while !controls.is_stopped() {
        // Coalesce scrubbing and discard all samples from the previous position,
        // even while paused. The stream lives across decoder replacements.
        if let Some(latest) = seeks.try_iter().last() {
            playback = latest;
        }
        if let Some((output, _)) = &device {
            output.flush();
        }
        let result = (|| {
            let Some(first) =
                Prepared::open(&*source, &playback.queue[playback.index], playback.from)?
            else {
                return Ok(Outcome::Ended);
            };
            if controls.is_stopped() {
                return Ok(Outcome::Ended);
            }
            if device.is_none() {
                device = Some(open(
                    first.spec.rate,
                    controls.clone(),
                    playback.output_id.as_deref(),
                )?);
            }
            let (output, _) = device.as_mut().unwrap();
            play(&source, &playback, first, output, &controls, &seeks)
        })();
        match result {
            Ok(Outcome::Seek(seek)) => {
                playback = seek;
                continue;
            }
            Ok(Outcome::DeviceLost { position, error }) => {
                device = None;
                (playback.report)(Report::DeviceLost { position, error });
            }
            Ok(Outcome::Ended) => (playback.report)(Report::Ended),
            Err(error) => {
                device = None;
                (playback.report)(Report::Failed(error));
            }
        }
        // A seek can race the last report. The actor either sends it here or
        // accepts the report and drops the sender.
        let Ok(seek) = seeks.recv() else { break };
        playback = seek;
    }
}

struct Boundary {
    at: Duration,
    duration: Option<Duration>,
}

/// Decode can be several short tracks ahead. Report a track change only when
/// the first frame of the new track reaches the listener.
#[derive(Default)]
struct Timeline {
    speed: f64,
    written: u64,
    boundaries: VecDeque<Boundary>,
    start: Duration,
    from: Duration,
}

impl Timeline {
    fn elapsed(&self, rate: u32, pending: usize) -> Duration {
        Duration::from_secs_f64((self.written + pending as u64) as f64 / f64::from(rate))
    }

    fn update(&mut self, heard: Duration, report: &Reporter) -> Duration {
        while self.boundaries.front().is_some_and(|b| b.at <= heard) {
            let boundary = self.boundaries.pop_front().unwrap();
            self.start = boundary.at;
            self.from = Duration::ZERO;
            report(Report::Advanced {
                duration: boundary.duration,
                position: (heard - self.start).mul_f64(self.speed),
            });
        }
        self.from + heard.saturating_sub(self.start).mul_f64(self.speed)
    }
}

fn play(
    source: &Arc<dyn Source>,
    playback: &Playback,
    mut current: Prepared,
    output: &mut Output,
    controls: &Controls,
    seeks: &Receiver<Playback>,
) -> Result<Outcome, String> {
    let report = &playback.report;
    let mut timeline = Timeline {
        from: playback.from,
        speed: playback.effects.speed,
        ..Timeline::default()
    };
    let mut last_tick = Instant::now();
    let mut ready = Vec::new();
    let mut following = playback.queue[playback.index + 1..].iter();
    let mut next = following.next().map(|track| Prepared::ahead(source, track));
    let mut sent = 0;
    let mut finished = false;
    let mut drained = None;
    let mut failure = None;
    let mut pipeline = Pipeline::new(current.spec, output.spec, playback.effects)?;
    pipeline.process(Some(&current.decoded), &mut ready)?;
    while output.flushing() {
        if let Some(error) = output.error() {
            return output_failure(error, playback.from);
        }
        if controls.is_stopped() {
            return Ok(Outcome::Ended);
        }
        thread::sleep(IDLE);
    }
    let mut primed = false;

    while !controls.is_stopped() {
        if let Ok(seek) = seeks.try_recv() {
            return Ok(Outcome::Seek(seek));
        }
        if let Some(error) = output.error() {
            return output_failure(error, timeline.update(output.played(), report));
        }

        if !primed && (!ready.is_empty() || finished) {
            report(Report::Ready {
                duration: current.decoder.duration,
            });
            primed = true;
        }
        let count = output.push(&ready[sent..]);
        timeline.written += (count / output.spec.channels) as u64;
        sent += count;
        let position = timeline.update(output.played(), report);
        if last_tick.elapsed() >= TICK {
            report(Report::Progress {
                position,
                stalled: !controls.is_paused()
                    && output.is_drained()
                    && (!finished || next.is_some()),
            });
            last_tick = Instant::now();
        }
        if sent < ready.len() {
            thread::sleep(IDLE);
            continue;
        }
        ready.clear();
        sent = 0;
        if !finished {
            match current.decoder.read(&mut current.decoded) {
                Ok(Some(_)) => pipeline.process(Some(&current.decoded), &mut ready)?,
                result => {
                    // Don't let a decode failure in a queued track cut off the
                    // one still playing or put the error on the wrong track.
                    if let Err(error) = result {
                        failure = Some(error.to_string());
                        next = None;
                    }
                    pipeline.process(None, &mut ready)?;
                    finished = true;
                }
            }
            continue;
        }
        if let Some(rx) = &next {
            match rx.try_recv() {
                Ok(prepared) => {
                    pipeline.next_track(prepared.spec, output.spec, playback.effects)?;
                    let at = timeline.elapsed(output.spec.rate, pipeline.pending_frames());
                    pipeline.process(Some(&prepared.decoded), &mut ready)?;
                    timeline.boundaries.push_back(Boundary {
                        at,
                        duration: prepared.decoder.duration,
                    });
                    current = prepared;
                    next = following.next().map(|track| Prepared::ahead(source, track));
                    finished = false;
                    continue;
                }
                Err(mpsc::TryRecvError::Empty) => {}
                Err(mpsc::TryRecvError::Disconnected) => next = None,
            }
        } else if pipeline.pending_frames() != 0 {
            pipeline.finish(&mut ready);
            continue;
        } else if output.is_drained()
            && drained.get_or_insert_with(Instant::now).elapsed() >= output.latency()
        {
            timeline.update(timeline.elapsed(output.spec.rate, 0), report);
            return failure.map_or(Ok(Outcome::Ended), Err);
        }
        thread::sleep(IDLE);
    }
    Ok(Outcome::Ended)
}

#[cfg(test)]
mod tests;
