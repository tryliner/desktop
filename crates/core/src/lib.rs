//! The player itself. Knows nothing about windows or webviews: commands go in,
//! state comes out.

mod decode;
mod engine;
mod equalizer;
mod output;
mod player;
mod resample;
pub mod source;

pub use engine::AudioEngine;
pub use output::output_devices;
pub use player::{Action, Anchor, Command, Player, Remote, State, Status, Track};
