mod motion;
mod settings;

use std::{path::PathBuf, process::ExitCode};

use gpui::{
    AnimationExt, App, Bounds, Context, Render, SharedString, SpringAnimation, TitlebarOptions,
    Window, WindowBounds, WindowOptions, div, prelude::*, px, rgb, size,
};
use liner_core::{Action, AudioEngine, Player, State, Status, Track, source::Files};
use settings::{Settings, Strings};

struct Liner {
    player: Player,
    state: Option<State>,
    settings: Settings,
    strings: Strings,
    settings_path: Option<PathBuf>,
    settings_error: bool,
}

impl Liner {
    fn new(tracks: Vec<Track>, cx: &mut Context<Self>) -> Self {
        let path = settings::path();
        let loaded = path.as_deref().map(Settings::load).transpose();
        let settings_error = loaded.is_err();
        let settings = loaded.ok().flatten().unwrap_or_default();
        let strings = Strings::new(&settings.locale);

        let player = Player::spawn(AudioEngine::new(Files));
        player.send(Action::SetVolume(f32::from(settings.volume) / 100.));
        if !tracks.is_empty() {
            player.send(Action::SetQueue { tracks, start: 0 });
        }

        let states = player.subscribe();
        let (send, receive) = async_channel::bounded(1);
        std::thread::spawn(move || {
            for state in states {
                if send.send_blocking(state).is_err() {
                    break;
                }
            }
        });
        cx.spawn(async move |view, cx| {
            while let Ok(state) = receive.recv().await {
                if view
                    .update(cx, |view, cx| {
                        view.state = Some(state);
                        cx.notify();
                    })
                    .is_err()
                {
                    break;
                }
            }
        })
        .detach();

        Self {
            player,
            state: None,
            settings,
            strings,
            settings_path: path.filter(|_| !settings_error),
            settings_error,
        }
    }

    fn save(&mut self, cx: &mut Context<Self>) {
        self.settings_error = self
            .settings_path
            .as_deref()
            .is_none_or(|path| self.settings.save(path).is_err());
        cx.notify();
    }

    fn volume(&mut self, delta: i16, cx: &mut Context<Self>) {
        self.settings.volume = (i16::from(self.settings.volume) + delta).clamp(0, 100) as u8;
        self.player
            .send(Action::SetVolume(f32::from(self.settings.volume) / 100.));
        self.save(cx);
    }
}

fn button(
    key: &'static str,
    text: impl Into<SharedString>,
    light: bool,
) -> gpui::Stateful<gpui::Div> {
    div()
        .id(key)
        .px_3()
        .py_2()
        .rounded_md()
        .cursor_pointer()
        .bg(rgb(if light { 0xe9e9ee } else { 0x292a30 }))
        .hover(move |style| style.bg(rgb(if light { 0xdcdce4 } else { 0x363840 })))
        .child(text.into())
}

impl Render for Liner {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let light = self.settings.light;
        let label = |key| self.strings.get(key);
        let state = self.state.as_ref();
        let track = state.and_then(|s| s.track.as_ref());
        let title = track
            .map(|t| t.title.clone())
            .unwrap_or_else(|| label("/player/nothing_playing"));
        let error = state.and_then(|s| s.error.clone());
        let volume = f32::from(self.settings.volume);
        let play_label =
            if state.is_some_and(|s| matches!(s.status, Status::Playing | Status::Buffering)) {
                label("/settings/notifications/playback_action")
            } else {
                label("/artist/play")
            };

        div()
            .size_full()
            .flex()
            .flex_col()
            .p_6()
            .gap_4()
            .bg(rgb(if light { 0xf8f8fb } else { 0x16171b }))
            .text_color(rgb(if light { 0x17181c } else { 0xeeeeef }))
            .child(div().text_xl().child(label("/settings/title")))
            .child(
                div()
                    .flex()
                    .gap_2()
                    .flex_wrap()
                    .child(
                        button(
                            "theme",
                            label(if light {
                                "/settings/theme/light"
                            } else {
                                "/settings/theme/dark"
                            }),
                            light,
                        )
                        .on_click(cx.listener(|view, _, _, cx| {
                            view.settings.light = !view.settings.light;
                            view.save(cx);
                        })),
                    )
                    .child(
                        button(
                            "locale",
                            format!(
                                "{} · {}",
                                label("/settings/language/label"),
                                self.settings.locale
                            ),
                            light,
                        )
                        .on_click(cx.listener(|view, _, _, cx| {
                            view.settings.next_locale();
                            view.strings = Strings::new(&view.settings.locale);
                            view.save(cx);
                        })),
                    ),
            )
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap_2()
                    .child(div().child(format!(
                        "{} · {}%",
                        label("/player/volume"),
                        self.settings.volume
                    )))
                    .child(
                        button("quieter", "−", light)
                            .on_click(cx.listener(|view, _, _, cx| view.volume(-5, cx))),
                    )
                    .child(
                        button("louder", "+", light)
                            .on_click(cx.listener(|view, _, _, cx| view.volume(5, cx))),
                    ),
            )
            .child(
                div()
                    .w(px(200.))
                    .h(px(4.))
                    .bg(rgb(if light { 0xdcdce4 } else { 0x292a30 }))
                    .child(div().h_full().bg(rgb(0x8580ec)).with_spring(
                        "volume-track",
                        SpringAnimation::new(motion::CONTROL).to(px(volume * 2.)),
                        |bar, width| bar.w(width.max(px(0.)).min(px(200.))),
                    )),
            )
            .when(self.settings_error, |root| {
                root.child(label("/common/error_something_wrong"))
            })
            .child(div().flex_1().min_h_0())
            .child(div().text_xl().child(title))
            .when_some(error, |root, error| root.child(error))
            .when(track.is_some(), |root| {
                root.child(
                    div()
                        .flex()
                        .gap_2()
                        .flex_wrap()
                        .child(
                            button("previous", label("/player/previous"), light).on_click(
                                cx.listener(|view, _, _, _| view.player.send(Action::Previous)),
                            ),
                        )
                        .child(button("play", play_label, light).on_click(
                            cx.listener(|view, _, _, _| view.player.send(Action::TogglePlay)),
                        ))
                        .child(
                            button("next", label("/player/next"), light).on_click(
                                cx.listener(|view, _, _, _| view.player.send(Action::Next)),
                            ),
                        ),
                )
            })
    }
}

fn main() -> ExitCode {
    let tracks: Vec<_> = std::env::args_os()
        .skip(1)
        .map(|arg| {
            let path = PathBuf::from(arg);
            Track {
                id: path.to_string_lossy().into_owned(),
                title: path
                    .file_name()
                    .unwrap_or(path.as_os_str())
                    .to_string_lossy()
                    .into_owned(),
            }
        })
        .collect();
    let exit = std::rc::Rc::new(std::cell::Cell::new(ExitCode::FAILURE));
    let outcome = exit.clone();
    gpui_platform::application()
        .with_quit_mode(gpui::QuitMode::LastWindowClosed)
        .run(move |cx: &mut App| {
            let bounds = Bounds::centered(None, size(px(1000.), px(680.)), cx);
            let open = cx.open_window(
                WindowOptions {
                    window_bounds: Some(WindowBounds::Windowed(bounds)),
                    window_min_size: Some(size(px(420.), px(360.))),
                    titlebar: Some(TitlebarOptions {
                        title: Some("Liner".into()),
                        ..Default::default()
                    }),
                    ..Default::default()
                },
                |_, cx| cx.new(|cx| Liner::new(tracks, cx)),
            );
            cx.spawn(async move |cx| match open.await {
                Ok(_) => {
                    outcome.set(ExitCode::SUCCESS);
                    cx.update(|cx| cx.activate(true));
                }
                Err(error) => {
                    eprintln!("{error:#}");
                    cx.update(|cx| cx.quit());
                }
            })
            .detach();
        });
    exit.get()
}
