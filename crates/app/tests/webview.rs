#![cfg(any(windows, target_os = "linux"))]

use std::process::Command;
use std::time::{Duration, Instant};

/// Exercise the compiled application and platform webview. Only a successful sequence
/// in the fixture sends the final native close command.
#[test]
#[ignore = "requires a desktop and the platform webview runtime"]
fn webview_round_trip() {
    run("tests/webview", "bridge");
}

#[test]
#[ignore = "requires a desktop and a copy of dist with the controls probe"]
fn production_window_controls() {
    run("tests/dist-smoke", "react");
}

fn run(ui: &str, name: &str) {
    let dir = std::env::temp_dir().join(format!("liner-{name}-{}", std::process::id()));
    let mut child = Command::new(env!("CARGO_BIN_EXE_liner"))
        .env("LOCALAPPDATA", &dir)
        .env("XDG_DATA_HOME", &dir)
        .args(["--ui", ui])
        .spawn()
        .unwrap();
    let start = Instant::now();
    loop {
        if let Some(status) = child.try_wait().unwrap() {
            let _ = std::fs::remove_dir_all(&dir);
            assert!(status.success(), "window exited with {status}");
            return;
        }
        if start.elapsed() > Duration::from_secs(45) {
            let _ = child.kill();
            let _ = child.wait();
            let _ = std::fs::remove_dir_all(&dir);
            panic!("Webview never completed the {name} checks");
        }
        std::thread::sleep(Duration::from_millis(100));
    }
}
