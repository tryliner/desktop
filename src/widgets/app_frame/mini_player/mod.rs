mod speed;
mod surface;
mod timeline;
mod track;
pub(crate) mod transport;
mod volume;

use std::rc::Rc;

use gpui::{App, IntoElement, RenderOnce, Window};

use crate::shared::ui::PageContext;

pub(crate) use speed::SpeedSettings;
pub(crate) use track::TrackDisplay;
pub(crate) use transport::{Command, Extras, Transport};

pub(super) const HEIGHT: f32 = 66.;

#[allow(dead_code, reason = "No native playback controller on this branch")]
#[derive(Clone, Copy)]
pub(crate) enum Action {
  Transport(Command),
  Seek(u64),
  Gain(f32),
  Speed(SpeedSettings),
  Like,
  Queue(super::queue::Command),
}

pub(crate) type Dispatch = Rc<dyn Fn(Action, &mut App)>;

/// A view of a non-idle current track. The player owns transport state.
#[derive(Clone)]
pub(crate) struct Snapshot {
  pub(crate) track: TrackDisplay,
  pub(crate) transport: Transport,
  pub(crate) extras: Extras,
  pub(crate) position_ms: u64,
  pub(crate) duration_ms: u64,
  pub(crate) gain: f32,
  pub(crate) speed: SpeedSettings,
  pub(crate) liked: bool,
  pub(crate) can_seek: bool,
  pub(crate) can_adjust_gain: bool,
  pub(crate) can_like: bool,
  pub(crate) dispatch: Option<Dispatch>,
}

#[derive(IntoElement)]
pub(super) struct MiniPlayer {
  pub snapshot: Snapshot,
  pub queue: gpui::WeakEntity<super::AppFrame>,
  pub queue_open: bool,
  pub page: PageContext,
}

impl RenderOnce for MiniPlayer {
  fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
    let mut model = self.snapshot;
    if model.dispatch.is_none() {
      model.transport = Transport {
        playing: model.transport.playing,
        loading: model.transport.loading,
        shuffle: model.transport.shuffle,
        repeat: model.transport.repeat,
        ..Transport::default()
      };
      model.extras = Extras {
        equalizer_active: model.extras.equalizer_active,
        speed_active: model.extras.speed_active,
        equalizer_override: model.extras.equalizer_override,
        speed_override: model.extras.speed_override,
        ..Extras::default()
      };
    }
    let button = (!model.track.local).then(|| {
      let like = callback(&model.dispatch, model.can_like, |()| Action::Like);
      track::like_button(
        model.liked,
        self.page,
        like.map(|action| Rc::new(move |cx: &mut App| action((), cx)) as _),
      )
    });
    let open = model
      .dispatch
      .clone()
      .filter(|_| model.extras.can_open_player)
      .map(|dispatch| {
        let open: track::OpenPlayer =
          Rc::new(move |_, cx| dispatch(Action::Transport(Command::OpenPlayer), cx));
        open
      });
    let leading = if open.is_some() {
      track::render_with_open(&model.track, self.page.appearance, open, button)
    } else {
      track::render_track(&model.track, self.page.appearance, button)
    };
    let center = transport::row(
      model.transport,
      self.page,
      transport_callback(model.dispatch.clone()),
      window,
      cx,
    );
    let time = timeline::render(
      model.position_ms,
      model.duration_ms,
      self.page,
      callback(&model.dispatch, model.can_seek, Action::Seek),
      window,
      cx,
    );
    let volume = volume::render(
      model.gain,
      self.page,
      callback(&model.dispatch, model.can_adjust_gain, Action::Gain),
      window,
      cx,
    );
    let popup = speed::Popup::new(
      model.speed,
      self.page,
      callback(
        &model.dispatch,
        model.extras.can_change_speed,
        Action::Speed,
      ),
      window,
      cx,
    );
    model.extras.speed_active |= popup.open();
    model.extras.speed_override |= model.speed.saved;
    let trailing = transport::trailing(
      model.extras,
      self.page,
      volume.into_any_element(),
      self.queue_open,
      popup,
      move |command, _, cx| {
        if command == Command::Queue {
          super::queue::toggle(&self.queue, cx);
        } else if let Some(dispatch) = &model.dispatch {
          dispatch(Action::Transport(command), cx);
        }
      },
    );
    surface::surface(
      self.page,
      leading.into_any_element(),
      center.into_any_element(),
      time.into_any_element(),
      trailing.into_any_element(),
    )
  }
}

type Callback<T> = Rc<dyn Fn(T, &mut App)>;

fn callback<T: 'static>(
  dispatch: &Option<Dispatch>,
  enabled: bool,
  action: fn(T) -> Action,
) -> Option<Callback<T>> {
  dispatch.clone().filter(|_| enabled).map(|dispatch| {
    let call: Callback<T> = Rc::new(move |value, cx| dispatch(action(value), cx));
    call
  })
}

fn transport_callback(dispatch: Option<Dispatch>) -> impl Fn(Command, &mut Window, &mut App) {
  move |command, _window, cx| {
    if let Some(dispatch) = &dispatch {
      dispatch(Action::Transport(command), cx);
    }
  }
}

#[cfg(test)]
pub(super) fn fixture(
  artwork: std::sync::Arc<gpui::RenderImage>,
  playing: bool,
  loading: bool,
  dispatch: impl Fn(Action, &mut App) + 'static,
) -> Snapshot {
  Snapshot {
    track: TrackDisplay {
      title: "Test Signal".into(),
      artists: "Liner Fixtures".into(),
      artwork: Some(artwork.into()),
      artist_artwork: None,
      explicit: false,
      local: true,
    },
    transport: Transport {
      playing,
      loading,
      can_play: true,
      can_skip_previous: true,
      can_skip_next: true,
      can_shuffle: true,
      can_repeat: true,
      ..Transport::default()
    },
    extras: Extras {
      can_equalize: true,
      can_change_speed: true,
      can_open_queue: true,
      can_open_player: true,
      ..Extras::default()
    },
    position_ms: 40_000,
    duration_ms: 180_000,
    gain: 0.6,
    speed: SpeedSettings::default(),
    liked: false,
    can_seek: true,
    can_adjust_gain: true,
    can_like: false,
    dispatch: Some(Rc::new(dispatch)),
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn fixture_snapshot_is_local_and_tracks_capabilities_separately() {
    let image = std::sync::Arc::new(gpui::RenderImage::new([image::Frame::new(
      image::RgbaImage::new(1, 1),
    )]));
    let state = fixture(image, false, false, |_, _| {});
    assert!(state.track.local);
    assert!(!state.transport.playing);
    assert_eq!((state.position_ms, state.duration_ms), (40_000, 180_000));
    assert!(callback(&state.dispatch, state.can_seek, Action::Seek).is_some());
    assert!(callback(&None, true, Action::Seek).is_none());
    assert!(callback(&state.dispatch, false, Action::Seek).is_none());
  }
}
