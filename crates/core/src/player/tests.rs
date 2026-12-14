use std::sync::Mutex;

use super::*;
use crate::engine::Reporter;

struct Started {
    track: String,
    output_id: Option<String>,
    from: Duration,
    controls: Arc<Controls>,
    report: Reporter,
    seeks: Receiver<Playback>,
}

#[derive(Clone, Default)]
struct Fake(Arc<Mutex<Vec<Started>>>);

impl Engine for Fake {
    fn start(&mut self, playback: Playback, controls: Arc<Controls>) -> Sender<Playback> {
        let (sender, seeks) = mpsc::channel();
        self.0.lock().unwrap().push(Started {
            output_id: playback.output_id,
            track: playback.queue[playback.index].id.clone(),
            from: playback.from,
            controls,
            report: playback.report,
            seeks,
        });
        sender
    }
}

struct Rig {
    actor: Actor<Fake>,
    fake: Fake,
    messages: Receiver<Message>,
    commands: u64,
}

impl Rig {
    fn new() -> Self {
        let (inbox, messages) = mpsc::channel();
        let fake = Fake::default();
        Self {
            actor: Actor::new(fake.clone(), inbox),
            fake,
            messages,
            commands: 0,
        }
    }

    fn playing(tracks: &[&str]) -> Self {
        let mut rig = Self::new();
        let tracks = tracks
            .iter()
            .map(|id| Track {
                id: (*id).into(),
                title: (*id).into(),
            })
            .collect();
        rig.send(Action::SetQueue { tracks, start: 0 });
        rig.ready(0);
        rig
    }

    fn send(&mut self, action: Action) {
        self.commands += 1;
        let id = self.commands;
        self.actor.handle(Message::Command(Command { id, action }));
    }

    /// Makes the session report something, the way the playback thread would.
    fn report(&mut self, session: usize, report: Report) {
        (self.fake.0.lock().unwrap()[session].report)(report);
        while let Ok(message) = self.messages.try_recv() {
            self.actor.handle(message);
        }
    }

    fn ready(&mut self, session: usize) {
        let duration = Some(Duration::from_secs(200));
        self.report(session, Report::Ready { duration });
    }

    fn sessions(&self) -> usize {
        self.fake.0.lock().unwrap().len()
    }

    fn session<T>(&self, index: usize, read: impl FnOnce(&Started) -> T) -> T {
        read(&self.fake.0.lock().unwrap()[index])
    }

    fn state(&self) -> &State {
        &self.actor.state
    }
}

fn secs(value: u64) -> Duration {
    Duration::from_secs(value)
}

#[test]
fn loads_then_plays_once_the_session_is_ready() {
    let mut rig = Rig::new();
    let track = Track {
        id: "a".into(),
        title: "a".into(),
    };
    rig.send(Action::SetQueue {
        tracks: vec![track],
        start: 0,
    });
    assert_eq!(rig.state().status, Status::Loading);
    assert_eq!(rig.state().anchor.rate, 0.0);

    rig.ready(0);
    assert_eq!(rig.state().status, Status::Playing);
    assert_eq!(rig.state().anchor.rate, 1.0);
    assert_eq!(rig.state().ack, 1);
}

#[test]
fn a_late_answer_for_the_previous_track_is_ignored() {
    let mut rig = Rig::playing(&["a", "b"]);
    rig.send(Action::Next);
    assert!(rig.session(0, |s| s.controls.is_stopped()));

    let rev = rig.state().rev;
    rig.report(0, Report::Failed("too late".into()));
    rig.report(0, Report::Ended);

    assert_eq!(rig.state().rev, rev);
    assert_eq!(rig.state().status, Status::Loading);
    assert_eq!(rig.session(1, |s| s.track.clone()), "b");
}

#[test]
fn double_next_ends_on_the_third_track_with_one_live_session() {
    let mut rig = Rig::playing(&["a", "b", "c"]);
    rig.send(Action::Next);
    rig.send(Action::Next);

    assert_eq!(rig.state().track.as_ref().unwrap().id, "c");
    assert_eq!(rig.state().load_id, 3);
    let live = (0..rig.sessions())
        .filter(|&i| !rig.session(i, |s| s.controls.is_stopped()))
        .count();
    assert_eq!(live, 1);
}

#[test]
fn pause_while_loading_starts_paused() {
    let mut rig = Rig::playing(&["a", "b"]);
    rig.send(Action::Next);
    rig.send(Action::Pause);
    assert!(rig.session(1, |s| s.controls.is_paused()));

    rig.ready(1);
    assert_eq!(rig.state().status, Status::Paused);
    assert_eq!(rig.state().anchor.rate, 0.0);
}

#[test]
fn seek_keeps_the_track_and_clamps_to_its_end() {
    let mut rig = Rig::playing(&["a"]);
    rig.send(Action::Seek(secs(900)));

    assert_eq!(rig.state().load_id, 1);
    assert_eq!(rig.state().anchor.position, secs(200));
    assert_eq!(rig.sessions(), 1);
    let seek = rig.session(0, |s| s.seeks.try_recv().unwrap());
    assert_eq!(seek.from, secs(200));
    assert_eq!(seek.index, 0);
}

#[test]
fn small_drift_is_not_published() {
    let mut rig = Rig::playing(&["a"]);
    let rev = rig.state().rev;
    rig.report(
        0,
        Report::Progress {
            position: Duration::from_millis(10),
            stalled: false,
        },
    );
    assert_eq!(rig.state().rev, rev);

    rig.report(
        0,
        Report::Progress {
            position: secs(5),
            stalled: false,
        },
    );
    assert_eq!(rig.state().rev, rev + 1);
    assert_eq!(rig.state().anchor.position, secs(5));
}

#[test]
fn a_stalled_stream_stops_the_clock() {
    let mut rig = Rig::playing(&["a"]);
    rig.report(
        0,
        Report::Progress {
            position: secs(1),
            stalled: true,
        },
    );
    assert_eq!(rig.state().status, Status::Buffering);
    assert_eq!(rig.state().anchor.rate, 0.0);
}

#[test]
fn the_end_of_the_queue_goes_idle() {
    let mut rig = Rig::playing(&["a", "b"]);
    rig.report(0, Report::Ended);
    assert_eq!(rig.state().track.as_ref().unwrap().id, "b");

    rig.report(1, Report::Ended);
    assert_eq!(rig.state().status, Status::Idle);
    assert_eq!(rig.state().track, None);
}

#[test]
fn back_restarts_a_track_that_is_well_under_way() {
    let mut rig = Rig::playing(&["a", "b"]);
    rig.send(Action::Next);
    rig.ready(1);
    rig.report(
        1,
        Report::Progress {
            position: secs(30),
            stalled: false,
        },
    );
    rig.send(Action::Previous);
    assert_eq!(rig.state().track.as_ref().unwrap().id, "b");

    rig.send(Action::Previous);
    assert_eq!(rig.state().track.as_ref().unwrap().id, "a");
}

#[test]
fn play_after_a_failure_retries_from_the_same_place() {
    let mut rig = Rig::playing(&["a"]);
    rig.report(0, Report::Failed("network".into()));
    let failed_at = rig.state().anchor.position;
    assert_eq!(rig.state().status, Status::Failed);

    rig.send(Action::Play);
    assert_eq!(rig.state().status, Status::Loading);
    assert_eq!(rig.state().error, None);
    assert_eq!(rig.sessions(), 2);
    assert_eq!(rig.session(1, |s| s.from), failed_at);
}

#[test]
fn a_new_subscriber_gets_the_current_state_first() {
    let mut rig = Rig::playing(&["a"]);
    let (sender, receiver) = mpsc::channel();
    rig.actor.handle(Message::Subscribe(sender));
    assert_eq!(receiver.try_recv().unwrap(), *rig.state());
}

#[test]
fn gapless_advance_and_paused_seek_keep_one_device_and_ignore_old_reports() {
    let mut rig = Rig::playing(&["a", "b", "c"]);
    let advance = || Report::Advanced {
        duration: Some(secs(90)),
        position: Duration::from_millis(12),
    };
    rig.report(0, advance());
    assert_eq!(rig.state().track.as_ref().unwrap().id, "b");
    assert_eq!(rig.state().load_id, 2);
    assert_eq!(rig.state().duration, Some(secs(90)));
    assert_eq!(rig.state().anchor.position, Duration::from_millis(12));
    rig.send(Action::Pause);
    rig.send(Action::Seek(secs(10)));
    rig.send(Action::Seek(secs(20)));
    assert_eq!(rig.sessions(), 1);
    let mut seeks = rig.session(0, |s| s.seeks.try_iter().collect::<Vec<_>>());
    let latest = seeks.pop().unwrap();
    assert_eq!(latest.index, 1);
    assert_eq!(latest.from, secs(20));
    (seeks[0].report)(Report::Ended);
    rig.report(0, advance());
    assert_eq!(rig.state().status, Status::Loading);
    (latest.report)(Report::Ready {
        duration: Some(secs(90)),
    });
    rig.report(0, Report::Ended);
    assert_eq!(rig.state().status, Status::Paused);
    assert_eq!(rig.state().anchor.position, secs(20));
    assert_eq!(rig.state().load_id, 2);
    rig.send(Action::Next);
    assert_eq!(rig.state().track.as_ref().unwrap().id, "c");
    assert!(rig.session(0, |s| s.controls.is_stopped()));
}

#[test]
fn a_lost_device_reopens_at_the_heard_position_and_does_not_retry_forever() {
    let mut rig = Rig::playing(&["a", "b"]);
    rig.send(Action::SetVolume(0.3));
    rig.send(Action::Pause);
    let lost = || Report::DeviceLost {
        position: secs(23),
        error: "lost device".into(),
    };
    rig.report(0, lost());
    assert_eq!(rig.sessions(), 2);
    assert_eq!(rig.state().load_id, 1);
    assert_eq!(rig.state().status, Status::Loading);
    assert!(rig.session(0, |s| s.controls.is_stopped()));
    rig.session(1, |s| {
        assert_eq!(s.from, secs(23));
        assert_eq!(s.controls.volume(), 0.3);
        assert!(s.controls.is_paused());
    });
    rig.ready(1);
    assert_eq!(rig.state().status, Status::Paused);
    rig.report(1, lost());
    assert_eq!(rig.sessions(), 2);
    assert_eq!(rig.state().status, Status::Failed);
    assert_eq!(rig.state().anchor.position, secs(23));
    rig.send(Action::Play);
    assert_eq!(rig.sessions(), 3);
}

#[test]
fn progress_on_the_reopened_default_allows_another_device_change() {
    let mut rig = Rig::playing(&["a", "b"]);
    let lost = |position| Report::DeviceLost {
        position,
        error: "default changed".into(),
    };
    rig.report(0, lost(secs(12)));
    rig.ready(1);
    rig.report(
        1,
        Report::Progress {
            position: secs(13),
            stalled: false,
        },
    );
    rig.report(1, lost(secs(14)));

    assert_eq!(rig.sessions(), 3);
    assert!(rig.session(1, |s| s.controls.is_stopped()));
    rig.session(2, |s| {
        assert_eq!(s.output_id, None);
        assert_eq!(s.from, secs(14));
        assert_eq!(s.track, "a");
    });
    rig.ready(2);
    assert_eq!(rig.state().status, Status::Playing);
    assert_eq!(rig.state().load_id, 1);
}

#[test]
fn returning_to_default_supersedes_a_pending_device_retry() {
    let mut rig = Rig::playing(&["a"]);
    rig.send(Action::SetOutput(Some("headphones".into())));
    rig.ready(1);
    rig.report(
        1,
        Report::DeviceLost {
            position: secs(8),
            error: "unplugged".into(),
        },
    );
    rig.session(2, |s| {
        assert_eq!(s.output_id.as_deref(), Some("headphones"));
        assert_eq!(s.from, secs(8));
    });

    rig.send(Action::SetOutput(None));
    assert!(rig.session(2, |s| s.controls.is_stopped()));
    rig.session(3, |s| {
        assert_eq!(s.output_id, None);
        assert_eq!(s.from, secs(8));
    });
    let rev = rig.state().rev;
    rig.ready(2);
    rig.report(2, Report::Failed("headphones unavailable".into()));
    assert_eq!(rig.state().rev, rev);
    assert_eq!(rig.state().status, Status::Loading);

    rig.ready(3);
    assert_eq!(rig.sessions(), 4);
    assert_eq!(rig.state().status, Status::Playing);
    assert_eq!(rig.state().output_id, None);
    assert_eq!(rig.state().anchor.position, secs(8));
}

#[test]
fn output_choice_survives_track_changes_and_can_return_to_default() {
    let mut rig = Rig::playing(&["a", "b"]);
    rig.send(Action::Pause);
    let at = rig.state().anchor.position;
    rig.send(Action::SetOutput(Some("left".into())));
    assert!(rig.session(0, |s| s.controls.is_stopped()));
    assert_eq!(rig.session(1, |s| s.from), at);
    assert_eq!(rig.state().load_id, 1);
    rig.ready(1);
    assert_eq!(rig.state().status, Status::Paused);
    rig.send(Action::SetOutput(Some("left".into())));
    assert_eq!(rig.sessions(), 2);
    rig.send(Action::Next);
    assert_eq!(
        rig.session(2, |s| s.output_id.clone()).as_deref(),
        Some("left")
    );
    rig.send(Action::SetOutput(None));
    assert_eq!(rig.session(3, |s| s.output_id.clone()), None);
    assert_eq!(rig.state().track.as_ref().unwrap().id, "b");
    assert_eq!(rig.state().output_id, None);
}

#[test]
fn desktop_seeks_are_relative_to_the_actor_and_reject_old_tracks() {
    let mut rig = Rig::playing(&["a", "b"]);
    assert!(rig.state().can_next);
    rig.send(Action::Pause);
    rig.send(Action::Seek(secs(20)));
    rig.send(Action::SeekBy { micros: -5_000_000 });
    assert_eq!(rig.state().anchor.position, secs(15));
    rig.send(Action::SeekBy { micros: i64::MIN });
    assert_eq!(rig.state().anchor.position, secs(0));
    rig.send(Action::SeekBy {
        micros: 201_000_000,
    });
    assert_eq!(rig.state().load_id, 2);
    assert!(!rig.state().can_next);
    rig.ready(1);
    rig.send(Action::SeekTrack {
        load_id: 1,
        position: secs(10),
    });
    rig.send(Action::SeekTrack {
        load_id: 2,
        position: secs(201),
    });
    assert_eq!(rig.state().status, Status::Playing);
    rig.send(Action::SeekTrack {
        load_id: 2,
        position: secs(30),
    });
    assert_eq!(rig.state().anchor.position, secs(30));
}

#[test]
fn live_eq_changes_are_normalized_and_survive_track_changes() {
    let mut rig = Rig::playing(&["a", "b"]);
    let mut gains = [2.25; 10];
    gains[..4].copy_from_slice(&[-20.0, 20.0, f32::NAN, -1.25]);
    rig.send(Action::SetEqualizer(gains));
    let expected = [-12.0, 12.0, 0.0, -1.0, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5];
    assert_eq!(rig.state().eq_gains, expected);
    assert_eq!(rig.sessions(), 1);
    let preset = crate::equalizer::pack(expected);
    assert_eq!(rig.session(0, |s| s.controls.eq()), preset);
    rig.send(Action::Next);
    assert_eq!(rig.session(1, |s| s.controls.eq()), preset);
}

#[test]
fn changing_effects_preserves_media_position_and_pause_and_discards_stale_reports() {
    let mut rig = Rig::playing(&["a", "b"]);
    rig.send(Action::Pause);
    rig.send(Action::Seek(secs(11)));
    rig.send(Action::SetSpeed(1.376));
    rig.send(Action::SetPitch(Some(-24.0)));
    rig.send(Action::SetReverb(3.0));
    rig.send(Action::SetSpeed(1.38));
    rig.send(Action::SetPitch(Some(f32::NAN)));
    rig.send(Action::SetReverb(f32::INFINITY));
    rig.send(Action::SetSpeed(f64::NAN));
    let changes: Vec<_> = rig.session(0, |s| s.seeks.try_iter().collect());
    assert_eq!(changes.len(), 4);
    let latest = &changes[3];
    assert_eq!(latest.from, secs(11));
    assert_eq!(
        latest.effects,
        Effects {
            speed: 1.38,
            pitch: Some(-12.0),
            reverb: 1.0
        }
    );
    (latest.report)(Report::Ready {
        duration: Some(secs(60)),
    });
    rig.report(0, Report::Ended);
    assert_eq!(rig.sessions(), 1);
    assert_eq!(rig.state().status, Status::Paused);
    assert_eq!(rig.state().anchor.position, secs(11));
    rig.send(Action::Play);
    assert_eq!(rig.state().anchor.rate, 1.38);
    rig.send(Action::Stop);
    rig.send(Action::SetPitch(None));
    rig.send(Action::SetSpeed(0.0));
    assert_eq!(rig.state().status, Status::Idle);
    assert_eq!(rig.state().effects.pitch, None);
    assert_eq!(rig.state().effects.speed, Effects::MIN_SPEED);
}
