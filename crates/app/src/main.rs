//! `liner` opens the window. `liner --cli files...` plays in the terminal.

mod contract;
mod window;

use std::io::BufRead;
use std::process::ExitCode;
use std::sync::{Arc, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

use liner_core::source::Files;
use liner_core::{Action, AudioEngine, Command, Player, State, Status, Track};

const HELP: &str = "p play/pause · n next · b back · s <sec> seek · v <0-100> volume · o [id] output · eq [10 gains in dB] · speed <0.5-2> · pitch <−12 to 12 or linked> · reverb <0-1> · q quit";

fn main() -> ExitCode {
    // must come before anything else, see `liner_shell::init`
    let shell = match liner_shell::init() {
        Ok(shell) => shell,
        Err(code) => return ExitCode::from(code as u8),
    };

    let mut volume = 1.0;
    let mut output = None;
    let mut ui = String::from("dist");
    let mut cli = false;
    let mut tracks = Vec::new();
    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--cli" => cli = true,
            "--list-outputs" => match liner_core::output_devices() {
                Ok(devices) => {
                    for (id, name) in devices {
                        println!("{id}\t{name}");
                    }
                    return ExitCode::SUCCESS;
                }
                Err(error) => {
                    eprintln!("{error}");
                    return ExitCode::FAILURE;
                }
            },
            "--output" => {
                let Some(id) = args.next() else {
                    eprintln!("--output needs an id from --list-outputs");
                    return ExitCode::from(2);
                };
                output = Some(id);
            }
            "--ui" => ui = args.next().unwrap_or(ui),
            "--volume" => {
                let value = args.next().and_then(|v| v.parse::<f32>().ok());
                volume = value.unwrap_or(100.0) / 100.0;
            }
            // chromium's own switches
            _ if arg.starts_with("--") => {}
            _ => tracks.push(Track {
                title: std::path::Path::new(&arg)
                    .file_name()
                    .unwrap_or_else(|| arg.as_ref())
                    .to_string_lossy()
                    .into_owned(),
                id: arg,
            }),
        }
    }

    let player = Player::spawn(AudioEngine::new(Files));
    liner_system::media_controls(player.remote());
    player.send(Action::SetVolume(volume));
    player.send(Action::SetOutput(output));

    if !cli {
        if !tracks.is_empty() {
            player.send(Action::SetQueue { tracks, start: 0 });
        }
        return match window::run(shell, player.remote(), &ui) {
            Ok(()) => ExitCode::SUCCESS,
            Err(error) => {
                eprintln!("{error}");
                ExitCode::FAILURE
            }
        };
    }

    if tracks.is_empty() {
        eprintln!("usage: liner --cli [--volume 0-100] [--output id] <audio files>");
        return ExitCode::from(2);
    }
    let states = player.subscribe();
    player.send(Action::SetQueue { tracks, start: 0 });
    println!("{HELP}");

    let remote = player.remote();
    let last_command = Arc::new(OnceLock::new());
    let eof = last_command.clone();
    thread::spawn(move || {
        let mut id = 0;
        for line in std::io::stdin().lock().lines().map_while(Result::ok) {
            let mut words = line.trim().splitn(2, char::is_whitespace);
            let command = words.next();
            let argument = words.next().map(str::trim).filter(|s| !s.is_empty());
            let number = argument
                .and_then(|n| n.parse::<f64>().ok())
                .filter(|v| v.is_finite());
            let action = match (command, number) {
                (Some("eq"), _) => {
                    let Some(gains) = parse_eq(argument) else {
                        eprintln!("eq expects ten gains in dB or no arguments to reset");
                        continue;
                    };
                    Action::SetEqualizer(gains)
                }
                (Some("o"), _) => Action::SetOutput(argument.map(str::to_owned)),
                (Some("p"), _) => Action::TogglePlay,
                (Some("n"), _) => Action::Next,
                (Some("b"), _) => Action::Previous,
                (Some("s"), Some(seconds)) => match Duration::try_from_secs_f64(seconds) {
                    Ok(to) => Action::Seek(to),
                    Err(_) => continue,
                },
                (Some("v"), Some(percent)) => Action::SetVolume(percent as f32 / 100.0),
                (Some("speed"), Some(rate)) => Action::SetSpeed(rate),
                (Some("pitch"), None) if argument == Some("linked") => Action::SetPitch(None),
                (Some("pitch"), Some(pitch)) => Action::SetPitch(Some(pitch as f32)),
                (Some("reverb"), Some(level)) => Action::SetReverb(level as f32),
                (Some("q"), _) => Action::Stop,
                _ => {
                    println!("{HELP}");
                    continue;
                }
            };
            id += 1;
            remote.command(Command { id, action });
        }
        let _ = eof.set(id);
    });

    let mut printed = String::new();
    let mut state: Option<State> = None;
    let mut started = false;
    let mut failed = false;
    loop {
        match states.recv_timeout(Duration::from_secs(1)) {
            Ok(next) => state = Some(next),
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {}
            Err(_) => break,
        }
        let Some(state) = &state else { continue };
        started |= state.track.is_some();
        let line = describe(state);
        if started && line != printed {
            println!("{line}");
            printed = line;
        }
        // EOF can arrive before the player processes a queued recovery command.
        // Only treat a failure as final once the last input is acknowledged.
        failed = state.status == Status::Failed;
        if (failed && last_command.get() == Some(&state.ack)) || (started && state.track.is_none())
        {
            break;
        }
    }
    if failed {
        ExitCode::FAILURE
    } else {
        ExitCode::SUCCESS
    }
}

fn parse_eq(argument: Option<&str>) -> Option<[f32; 10]> {
    let Some(text) = argument else {
        return Some([0.0; 10]);
    };
    let mut gains = [0.0; 10];
    let mut words = text.split_whitespace();
    for gain in &mut gains {
        *gain = words
            .next()?
            .parse::<f32>()
            .ok()
            .filter(|v| v.is_finite())?;
    }
    words.next().is_none().then_some(gains)
}

fn describe(state: &State) -> String {
    let clock = |d: Duration| format!("{}:{:02}", d.as_secs() / 60, d.as_secs() % 60);
    let title = state.track.as_ref().map_or("-", |track| &track.title);
    let position = clock(state.anchor.position_at(Instant::now()));
    let duration = state.duration.map_or("?".into(), clock);
    let error = state.error.as_deref().unwrap_or_default();
    let effects = state.effects;
    let settings = if effects == liner_core::Effects::default() {
        String::new()
    } else {
        let pitch = effects
            .pitch
            .map_or_else(|| "linked".to_owned(), |p| format!("{p:+}st"));
        format!(
            " speed {} pitch {pitch} reverb {}",
            effects.speed, effects.reverb
        )
    };
    format!(
        "{:?} {position}/{duration} vol {:.0} {title}{settings} {error}",
        state.status,
        state.volume * 100.0
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cli_eq_requires_a_complete_preset_or_a_reset() {
        assert_eq!(parse_eq(None), Some([0.0; 10]));
        assert_eq!(parse_eq(Some("1 2 3 4 5 6 7 8 9 -3.5")).unwrap()[9], -3.5);
        assert!(parse_eq(Some("1 2 3")).is_none());
        assert!(parse_eq(Some("1 2 3 4 5 6 7 8 9 NaN")).is_none());
        assert!(parse_eq(Some("1 2 3 4 5 6 7 8 9 10 11")).is_none());
    }
}
