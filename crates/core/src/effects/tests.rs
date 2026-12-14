use super::*;

const SPEC: Spec = Spec {
    rate: 48000,
    channels: 2,
};

fn render(effects: Effects, samples: &[f32]) -> Vec<f32> {
    let mut pipeline = Pipeline::new(SPEC, SPEC, effects).unwrap();
    let mut audio = Vec::new();
    let mut packet = vec![];
    for chunk in samples.chunks(2 * 317) {
        pipeline.process(Some(chunk), &mut packet).unwrap();
        audio.append(&mut packet);
    }
    pipeline.process(None, &mut packet).unwrap();
    audio.append(&mut packet);
    pipeline.finish(&mut packet);
    audio.append(&mut packet);
    audio
}

fn tone(frames: usize) -> Vec<f32> {
    (0..frames)
        .flat_map(|i| {
            let phase = std::f32::consts::TAU * i as f32 / SPEC.rate as f32;
            [(440.0 * phase).sin(), (660.0 * phase).sin()]
        })
        .collect()
}

#[test]
fn bypass_is_bit_exact() {
    let samples = tone(4309);
    assert_eq!(render(Effects::default(), &samples), samples);
    assert_eq!(
        render(
            Effects {
                pitch: Some(0.01),
                reverb: 0.01,
                ..Effects::default()
            },
            &samples
        ),
        samples
    );
}

#[test]
fn speed_and_pitch_produce_the_expected_duration_and_frequencies() {
    let frames = 48017;
    let input = tone(frames);
    for (speed, pitch, ratio) in [
        (2.0, None, 2.0),
        (0.5, None, 0.5),
        (1.37, None, 1.37),
        (2.0, Some(0.0), 1.0),
        (0.5, Some(12.0), 2.0),
        (1.37, Some(-12.0), 0.5),
        (1.0, Some(7.0), 2.0_f64.powf(7.0 / 12.0)),
    ] {
        let output = render(
            Effects {
                speed,
                pitch,
                reverb: 0.0,
            },
            &input,
        );
        let len = (frames as f64 / speed).round() as usize;
        assert_eq!(output.len(), 2 * len);
        assert!(output.iter().all(|sample| sample.is_finite()));
        for (c, hz) in [440.0, 660.0].into_iter().enumerate() {
            // Count positive zero crossings away from the FFT transients.
            let start = len / 4;
            let end = len - start;
            let cycles = (start..end)
                .filter(|i| output[2 * i + c] < 0.0 && output[2 * i + c + 2] >= 0.0)
                .count();
            let frequency = cycles as f64 * f64::from(SPEC.rate) / (end - start) as f64;
            assert!(
                (frequency - hz * ratio).abs() < 5.0,
                "{speed}x pitch {pitch:?}, {hz}Hz became {frequency}Hz"
            );
        }
    }
}

#[test]
fn short_and_exact_blocks_are_flushed_once() {
    for frames in [17, 1024, 1025, 4143] {
        let signal = tone(frames);
        for pitch in [None, Some(0.0)] {
            let audio = render(
                Effects {
                    speed: 0.75,
                    pitch,
                    reverb: 0.0,
                },
                &signal,
            );
            assert_eq!(audio.len(), 2 * (frames as f64 / 0.75).round() as usize);
            assert!(
                audio.iter().any(|x| x.abs() > 0.01),
                "silent {frames} frames, {pitch:?}"
            );
        }
    }
}

#[test]
fn wet_level_and_filter_match_web_audio() {
    // Stereo unit impulse through Chromium's normalized ConvolverNode,
    // highpass (120 Hz, Q 0.7) and 0.35 wet gain in a 48 kHz
    // OfflineAudioContext. Use the same seeded noise in each implementation.
    let reference = [
        (1, 0.00000182079, 0.00000066935),
        (512, -0.0010962844, 0.00024171102),
        (1023, 0.00018421066, 0.0015045655),
        (1024, -0.0012105383, 0.0006177292),
        (1792, -0.0014505472, 0.00023735886),
        (5454, 0.0009358308, -0.001166774),
        (21825, 0.00040678345, 0.00016488614),
        (67200, -0.0001551364, 0.00023455931),
        (120000, -0.00004054709, 0.00002380746),
        (134399, 0.00003705152, -0.00000205005),
    ];
    let mut impulse = vec![0.0; 134400 * 2];
    impulse[..2].fill(1.0);
    let output = render(
        Effects {
            reverb: 0.35,
            ..Effects::default()
        },
        &impulse,
    );
    assert_eq!(output.len(), impulse.len());
    for (i, left, right) in reference {
        assert!((output[2 * i] - left).abs() < 1e-7, "left frame {i}");
        assert!((output[2 * i + 1] - right).abs() < 1e-7, "right frame {i}");
    }
}
