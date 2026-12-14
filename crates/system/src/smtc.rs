//! Windows System Media Transport Controls for the native player.
use std::time::{Duration, Instant};

use liner_core::{Action, Remote, State, Status};
use windows::Foundation::{TimeSpan, TypedEventHandler};
use windows::Media::{
    MediaPlaybackStatus, MediaPlaybackType, PlaybackPositionChangeRequestedEventArgs,
    PlaybackRateChangeRequestedEventArgs, SystemMediaTransportControls as Controls,
    SystemMediaTransportControlsButton as Button,
    SystemMediaTransportControlsButtonPressedEventArgs,
    SystemMediaTransportControlsTimelineProperties as Timeline,
};
use windows::Win32::Foundation::HWND;
use windows::Win32::System::WinRT::{
    ISystemMediaTransportControlsInterop, RO_INIT_MULTITHREADED, RoInitialize, RoUninitialize,
};
use windows::core::{HSTRING, Result, factory};

/// Called on the WebView2 UI thread while the native window is alive.
pub fn attach(hwnd: isize, remote: Remote) {
    if let Err(error) = connect(hwnd, remote) {
        eprintln!("Windows media controls unavailable: {error}");
    }
}

fn connect(hwnd: isize, remote: Remote) -> Result<()> {
    let interop = factory::<Controls, ISystemMediaTransportControlsInterop>()?;
    // SAFETY: Tao supplied the current top-level HWND. GetForWindow returns
    // an agile WinRT interface and the worker never retains the raw handle.
    let controls: Controls = unsafe { interop.GetForWindow(HWND(hwnd as *mut _))? };
    std::thread::spawn(move || {
        // SAFETY: this dedicated thread owns its WinRT apartment and balances
        // every successful initialization after dropping the session.
        unsafe {
            if let Err(error) = RoInitialize(RO_INIT_MULTITHREADED) {
                eprintln!("WinRT unavailable: {error}");
                return;
            }
        }
        if let Err(error) = run(controls, remote) {
            eprintln!("Windows media controls stopped: {error}");
        }
        // SAFETY: RoInitialize succeeded on this thread.
        unsafe { RoUninitialize() };
    });
    Ok(())
}

fn button_action(button: Button) -> Option<Action> {
    Some(match button {
        Button::Play => Action::Play,
        Button::Pause => Action::Pause,
        Button::Stop => Action::Stop,
        Button::Next => Action::Next,
        Button::Previous => Action::Previous,
        _ => return None,
    })
}

fn ticks(time: Duration) -> TimeSpan {
    TimeSpan {
        Duration: (time.as_nanos() / 100).try_into().unwrap_or(i64::MAX),
    }
}

fn publish(controls: &Controls, state: &State, changed: bool) -> Result<()> {
    let Some(track) = &state.track else {
        controls.SetPlaybackStatus(MediaPlaybackStatus::Closed)?;
        controls.SetIsEnabled(false)?;
        return controls.DisplayUpdater()?.ClearAll();
    };
    if changed {
        let display = controls.DisplayUpdater()?;
        display.SetType(MediaPlaybackType::Music)?;
        display
            .MusicProperties()?
            .SetTitle(&HSTRING::from(&track.title))?;
        display.Update()?;
    }
    controls.SetIsEnabled(true)?;
    controls.SetIsNextEnabled(state.can_next)?;
    controls.SetPlaybackStatus(match state.status {
        Status::Playing => MediaPlaybackStatus::Playing,
        Status::Loading | Status::Buffering => MediaPlaybackStatus::Changing,
        Status::Paused => MediaPlaybackStatus::Paused,
        Status::Idle | Status::Failed => MediaPlaybackStatus::Stopped,
    })?;
    controls.SetPlaybackRate(state.effects.speed)?;
    let end = state.duration.unwrap_or_default();
    let position = state.anchor.position_at(Instant::now()).min(end);
    let time = Timeline::new()?;
    time.SetStartTime(ticks(Duration::ZERO))?;
    time.SetMinSeekTime(ticks(Duration::ZERO))?;
    time.SetEndTime(ticks(end))?;
    time.SetMaxSeekTime(ticks(end))?;
    time.SetPosition(ticks(position))?;
    controls.UpdateTimelineProperties(&time)
}

fn run(controls: Controls, remote: Remote) -> Result<()> {
    controls.SetIsPlayEnabled(true)?;
    controls.SetIsPauseEnabled(true)?;
    controls.SetIsStopEnabled(true)?;
    controls.SetIsPreviousEnabled(true)?;
    let states = remote.subscribe();
    let buttons = remote.clone();
    let button = controls.ButtonPressed(&TypedEventHandler::<
        Controls,
        SystemMediaTransportControlsButtonPressedEventArgs,
    >::new(move |_, args| {
        if let Some(action) = button_action(args.ok()?.Button()?) {
            buttons.send(action);
        }
        Ok(())
    }))?;
    let seek = remote.clone();
    let position = controls.PlaybackPositionChangeRequested(&TypedEventHandler::<
        Controls,
        PlaybackPositionChangeRequestedEventArgs,
    >::new(move |_, args| {
        let ticks = args.ok()?.RequestedPlaybackPosition()?.Duration;
        if let Ok(value) = u64::try_from(ticks) {
            seek.send(Action::Seek(Duration::from_micros(value / 10)));
        }
        Ok(())
    }))?;
    let rate = controls.PlaybackRateChangeRequested(&TypedEventHandler::<
        Controls,
        PlaybackRateChangeRequestedEventArgs,
    >::new(move |_, args| {
        remote.send(Action::SetSpeed(args.ok()?.RequestedPlaybackRate()?));
        Ok(())
    }))?;
    let mut load = None;
    for state in states {
        if let Err(error) = publish(&controls, &state, load != Some(state.load_id)) {
            eprintln!("Windows media state unavailable: {error}");
        } else {
            load = Some(state.load_id);
        }
    }
    let _ = controls.RemoveButtonPressed(button);
    let _ = controls.RemovePlaybackPositionChangeRequested(position);
    let _ = controls.RemovePlaybackRateChangeRequested(rate);
    controls.SetIsEnabled(false)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn windows_buttons_and_timeline_use_native_player_units() {
        assert!(matches!(
            button_action(Button::Previous),
            Some(Action::Previous)
        ));
        assert!(matches!(button_action(Button::Play), Some(Action::Play)));
        assert!(button_action(Button::Record).is_none());
        assert_eq!(ticks(Duration::from_millis(1234)).Duration, 12_340_000);
    }
}
