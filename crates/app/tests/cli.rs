use std::io::Write;
use std::process::{Command, Stdio};

#[test]
fn failed_track_processes_piped_commands_before_exit() {
    // No audio hardware required. Even when the first load fails immediately,
    // a queued stop must still clear it before the CLI decides its exit code.
    let mut child = Command::new(env!("CARGO_BIN_EXE_liner"))
        .args(["--cli", "missing-track.wav"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    child.stdin.take().unwrap().write_all(b"v 30\nq\n").unwrap();
    let output = child.wait_with_output().unwrap();
    let log = String::from_utf8_lossy(&output.stdout);
    assert!(output.status.success(), "{log}");
    assert!(log.contains("Idle 0:00/? vol 30"), "{log}");
}

#[test]
fn failed_track_without_recovery_exits_with_an_error() {
    let output = Command::new(env!("CARGO_BIN_EXE_liner"))
        .args(["--cli", "missing-track.wav"])
        .output()
        .unwrap();
    let log = String::from_utf8_lossy(&output.stdout);
    assert_eq!(output.status.code(), Some(1), "{log}");
    assert!(
        log.contains("Failed") && log.contains("missing-track.wav"),
        "{log}"
    );
}
