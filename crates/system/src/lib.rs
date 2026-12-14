//! OS integration for the native player.

#[cfg(target_os = "linux")]
mod mpris;

pub fn media_controls(remote: liner_core::Remote) {
    #[cfg(target_os = "linux")]
    std::thread::spawn(move || {
        if let Err(error) = mpris::run(remote) {
            eprintln!("MPRIS unavailable: {error}");
        }
    });
    #[cfg(not(target_os = "linux"))]
    let _ = remote;
}

#[cfg(target_os = "windows")]
mod smtc;
#[cfg(target_os = "windows")]
pub use smtc::attach;
