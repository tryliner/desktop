//! Exercise the real decoder, converter and audio callback with in-memory WAVs.
//! The test drives the device clock by requesting a known number of samples.
use super::*;
use crate::output::Renderer;
use crate::source::Input;
use std::io::{self, Cursor};

const RATE: u32 = 8000;
const TIMEOUT: Duration = Duration::from_secs(3);

struct Waves(u32);

impl Source for Waves {
    fn open(&self, track: &Track) -> io::Result<Input> {
        let value: i16 = track.id.parse().map_err(|_| io::ErrorKind::NotFound)?;
        let mut wav = b"RIFF".to_vec();
        wav.extend((36 + self.0 * 2).to_le_bytes());
        wav.extend(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
        wav.extend(self.0.to_le_bytes());
        wav.extend((self.0 * 2).to_le_bytes());
        wav.extend(b"\x02\0\x10\0data");
        wav.extend((self.0 * 2).to_le_bytes());
        for i in 0..self.0 {
            wav.extend(value.wrapping_add(i as i16).to_le_bytes());
        }
        Ok(Input {
            media: Box::new(Cursor::new(wav)),
            extension: Some("wav".into()),
        })
    }
}

fn request(ids: &[&str], from: Duration) -> (Playback, Receiver<Report>) {
    let (tx, rx) = mpsc::channel();
    let queue = ids
        .iter()
        .map(|id| Track {
            id: id.to_string(),
            title: String::new(),
        })
        .collect();
    (
        Playback {
            queue,
            output_id: None,
            effects: Effects::default(),
            index: 0,
            from,
            report: Box::new(move |report| {
                let _ = tx.send(report);
            }),
        },
        rx,
    )
}

fn start(
    playback: Playback,
    controls: Arc<Controls>,
) -> (Renderer, Sender<Playback>, thread::JoinHandle<()>) {
    let (tx, rx) = mpsc::channel();
    let (seeks, commands) = mpsc::channel();
    let worker = thread::spawn(move || {
        run(
            Arc::new(Waves(RATE)),
            playback,
            controls,
            commands,
            |rate, controls, _| {
                let (output, renderer) = Output::buffer(Spec { rate, channels: 1 }, controls);
                tx.send(renderer).unwrap();
                Ok((output, ()))
            },
        );
    });
    (rx.recv_timeout(TIMEOUT).unwrap(), seeks, worker)
}

fn wait_for(mut condition: impl FnMut() -> bool) {
    let now = Instant::now();
    while !condition() {
        assert!(now.elapsed() < TIMEOUT);
        thread::sleep(Duration::from_millis(1));
    }
}

fn event(reports: &Receiver<Report>) -> Report {
    let until = Instant::now() + TIMEOUT;
    loop {
        match reports
            .recv_timeout(until.saturating_duration_since(Instant::now()))
            .unwrap()
        {
            Report::Progress { .. } => {}
            other => return other,
        }
    }
}

#[test]
fn gapless_samples_and_reports_follow_the_audible_boundary() {
    let (playback, reports) = request(&["100", "10000", "-9000"], Duration::ZERO);
    let (mut device, seeks, worker) = start(playback, Arc::new(Controls::new(false, 1.0)));
    assert!(matches!(event(&reports), Report::Ready { .. }));
    wait_for(|| device.buffered() == 16000);
    assert!(
        !reports
            .try_iter()
            .any(|r| matches!(r, Report::Advanced { .. }))
    );

    let mut samples = [0i16; 8400];
    device.render(&mut samples, Duration::from_millis(25));
    assert_eq!(&samples[7998..8002], &[8098, 8099, 10000, 10001]);
    let Report::Advanced { duration, position } = event(&reports) else {
        panic!()
    };
    assert_eq!(duration, Some(Duration::from_secs(1)));
    assert_eq!(position, Duration::from_millis(25));

    wait_for(|| device.buffered() == 15600);
    let mut tail = [0i16; 15600];
    device.render(&mut tail, Duration::ZERO);
    assert_eq!(&tail[7598..7602], &[17998, 17999, -9000, -8999]);
    assert!(matches!(event(&reports), Report::Advanced { .. }));
    assert!(matches!(event(&reports), Report::Ended));
    drop(seeks);
    worker.join().unwrap();
}

#[test]
fn paused_seek_discards_buffered_audio_without_reopening_the_device() {
    let controls = Arc::new(Controls::new(true, 1.0));
    let (playback, reports) = request(&["100", "10000"], Duration::ZERO);
    let (mut device, seeks, worker) = start(playback, controls.clone());
    assert!(matches!(event(&reports), Report::Ready { .. }));
    wait_for(|| device.buffered() == 16000);
    let (seek, reports) = request(&["100", "10000"], Duration::from_millis(500));
    seeks.send(seek).unwrap();
    let mut samples = [1i16; 2];
    wait_for(|| {
        device.render(&mut samples, Duration::ZERO);
        assert_eq!(samples, [0, 0]);
        reports
            .try_iter()
            .any(|r| matches!(r, Report::Ready { .. }))
    });
    wait_for(|| device.buffered() == 12000);
    controls.set_paused(false);
    device.render(&mut samples, Duration::ZERO);
    assert_eq!(samples, [4100, 4101]);
    controls.stop();
    drop(seeks);
    worker.join().unwrap();
}

#[test]
fn failed_preparation_does_not_cut_off_the_playing_track() {
    let (playback, reports) = request(&["100", "missing"], Duration::ZERO);
    let (mut device, seeks, worker) = start(playback, Arc::new(Controls::new(false, 1.0)));
    assert!(matches!(event(&reports), Report::Ready { .. }));
    wait_for(|| device.buffered() == 8000);
    let mut samples = [0i16; 8000];
    device.render(&mut samples, Duration::ZERO);
    assert_eq!(samples[7999], 8099);
    assert!(matches!(event(&reports), Report::Ended));
    drop(seeks);
    worker.join().unwrap();
}

#[test]
fn device_loss_reports_the_audible_track_and_latency_adjusted_position() {
    let (playback, reports) = request(&["100", "10000"], Duration::ZERO);
    let (mut device, seeks, worker) = start(playback, Arc::new(Controls::new(false, 1.0)));
    assert!(matches!(event(&reports), Report::Ready { .. }));
    wait_for(|| device.buffered() == 16000);
    device.signal(cpal::ErrorKind::DeviceChanged);
    device.render(&mut [0i16; 10400], Duration::from_millis(50));
    device.signal(cpal::ErrorKind::DeviceNotAvailable);
    assert!(matches!(event(&reports), Report::Advanced { .. }));
    let Report::DeviceLost { position, .. } = event(&reports) else {
        panic!()
    };
    assert_eq!(position, Duration::from_millis(250));
    drop(seeks);
    worker.join().unwrap();
}

#[test]
fn rates_apply_after_latency_and_keep_boundaries_inside_reverb_blocks() {
    for pitch in [None, Some(0.0)] {
        let (mut playback, reports) = request(&["100", "10000"], Duration::from_millis(250));
        playback.effects = Effects {
            speed: 2.0,
            pitch,
            reverb: 0.35,
        };
        let (mut device, seeks, worker) = start(playback, Arc::new(Controls::new(false, 1.0)));
        assert!(matches!(event(&reports), Report::Ready { .. }));
        wait_for(|| device.buffered() == 7000);
        device.render(&mut [0i16; 3400], Duration::from_millis(25));
        let Report::Advanced { position, .. } = event(&reports) else {
            panic!()
        };
        assert_eq!(position, Duration::from_millis(50));
        device.render(&mut [0i16; 3600], Duration::ZERO);
        assert!(matches!(event(&reports), Report::Ended));
        drop(seeks);
        worker.join().unwrap();
    }
}

#[test]
fn accurate_seek_starts_on_the_requested_frame_at_cd_and_studio_rates() {
    let track = Track {
        id: "0".into(),
        title: String::new(),
    };
    for rate in [44100, 48000, 96000] {
        let start = Duration::from_millis(123);
        let prepared = Prepared::open(&Waves(rate), &track, start)
            .unwrap()
            .unwrap();
        let frame = rate * 123 / 1000;
        assert_eq!(prepared.decoded[0] * 32768.0, frame as f32, "{rate} Hz");
    }
}
