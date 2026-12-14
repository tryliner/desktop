//! Linux desktop media controls. Advertise the service only while the native
//! player owns a track. The web player still has its own media session.
use std::sync::mpsc::TryRecvError;
use std::time::{Duration, Instant};

use dbus::arg::{PropMap, RefArg, Variant};
use dbus::blocking::Connection;
use dbus::blocking::stdintf::org_freedesktop_dbus::RequestNameReply;
use dbus::channel::Sender;
use dbus::{Message, MessageType, MethodErr, Path};
use dbus_crossroads::{Crossroads, IfaceBuilder};
use liner_core::{Action, Effects, Remote, State, Status};

const NAME: &str = "org.mpris.MediaPlayer2.liner";
const ROOT: &str = "org.mpris.MediaPlayer2";
const PLAYER: &str = "org.mpris.MediaPlayer2.Player";
const PATH: &str = "/org/mpris/MediaPlayer2";

struct Session {
    remote: Remote,
    state: State,
}

fn micros(duration: Duration) -> i64 {
    duration.as_micros().try_into().unwrap_or(i64::MAX)
}

fn position(state: &State) -> i64 {
    let now = state.anchor.position_at(Instant::now());
    micros(state.duration.map_or(now, |end| now.min(end)))
}

fn status(state: &State) -> &'static str {
    match state.status {
        Status::Playing | Status::Buffering => "Playing",
        Status::Paused | Status::Loading => "Paused",
        Status::Idle | Status::Failed => "Stopped",
    }
}

fn track_id(state: &State) -> Path<'static> {
    Path::new(format!("{PATH}/track/{}", state.load_id)).unwrap()
}

fn value(v: impl RefArg + 'static) -> Variant<Box<dyn RefArg>> {
    Variant(Box::new(v))
}

fn metadata(state: &State) -> PropMap {
    let mut values = PropMap::new();
    if let Some(track) = &state.track {
        values.insert("mpris:trackid".into(), value(track_id(state)));
        values.insert("xesam:title".into(), value(track.title.clone()));
        if let Some(length) = state.duration {
            values.insert("mpris:length".into(), value(micros(length)));
        }
    }
    values
}

fn root(b: &mut IfaceBuilder<Session>) {
    b.property("Identity").get(|_, _| Ok("Liner".to_string()));
    for name in ["CanQuit", "CanRaise", "HasTrackList"] {
        b.property(name).get(|_, _| Ok(false));
    }
    for name in ["SupportedUriSchemes", "SupportedMimeTypes"] {
        b.property(name).get(|_, _| Ok(Vec::<String>::new()));
    }
    for name in ["Raise", "Quit"] {
        b.method(name, (), (), |_, _, ()| Ok(()));
    }
}

fn player(b: &mut IfaceBuilder<Session>) {
    b.property("PlaybackStatus")
        .get(|_, s| Ok(status(&s.state).to_string()));
    b.property("Metadata").get(|_, s| Ok(metadata(&s.state)));
    b.property("Position")
        .get(|_, s| Ok(position(&s.state)))
        .emits_changed_false();
    b.property("Volume")
        .get(|_, s| Ok(f64::from(s.state.volume)))
        .set(|_, s, volume| {
            if !volume.is_finite() {
                return Err(MethodErr::invalid_arg(&"volume"));
            }
            s.remote
                .send(Action::SetVolume(volume.clamp(0.0, 1.0) as f32));
            Ok(None)
        });
    b.property("MinimumRate").get(|_, _| Ok(Effects::MIN_SPEED));
    b.property("MaximumRate").get(|_, _| Ok(Effects::MAX_SPEED));
    b.property("Rate")
        .get(|_, s| Ok(s.state.effects.speed))
        .set(|_, s, rate| {
            if rate == 0.0 {
                s.remote.send(Action::Pause);
            } else if (Effects::MIN_SPEED..=Effects::MAX_SPEED).contains(&rate) {
                s.remote.send(Action::SetSpeed(rate));
            } else {
                return Err(MethodErr::invalid_arg(&"rate"));
            }
            Ok(None)
        });
    for name in ["CanPlay", "CanPause", "CanGoPrevious", "CanControl"] {
        b.property(name).get(|_, _| Ok(true));
    }
    b.property("CanGoNext").get(|_, s| Ok(s.state.can_next));
    b.property("CanSeek")
        .get(|_, s| Ok(s.state.duration.is_some()));
    for (name, action) in [
        ("Play", Action::Play),
        ("Pause", Action::Pause),
        ("PlayPause", Action::TogglePlay),
        ("Next", Action::Next),
        ("Previous", Action::Previous),
        ("Stop", Action::Stop),
    ] {
        b.method(name, (), (), move |_, s, ()| {
            if !matches!(action, Action::Next) || s.state.can_next {
                s.remote.send(action.clone());
            }
            Ok(())
        });
    }
    b.method("Seek", ("Offset",), (), |_, s, (micros,): (i64,)| {
        if s.state.duration.is_some() {
            s.remote.send(Action::SeekBy { micros });
        }
        Ok(())
    });
    b.method(
        "SetPosition",
        ("TrackId", "Position"),
        (),
        |_, s, (id, us): (Path<'static>, i64)| {
            if us >= 0 && s.state.duration.is_some() && id == track_id(&s.state) {
                s.remote.send(Action::SeekTrack {
                    load_id: s.state.load_id,
                    position: Duration::from_micros(us as u64),
                });
            }
            Ok(())
        },
    );
    b.method("OpenUri", ("Uri",), (), |_, _, (_uri,): (String,)| {
        Err::<(), _>(MethodErr::failed("opening URIs is not supported"))
    });
    b.signal::<(i64,), _>("Seeked", ("Position",));
}

fn notify(bus: &Connection, old: &State, new: &State) {
    let mut changed = PropMap::new();
    if status(old) != status(new) {
        changed.insert("PlaybackStatus".into(), value(status(new).to_string()));
    }
    if old.effects.speed != new.effects.speed {
        changed.insert("Rate".into(), value(new.effects.speed));
    }
    if old.volume != new.volume {
        changed.insert("Volume".into(), value(f64::from(new.volume)));
    }
    if old.load_id != new.load_id || old.duration != new.duration {
        changed.insert("Metadata".into(), value(metadata(new)));
        changed.insert("CanSeek".into(), value(new.duration.is_some()));
        changed.insert("CanGoNext".into(), value(new.can_next));
    }
    if !changed.is_empty() {
        let signal =
            Message::new_signal(PATH, "org.freedesktop.DBus.Properties", "PropertiesChanged")
                .unwrap();
        let _ = bus.send(signal.append3(PLAYER, changed, Vec::<String>::new()));
    }
    if new.load_id == old.load_id && new.status == Status::Loading && new.anchor != old.anchor {
        let signal = Message::new_signal(PATH, PLAYER, "Seeked").unwrap();
        let _ = bus.send(signal.append1(position(new)));
    }
}

pub fn run(remote: Remote) -> Result<(), dbus::Error> {
    let states = remote.subscribe();
    let path = Path::new(PATH).unwrap();
    // Joining a desktop session must never delay starting audio.
    while let Ok(state) = states.recv() {
        if state.track.is_none() {
            continue;
        }
        let bus = Connection::new_session()?;
        if bus.request_name(NAME, false, false, true)? != RequestNameReply::PrimaryOwner {
            return Ok(());
        }
        let mut api = Crossroads::new();
        let root = api.register(ROOT, root);
        let player = api.register(PLAYER, player);
        api.insert(
            path.clone(),
            &[root, player],
            Session {
                remote: remote.clone(),
                state,
            },
        );
        'active: loop {
            let session = api.data_mut::<Session>(&path).unwrap();
            loop {
                let next = match states.try_recv() {
                    Ok(next) => next,
                    Err(TryRecvError::Disconnected) => return Ok(()),
                    Err(TryRecvError::Empty) => break,
                };
                if next.track.is_none() {
                    break 'active;
                }
                notify(&bus, &session.state, &next);
                session.state = next;
            }
            if let Some(call) = bus
                .channel()
                .blocking_pop_message(Duration::from_millis(40))?
                && call.msg_type() == MessageType::MethodCall
            {
                let _ = api.handle_message(call, &bus);
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use dbus::arg::prop_cast;
    use liner_core::{Anchor, Track};

    #[test]
    fn metadata_uses_a_session_id_and_never_the_file_path() {
        let state = State {
            rev: 3,
            load_id: 7,
            ack: 0,
            status: Status::Paused,
            track: Some(Track {
                id: "/home/test/Music/audio.flac".into(),
                title: "Song".into(),
            }),
            duration: Some(Duration::from_millis(4500)),
            can_next: false,
            anchor: Anchor {
                position: Duration::from_secs(2),
                at: Instant::now(),
                rate: 0.0,
            },
            volume: 1.0,
            effects: Effects::default(),
            eq_gains: [0.0; 10],
            output_id: None,
            error: None,
        };
        let fields = metadata(&state);
        assert_eq!(prop_cast::<String>(&fields, "xesam:title").unwrap(), "Song");
        assert_eq!(prop_cast::<i64>(&fields, "mpris:length"), Some(&4_500_000));
        assert_eq!(
            prop_cast::<Path>(&fields, "mpris:trackid")
                .unwrap()
                .to_string(),
            "/org/mpris/MediaPlayer2/track/7"
        );
        assert_eq!(fields.len(), 3);
        assert_eq!(position(&state), 2_000_000);
    }
}
