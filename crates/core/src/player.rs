//! One thread owns the whole player state. Clicks, media keys and playback
//! reports all land in one channel and are handled one at a time.

use std::sync::Arc;
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use crate::Effects;
use crate::engine::{Controls, Engine, Playback, Report};

/// "Back" restarts the track once it is this far in.
const RESTART_AFTER: Duration = Duration::from_secs(3);
/// Smaller drift than this is not worth telling the UI about.
const MAX_DRIFT: Duration = Duration::from_millis(50);

#[derive(Clone, Debug, PartialEq)]
pub struct Track {
    /// Whatever the source needs to find the audio again.
    pub id: String,
    pub title: String,
}

#[derive(Clone, Debug)]
pub enum Action {
    SetQueue {
        tracks: Vec<Track>,
        start: usize,
    },
    Play,
    Pause,
    TogglePlay,
    Next,
    Previous,
    Seek(Duration),
    /// Relative media-key seeks are applied to the actor's current position.
    SeekBy {
        micros: i64,
    },
    /// A desktop slider may still be showing the previous track.
    SeekTrack {
        load_id: u64,
        position: Duration,
    },
    SetVolume(f32),
    SetSpeed(f64),
    SetPitch(Option<f32>),
    SetReverb(f32),
    SetEqualizer([f32; 10]),
    SetOutput(Option<String>),
    Stop,
}

#[derive(Debug)]
pub struct Command {
    /// Echoed back in `State::ack` once handled. 0 for inputs that do not wait
    /// for an answer, so they do not overwrite the id the UI is waiting for.
    pub id: u64,
    pub action: Action,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Status {
    #[default]
    Idle,
    Loading,
    Playing,
    Buffering,
    Paused,
    Failed,
}

/// A position measured at one moment. Readers work out the current position
/// themselves, so nothing has to be sent every frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Anchor {
    pub position: Duration,
    pub at: Instant,
    /// 0 while the position is standing still.
    pub rate: f64,
}

impl Anchor {
    fn still(position: Duration) -> Self {
        Self {
            position,
            at: Instant::now(),
            rate: 0.0,
        }
    }

    pub fn position_at(&self, now: Instant) -> Duration {
        self.position + now.saturating_duration_since(self.at).mul_f64(self.rate)
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct State {
    /// Grows with every change, readers drop anything older than what they have.
    pub rev: u64,
    /// Grows with every track change.
    pub load_id: u64,
    /// Id of the last command that was handled.
    pub ack: u64,
    pub status: Status,
    pub track: Option<Track>,
    pub duration: Option<Duration>,
    pub can_next: bool,
    pub anchor: Anchor,
    pub volume: f32,
    pub effects: Effects,
    pub eq_gains: [f32; 10],
    /// None follows the system default.
    pub output_id: Option<String>,
    pub error: Option<String>,
}

enum Message {
    Command(Command),
    Subscribe(Sender<State>),
    Report { session: u64, report: Report },
    Shutdown,
}

struct Session {
    id: u64,
    controls: Arc<Controls>,
    seeks: Sender<Playback>,
    recovering: bool,
    ready: bool,
    stalled: bool,
}

struct Actor<E: Engine> {
    engine: E,
    inbox: Sender<Message>,
    state: State,
    queue: Arc<[Track]>,
    index: usize,
    paused: bool,
    session: Option<Session>,
    sessions: u64,
    subscribers: Vec<Sender<State>>,
    published: State,
}

impl<E: Engine> Actor<E> {
    fn new(engine: E, inbox: Sender<Message>) -> Self {
        let state = State {
            rev: 0,
            load_id: 0,
            ack: 0,
            status: Status::Idle,
            track: None,
            duration: None,
            can_next: false,
            anchor: Anchor::still(Duration::ZERO),
            volume: 1.0,
            effects: Effects::default(),
            eq_gains: [0.0; 10],
            output_id: None,
            error: None,
        };
        Self {
            engine,
            inbox,
            published: state.clone(),
            state,
            queue: Arc::default(),
            index: 0,
            paused: false,
            session: None,
            sessions: 0,
            subscribers: Vec::new(),
        }
    }

    fn handle(&mut self, message: Message) {
        match message {
            Message::Command(command) => {
                self.command(command.action);
                if command.id != 0 {
                    self.state.ack = command.id;
                }
            }
            // a new reader always starts from the whole picture
            Message::Subscribe(subscriber) => {
                if subscriber.send(self.published.clone()).is_ok() {
                    self.subscribers.push(subscriber);
                }
            }
            Message::Report { session, report } => self.report(session, report),
            Message::Shutdown => self.end_session(),
        }
        self.publish();
    }

    fn command(&mut self, action: Action) {
        match action {
            Action::SetQueue { tracks, start } => {
                self.queue = tracks.into();
                self.paused = false;
                self.load(start);
            }
            Action::Play => self.set_paused(false),
            Action::Pause => self.set_paused(true),
            Action::TogglePlay => self.set_paused(!self.paused),
            Action::Next => {
                if self.state.track.is_some() {
                    self.paused = false;
                    self.load(self.index + 1);
                }
            }
            Action::Previous => {
                if self.state.track.is_none() {
                    return;
                }
                self.paused = false;
                let position = self.state.anchor.position_at(Instant::now());
                if position > RESTART_AFTER || self.index == 0 {
                    self.start_at(Duration::ZERO);
                } else {
                    self.load(self.index - 1);
                }
            }
            Action::Seek(to) => {
                if self.state.track.is_some() {
                    self.start_at(self.state.duration.map_or(to, |end| to.min(end)));
                }
            }
            Action::SeekTrack { load_id, position } => {
                if self.state.load_id == load_id
                    && self.state.duration.is_none_or(|d| position <= d)
                {
                    self.command(Action::Seek(position));
                }
            }
            Action::SeekBy { micros } => {
                let position = self.state.anchor.position_at(Instant::now());
                let offset = Duration::from_micros(micros.unsigned_abs());
                let to = if micros < 0 {
                    position.saturating_sub(offset)
                } else {
                    position.saturating_add(offset)
                };
                if self.state.duration.is_some_and(|end| to > end) {
                    self.command(Action::Next);
                } else {
                    self.command(Action::Seek(to));
                }
            }
            Action::SetEqualizer(gains) => {
                self.state.eq_gains = crate::equalizer::normalize(gains);
                if let Some(session) = &self.session {
                    session.controls.set_eq(self.state.eq_gains);
                }
            }
            Action::SetVolume(volume) => {
                self.state.volume = if volume.is_finite() {
                    volume.clamp(0.0, 1.0)
                } else {
                    self.state.volume
                };
                if let Some(session) = &self.session {
                    session.controls.set_volume(self.state.volume);
                }
            }
            Action::SetSpeed(speed) => {
                if speed.is_finite() {
                    let speed = (speed.clamp(Effects::MIN_SPEED, Effects::MAX_SPEED) * 100.0)
                        .round()
                        / 100.0;
                    self.set_effects(Effects {
                        speed,
                        ..self.state.effects
                    });
                }
            }
            Action::SetPitch(pitch) => {
                if pitch.is_none_or(f32::is_finite) {
                    let pitch = pitch.map(|p| p.clamp(-12.0, 12.0));
                    self.set_effects(Effects {
                        pitch,
                        ..self.state.effects
                    });
                }
            }
            Action::SetReverb(level) => {
                if level.is_finite() {
                    self.set_effects(Effects {
                        reverb: level.clamp(0.0, 1.0),
                        ..self.state.effects
                    });
                }
            }
            Action::SetOutput(id) => {
                if self.state.output_id == id {
                    return;
                }
                self.state.output_id = id;
                if self.state.track.is_some() {
                    let position = self.state.anchor.position_at(Instant::now());
                    self.end_session();
                    self.start_at(
                        self.state
                            .duration
                            .map_or(position, |end| position.min(end)),
                    );
                }
            }
            Action::Stop => self.clear(),
        }
    }

    fn set_effects(&mut self, effects: Effects) {
        if effects == self.state.effects {
            return;
        }
        self.state.effects = effects;
        // The worker has already rendered up to two seconds of audio. Reuse
        // the seek path to discard it and resume from the old media clock.
        if self.session.is_some() {
            self.command(Action::Seek(self.state.anchor.position_at(Instant::now())));
        }
    }

    fn report(&mut self, id: u64, report: Report) {
        // anything from a session we already replaced is stale
        let Some(session) = self.session.as_mut().filter(|s| s.id == id) else {
            return;
        };
        match report {
            Report::Ready { duration } => {
                session.ready = true;
                self.state.duration = duration;
                self.refresh(self.state.anchor.position);
            }
            Report::Progress { position, stalled } => {
                session.recovering = false;
                let changed = session.stalled != stalled;
                session.stalled = stalled;
                let now = Instant::now();
                let expected = self.state.anchor.position_at(now);
                if changed || position.abs_diff(expected) > MAX_DRIFT {
                    self.refresh(position);
                }
            }
            Report::Advanced { duration, position } => {
                self.index += 1;
                self.state.load_id += 1;
                self.state.track = self.queue.get(self.index).cloned();
                self.state.duration = duration;
                session.stalled = false;
                self.refresh(position);
            }
            Report::DeviceLost { position, error } => {
                // Some backends lose the stream instead of following the new
                // default. Retry once until a progress tick confirms it works.
                let recovering = session.recovering;
                self.end_session();
                if recovering {
                    self.state.status = Status::Failed;
                    self.state.error = Some(error);
                    self.state.anchor = Anchor::still(position);
                } else {
                    self.start_at(position);
                    if let Some(session) = &mut self.session {
                        session.recovering = true;
                    }
                }
            }
            Report::Ended => self.load(self.index + 1),
            Report::Failed(error) => {
                self.end_session();
                self.state.status = Status::Failed;
                self.state.error = Some(error);
                self.state.anchor = Anchor::still(self.state.anchor.position_at(Instant::now()));
            }
        }
    }

    /// Switches to `index`, or stops when the queue has nothing there.
    fn load(&mut self, index: usize) {
        let Some(track) = self.queue.get(index).cloned() else {
            self.clear();
            return;
        };
        self.end_session();
        self.index = index;
        self.state.load_id += 1;
        self.state.track = Some(track);
        self.state.duration = None;
        self.start_at(Duration::ZERO);
    }

    fn start_at(&mut self, from: Duration) {
        // A seek gets a fresh reporter even when the device stays open. Late
        // progress and track boundaries from before the seek must be ignored.
        self.sessions += 1;
        let id = self.sessions;
        let inbox = self.inbox.clone();
        let playback = Playback {
            queue: self.queue.clone(),
            output_id: self.state.output_id.clone(),
            effects: self.state.effects,
            index: self.index,
            from,
            report: Box::new(move |report| {
                let _ = inbox.send(Message::Report {
                    session: id,
                    report,
                });
            }),
        };
        self.session = Some(match self.session.take() {
            Some(mut session) => {
                session.controls.set_paused(self.paused);
                session.id = id;
                session.ready = false;
                session.stalled = false;
                if session.seeks.send(playback).is_err() {
                    self.state.status = Status::Failed;
                    self.state.error = Some("playback worker disconnected".into());
                    self.state.anchor = Anchor::still(from);
                    return;
                }
                session
            }
            None => {
                let controls = Arc::new(Controls::new(self.paused, self.state.volume));
                controls.set_eq(self.state.eq_gains);
                let seeks = self.engine.start(playback, controls.clone());
                Session {
                    id,
                    controls,
                    seeks,
                    recovering: false,
                    ready: false,
                    stalled: false,
                }
            }
        });
        self.state.error = None;
        self.refresh(from);
    }

    fn set_paused(&mut self, paused: bool) {
        self.paused = paused;
        // after a failure "play" means try again
        if !paused && self.state.status == Status::Failed {
            self.start_at(self.state.anchor.position);
            return;
        }
        if let Some(session) = &self.session {
            session.controls.set_paused(paused);
            self.refresh(self.state.anchor.position_at(Instant::now()));
        }
    }

    fn refresh(&mut self, position: Duration) {
        let Some(session) = &self.session else {
            return;
        };
        self.state.status = if !session.ready {
            Status::Loading
        } else if self.paused {
            Status::Paused
        } else if session.stalled {
            Status::Buffering
        } else {
            Status::Playing
        };
        self.state.anchor = Anchor {
            position,
            at: Instant::now(),
            rate: if self.state.status == Status::Playing {
                self.state.effects.speed
            } else {
                0.0
            },
        };
    }

    fn end_session(&mut self) {
        if let Some(session) = self.session.take() {
            session.controls.stop();
        }
    }

    fn clear(&mut self) {
        self.end_session();
        self.state.status = Status::Idle;
        self.state.track = None;
        self.state.duration = None;
        self.state.error = None;
        self.state.anchor = Anchor::still(Duration::ZERO);
    }

    fn publish(&mut self) {
        self.state.can_next = self.state.track.is_some() && self.index + 1 < self.queue.len();
        self.state.rev = self.published.rev;
        if self.state == self.published {
            return;
        }
        self.state.rev += 1;
        self.published = self.state.clone();
        let state = &self.published;
        self.subscribers
            .retain(|subscriber| subscriber.send(state.clone()).is_ok());
    }
}

/// Talks to the player. Cheap to clone, one per input (UI, media keys, hotkeys).
#[derive(Clone)]
pub struct Remote {
    inbox: Sender<Message>,
}

impl Remote {
    pub fn send(&self, action: Action) {
        self.command(Command { id: 0, action });
    }

    pub fn command(&self, command: Command) {
        let _ = self.inbox.send(Message::Command(command));
    }

    /// The current state right away, then every change.
    pub fn subscribe(&self) -> Receiver<State> {
        let (sender, receiver) = mpsc::channel();
        let _ = self.inbox.send(Message::Subscribe(sender));
        receiver
    }
}

pub struct Player {
    remote: Remote,
    thread: Option<JoinHandle<()>>,
}

impl Player {
    pub fn spawn(engine: impl Engine) -> Self {
        let (inbox, messages) = mpsc::channel();
        let mut actor = Actor::new(engine, inbox.clone());
        let thread = thread::spawn(move || {
            for message in messages {
                let quit = matches!(message, Message::Shutdown);
                actor.handle(message);
                if quit {
                    break;
                }
            }
        });
        Self {
            remote: Remote { inbox },
            thread: Some(thread),
        }
    }

    pub fn remote(&self) -> Remote {
        self.remote.clone()
    }

    pub fn send(&self, action: Action) {
        self.remote.send(action);
    }

    pub fn subscribe(&self) -> Receiver<State> {
        self.remote.subscribe()
    }
}

impl Drop for Player {
    fn drop(&mut self) {
        let _ = self.remote.inbox.send(Message::Shutdown);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

#[cfg(test)]
mod tests;
