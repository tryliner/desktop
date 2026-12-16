//! Exercise the real decoder and the bounded PCM callback path without a device.

use std::io::Write;

use super::{decode::Decoder, output::buffered};

fn wav(frames: &[[i16; 2]]) -> Vec<u8> {
  let payload = frames.len() as u32 * 4;
  let mut out = Vec::new();
  out.extend(b"RIFF");
  out.extend((36 + payload).to_le_bytes());
  out.extend(b"WAVEfmt ");
  out.extend(16_u32.to_le_bytes());
  out.extend(1_u16.to_le_bytes()); // signed PCM
  out.extend(2_u16.to_le_bytes());
  out.extend(48_000_u32.to_le_bytes());
  out.extend(192_000_u32.to_le_bytes());
  out.extend(4_u16.to_le_bytes());
  out.extend(16_u16.to_le_bytes());
  out.extend(b"data");
  out.extend(payload.to_le_bytes());
  for frame in frames {
    for sample in frame {
      out.extend(sample.to_le_bytes());
    }
  }
  out
}

fn temp_audio(bytes: &[u8]) -> tempfile::NamedTempFile {
  let mut file = tempfile::Builder::new().suffix(".wav").tempfile().unwrap();
  file.write_all(bytes).unwrap();
  file
}

#[test]
fn decode_to_callback_keeps_channel_order_and_drains_exactly_once() {
  let frames = [
    [16_384, -8_192],
    [-4_096, 8_192],
    [0, -16_384],
    [1_024, -32_768],
    [8_192, 16_384],
    [-32_768, 4_096],
    [2_048, 512],
  ];
  let file = temp_audio(&wav(&frames));
  let mut decoder = Decoder::open(file.path()).unwrap();
  let format = decoder.format();
  assert_eq!(format, (48_000, 2));
  let (mut writer, mut reader) = buffered(format, 2).unwrap();

  let mut played = Vec::new();
  let mut callback = [f32::NAN; 6];
  assert_eq!(reader.render(&mut callback), 0);
  assert_eq!(callback, [0.; 6]);

  let mut saw_backpressure = false;
  while let Some(chunk) = decoder.next_chunk().unwrap() {
    assert_eq!(chunk.len() % 2, 0);
    let mut remaining = chunk.as_slice();
    while !remaining.is_empty() {
      let count = writer.write_interleaved(remaining).unwrap();
      assert_eq!(count % 2, 0);
      assert!(count <= remaining.len());
      remaining = &remaining[count..];
      if !remaining.is_empty() {
        saw_backpressure = true;
        assert_eq!(writer.write_interleaved(remaining).unwrap(), 0);
      }
      callback.fill(f32::NAN);
      let count = reader.render(&mut callback);
      assert!(count > 0 && count <= callback.len());
      assert_eq!(count % 2, 0);
      played.extend_from_slice(&callback[..count]);
      assert!(callback[count..].iter().all(|sample| *sample == 0.));
    }
  }
  assert!(saw_backpressure);
  assert!(decoder.next_chunk().unwrap().is_none());
  callback.fill(f32::NAN);
  assert_eq!(reader.render(&mut callback), 0);
  assert_eq!(callback, [0.; 6]);
  let expected: Vec<_> = frames
    .iter()
    .flatten()
    .map(|n| f32::from(*n) / 32_768.)
    .collect();
  assert_eq!(played, expected);
}

#[test]
fn rejected_inputs_and_partial_frames_do_not_play() {
  let file = temp_audio(b"not audio");
  assert!(Decoder::open(file.path()).is_err());
  let (mut writer, mut reader) = buffered((48_000, 2), 2).unwrap();
  assert!(writer.write_interleaved(&[0.75]).is_err());
  let mut out = [f32::NAN; 2];
  assert_eq!(reader.render(&mut out), 0);
  assert_eq!(out, [0.; 2]);
}

#[test]
fn audio_file_pump_holds_unwritten_frames_across_backpressure() {
  use super::{AudioFile, PumpStatus};

  let frames: Vec<_> = (0_i16..23).map(|i| [i * 1_000, -i * 500]).collect();
  let file = temp_audio(&wav(&frames));
  let format = (48_000, 2);
  let mut source = AudioFile::open(file.path(), format).unwrap();
  let (mut writer, mut reader) = buffered(format, 2).unwrap();

  let mut saw_backpressure = false;
  let mut pcm = Vec::new();
  for _ in 0..128 {
    let status = source.pump(&mut writer).unwrap();
    if matches!(status, PumpStatus::Progress) {
      continue;
    }
    if matches!(status, PumpStatus::Backpressure) {
      saw_backpressure = true;
      assert!(matches!(
        source.pump(&mut writer).unwrap(),
        PumpStatus::Backpressure
      ));
    }
    let mut block = [f32::NAN; 6];
    let count = reader.render(&mut block);
    pcm.extend_from_slice(&block[..count]);
    assert!(block[count..].iter().all(|value| *value == 0.));
    if matches!(status, PumpStatus::Finished) {
      assert!(saw_backpressure);
      let expected: Vec<_> = frames
        .iter()
        .flatten()
        .map(|n| f32::from(*n) / 32_768.)
        .collect();
      assert_eq!(pcm, expected);
      assert_eq!(reader.render(&mut block), 0);
      assert_eq!(block, [0.; 6]);
      return;
    }
  }
  panic!("audio pump did not reach EOF");
}
