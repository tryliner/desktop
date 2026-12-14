//! Everything the page and the app say to each other. The TypeScript side is
//! generated from this file by `cargo test`.

use std::time::{Duration, Instant};

use liner_core::{self as core, State};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Deserialize, TS)]
#[ts(export)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Request {
    /// The page (re)loaded and wants the whole state, then every change.
    Subscribe,
    ListOutputs,
    Window {
        action: WindowAction,
    },
    Command {
        id: u32,
        action: Action,
    },
}

#[derive(Deserialize, TS)]
#[ts(export)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum WindowAction {
    GetState,
    Minimize,
    ToggleMaximize,
    ToggleFullscreen,
    SetAlwaysOnTop { enabled: bool },
    Close,
}

#[derive(Serialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct WindowState {
    maximized: bool,
    minimized: bool,
    fullscreen: bool,
    focused: bool,
    always_on_top: bool,
}

impl From<liner_shell::WindowState> for WindowState {
    fn from(state: liner_shell::WindowState) -> Self {
        Self {
            maximized: state.maximized,
            minimized: state.minimized,
            fullscreen: state.fullscreen,
            focused: state.focused,
            always_on_top: state.always_on_top,
        }
    }
}

#[derive(Deserialize, TS)]
#[ts(export)]
pub struct Track {
    id: String,
    title: String,
}

#[derive(Deserialize, TS)]
#[ts(export)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    #[serde(rename_all = "camelCase")]
    SetQueue {
        tracks: Vec<Track>,
        start: u32,
    },
    Play,
    Pause,
    TogglePlay,
    Next,
    Previous,
    #[serde(rename_all = "camelCase")]
    Seek {
        position_ms: u32,
    },
    SetVolume {
        volume: f32,
    },
    SetSpeed {
        speed: f64,
    },
    SetPitch {
        semitones: Option<f32>,
    },
    SetReverb {
        level: f32,
    },
    SetEqualizer {
        gains: [f32; 10],
    },
    SetOutput {
        id: Option<String>,
    },
    Stop,
}

impl From<Action> for core::Action {
    fn from(action: Action) -> Self {
        match action {
            Action::SetQueue { tracks, start } => Self::SetQueue {
                tracks: tracks
                    .into_iter()
                    .map(|Track { id, title }| core::Track { id, title })
                    .collect(),
                start: start as usize,
            },
            Action::Play => Self::Play,
            Action::Pause => Self::Pause,
            Action::TogglePlay => Self::TogglePlay,
            Action::Next => Self::Next,
            Action::Previous => Self::Previous,
            Action::Seek { position_ms } => Self::Seek(Duration::from_millis(position_ms.into())),
            Action::SetVolume { volume } => Self::SetVolume(volume),
            Action::SetSpeed { speed } => Self::SetSpeed(speed),
            Action::SetPitch { semitones } => Self::SetPitch(semitones),
            Action::SetReverb { level } => Self::SetReverb(level),
            Action::SetEqualizer { gains } => Self::SetEqualizer(gains),
            Action::SetOutput { id } => Self::SetOutput(id),
            Action::Stop => Self::Stop,
        }
    }
}

#[derive(Serialize, TS)]
#[ts(export)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Event {
    Window {
        state: WindowState,
    },
    State {
        state: PlayerState,
    },
    Outputs {
        devices: Vec<OutputDevice>,
        error: Option<String>,
    },
}

#[derive(Serialize, TS)]
#[ts(export)]
pub struct OutputDevice {
    pub id: String,
    pub name: String,
}

#[derive(Serialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct PlayerState {
    rev: u32,
    load_id: u32,
    ack: u32,
    #[ts(type = "\"idle\" | \"loading\" | \"playing\" | \"buffering\" | \"paused\" | \"failed\"")]
    status: &'static str,
    track_id: Option<String>,
    title: Option<String>,
    duration_ms: Option<u32>,
    anchor: Anchor,
    volume: f32,
    speed: f64,
    pitch: Option<f32>,
    reverb: f32,
    eq_gains: [f32; 10],
    output_id: Option<String>,
    error: Option<String>,
}

/// The position `age_ms` before this message was made.
#[derive(Serialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct Anchor {
    position_ms: u32,
    age_ms: u32,
    rate: f64,
}

fn millis(duration: Duration) -> u32 {
    duration.as_millis().try_into().unwrap_or(u32::MAX)
}

impl From<&State> for PlayerState {
    fn from(state: &State) -> Self {
        Self {
            rev: state.rev as u32,
            load_id: state.load_id as u32,
            ack: state.ack as u32,
            status: match state.status {
                core::Status::Idle => "idle",
                core::Status::Loading => "loading",
                core::Status::Playing => "playing",
                core::Status::Buffering => "buffering",
                core::Status::Paused => "paused",
                core::Status::Failed => "failed",
            },
            track_id: state.track.as_ref().map(|track| track.id.clone()),
            title: state.track.as_ref().map(|track| track.title.clone()),
            duration_ms: state.duration.map(millis),
            anchor: Anchor {
                position_ms: millis(state.anchor.position),
                age_ms: millis(Instant::now().saturating_duration_since(state.anchor.at)),
                rate: state.anchor.rate,
            },
            volume: state.volume,
            speed: state.effects.speed,
            pitch: state.effects.pitch,
            reverb: state.effects.reverb,
            eq_gains: state.eq_gains,
            output_id: state.output_id.clone(),
            error: state.error.clone(),
        }
    }
}
