use std::{
  fs::File,
  io::{self, Read, Write},
  path::PathBuf,
};

use directories::BaseDirs;
use gpui::{
  App, Context, Div, ElementId, Entity, EventEmitter, Focusable, FontWeight, KeyDownEvent,
  MouseButton, ObjectFit, PathPromptOptions, Rgba, Role, Stateful, Subscription, Window,
  WindowAppearance, div, img, prelude::*, px, rgb, rgba, svg,
};
use gpui_base::A11yDisabledExt;
use gpui_base::input::{
  Input, InputAccessibility, InputEditorStyle, InputEvent, InputState, Textarea, TextareaState,
};
use serde::{Deserialize, Serialize};

use crate::shared::{motion::ControlMotion, ui::window_colors};

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum ModuleKind {
  TopTracks,
  TopArtists,
  RecentTracks,
  PinnedPlaylists,
  SavedAlbums,
  NowPlaying,
}

impl ModuleKind {
  const DEFAULT_ORDER: [Self; 6] = [
    Self::NowPlaying,
    Self::TopTracks,
    Self::TopArtists,
    Self::RecentTracks,
    Self::PinnedPlaylists,
    Self::SavedAlbums,
  ];

  pub(super) const fn label(self) -> &'static str {
    match self {
      Self::TopTracks => "Top tracks",
      Self::TopArtists => "Top artists",
      Self::RecentTracks => "Recently played",
      Self::PinnedPlaylists => "Pinned playlists",
      Self::SavedAlbums => "Saved albums",
      Self::NowPlaying => "Now playing",
    }
  }

  pub(super) const fn supports_range(self) -> bool {
    matches!(self, Self::TopTracks | Self::TopArtists)
  }
}

#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum ModuleRange {
  Week,
  #[default]
  Month,
  All,
}

impl ModuleRange {
  pub(super) const fn label(self) -> &'static str {
    match self {
      Self::Week => "This week",
      Self::Month => "This month",
      Self::All => "All time",
    }
  }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub(super) struct ModuleEntry {
  pub(super) kind: ModuleKind,
  pub(super) visible: bool,
  pub(super) range: ModuleRange,
  #[serde(default)]
  column: Option<u8>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub(super) struct ModuleLayout(Vec<ModuleEntry>);

impl Default for ModuleLayout {
  fn default() -> Self {
    Self(
      ModuleKind::DEFAULT_ORDER
        .map(|kind| ModuleEntry {
          kind,
          visible: true,
          range: ModuleRange::default(),
          column: None,
        })
        .to_vec(),
    )
  }
}

impl ModuleLayout {
  pub(super) fn entries(&self) -> &[ModuleEntry] {
    &self.0
  }

  pub(super) fn visible(&self) -> impl Iterator<Item = &ModuleEntry> {
    self.entries().iter().filter(|entry| entry.visible)
  }

  pub(super) fn columns(&self, visible: bool) -> [Vec<&ModuleEntry>; 2] {
    let mut columns = [Vec::new(), Vec::new()];
    for (index, entry) in self
      .0
      .iter()
      .filter(|entry| entry.visible == visible)
      .enumerate()
    {
      let column = entry
        .column
        .filter(|column| *column < 2)
        .map_or(index % 2, usize::from);
      columns[column].push(entry);
    }
    if columns.iter().filter(|column| !column.is_empty()).count() == 1
      && columns.iter().any(|column| column.len() >= 2)
    {
      let entries = columns.into_iter().flatten();
      columns = [Vec::new(), Vec::new()];
      for (index, entry) in entries.enumerate() {
        columns[index % 2].push(entry);
      }
    }
    columns
  }

  fn pin_columns(&mut self) {
    for visibility in [true, false] {
      let layout = self.columns(visibility).map(|column| {
        column
          .into_iter()
          .map(|entry| entry.kind)
          .collect::<Vec<_>>()
      });
      for (column, kinds) in layout.iter().enumerate() {
        for entry in &mut self.0 {
          if kinds.contains(&entry.kind) {
            entry.column = Some(column as u8);
          }
        }
      }
    }
  }

  fn move_to_column(&mut self, kind: ModuleKind, column: usize, visible: bool) {
    if column < 2
      && let Some(index) = self.0.iter().position(|entry| entry.kind == kind)
    {
      self.pin_columns();
      let mut entry = self.0.remove(index);
      entry.visible = visible;
      entry.column = Some(column as u8);
      self.0.push(entry);
    }
  }

  fn move_one(&mut self, kind: ModuleKind, step: isize) {
    let Some(from) = self.0.iter().position(|entry| entry.kind == kind) else {
      return;
    };
    let target = self
      .columns(self.0[from].visible)
      .into_iter()
      .find_map(|column| {
        let row = column.iter().position(|entry| entry.kind == kind)?;
        let new_row = row.checked_add_signed(step)?;
        column.get(new_row).map(|entry| entry.kind)
      });
    if let Some(target) = target
      && let Some(to) = self.0.iter().position(|entry| entry.kind == target)
    {
      self.pin_columns();
      self.0.swap(from, to);
    }
  }

  fn toggle(&mut self, kind: ModuleKind) {
    self.pin_columns();
    if let Some(entry) = self.0.iter_mut().find(|entry| entry.kind == kind) {
      entry.visible = !entry.visible;
    }
  }

  fn set_range(&mut self, kind: ModuleKind, range: ModuleRange) {
    if kind.supports_range()
      && let Some(entry) = self.0.iter_mut().find(|entry| entry.kind == kind)
    {
      entry.range = range;
    }
  }

  fn normalized(&self) -> Self {
    let mut entries: Vec<ModuleEntry> = Vec::new();
    for entry in &self.0 {
      if !entries.iter().any(|existing| existing.kind == entry.kind) {
        let mut entry = entry.clone();
        if !entry.kind.supports_range() {
          entry.range = ModuleRange::default();
        }
        entries.push(entry);
      }
    }
    for kind in ModuleKind::DEFAULT_ORDER {
      if !entries.iter().any(|entry| entry.kind == kind) {
        // A newly introduced section is available to show but doesn't change
        // an existing owner layout without an explicit decision.
        entries.push(ModuleEntry {
          kind,
          visible: false,
          range: ModuleRange::default(),
          column: None,
        });
      }
    }
    Self(entries)
  }
}

#[derive(Clone, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
pub(super) struct Draft {
  pub(super) display_name: String,
  pub(super) username: String,
  pub(super) bio: String,
  pub(super) avatar_url: Option<String>,
  pub(super) layout: ModuleLayout,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(super) enum DraftError {
  DisplayNameEmpty,
  DisplayNameTooLong,
  InvalidUsername,
  BioTooLong,
}

impl std::fmt::Display for DraftError {
  fn fmt(&self, out: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
    out.write_str(match self {
      Self::DisplayNameEmpty => "Enter a display name.",
      Self::DisplayNameTooLong => "Use at most 64 characters for the display name.",
      Self::InvalidUsername => "Use 3–30 letters, numbers or underscores for the username.",
      Self::BioTooLong => "Keep your bio to 300 characters or fewer.",
    })
  }
}

impl Draft {
  pub(super) fn validated(&self) -> Result<Self, DraftError> {
    let display_name = self.display_name.trim();
    if display_name.is_empty() {
      return Err(DraftError::DisplayNameEmpty);
    }
    // Count UTF-16 units, matching the desktop editor's limits.
    if display_name.encode_utf16().count() > 64 {
      return Err(DraftError::DisplayNameTooLong);
    }
    let username = self.username.trim();
    if !(3..=30).contains(&username.len())
      || !username
        .bytes()
        .all(|c| c.is_ascii_alphanumeric() || c == b'_')
    {
      return Err(DraftError::InvalidUsername);
    }
    let bio = self.bio.trim();
    if bio.encode_utf16().count() > 300 {
      return Err(DraftError::BioTooLong);
    }
    Ok(Self {
      display_name: display_name.to_owned(),
      username: username.to_ascii_lowercase(),
      bio: bio.to_owned(),
      avatar_url: self.avatar_url.clone(),
      layout: self.layout.normalized(),
    })
  }
}

/// Explicit device-local owner edits. No account API or publishing happens here.
#[derive(Clone)]
pub(super) struct DraftStore(PathBuf);

impl DraftStore {
  pub(super) fn for_owner(app_id: &str, owner_id: &str) -> io::Result<Self> {
    let valid = |component: &str| {
      !component.is_empty()
        && component.len() <= 100
        && component
          .bytes()
          .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-'))
    };
    if !app_id.split('.').all(valid) || app_id.len() > 100 || !valid(owner_id) {
      return Err(io::Error::new(
        io::ErrorKind::InvalidInput,
        "Invalid profile storage scope",
      ));
    }
    let dirs = BaseDirs::new().ok_or_else(|| io::Error::other("Home folder unavailable"))?;
    Ok(Self(
      dirs
        .config_dir()
        .join(app_id)
        .join("profile-local-v1")
        .join(format!("{owner_id}.json")),
    ))
  }

  pub(super) fn load(&self) -> io::Result<Option<Draft>> {
    let file = match File::open(&self.0) {
      Ok(file) => file,
      Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
      Err(error) => return Err(error),
    };
    let mut bytes = Vec::new();
    file.take(32 * 1024 + 1).read_to_end(&mut bytes)?;
    if bytes.len() > 32 * 1024 {
      return Err(io::Error::new(
        io::ErrorKind::InvalidData,
        "Local profile is too large",
      ));
    }
    let draft: Draft = serde_json::from_slice(&bytes)?;
    draft
      .validated()
      .map(Some)
      .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error.to_string()))
  }

  pub(super) fn save(&self, draft: &Draft) -> io::Result<()> {
    let draft = draft
      .validated()
      .map_err(|error| io::Error::new(io::ErrorKind::InvalidInput, error.to_string()))?;
    let parent = self
      .0
      .parent()
      .ok_or_else(|| io::Error::other("Missing profile storage directory"))?;
    std::fs::create_dir_all(parent)?;
    let bytes = serde_json::to_vec_pretty(&draft)?;
    if bytes.len() > 32 * 1024 {
      return Err(io::Error::new(
        io::ErrorKind::InvalidInput,
        "Local profile is too large",
      ));
    }
    let mut temporary = tempfile::NamedTempFile::new_in(parent)?;
    temporary.write_all(&bytes)?;
    temporary.as_file().sync_all()?;
    temporary.persist(&self.0).map_err(|error| error.error)?;
    Ok(())
  }
}

pub(super) enum EditorEvent {
  Save(Draft),
  Cancel,
}

pub(super) struct ProfileEditor {
  initial: Draft,
  appearance: WindowAppearance,
  layout: ModuleLayout,
  display_name: Entity<InputState>,
  username: Entity<InputState>,
  bio: Entity<TextareaState>,
  avatar: Option<String>,
  avatar_error: Option<String>,
  picking: bool,
  saving: bool,
  _subscriptions: Vec<Subscription>,
}

impl EventEmitter<EditorEvent> for ProfileEditor {}

impl ProfileEditor {
  pub(super) fn new(
    draft: Draft,
    appearance: WindowAppearance,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Self {
    let look = EditorColors::new(appearance);
    let input = |label: &'static str, value: &str, window: &mut Window, cx: &mut Context<Self>| {
      cx.new(|cx| {
        let mut state = InputState::new(window, cx).placeholder(label);
        state.set_accessibility(
          InputAccessibility::new(Some(Role::TextInput)).with_label(Some(label.into())),
        );
        state.set_editor_style(look.input_style());
        state.set_value(value.to_owned(), window, cx);
        state
      })
    };
    let display_name = input("Display name", &draft.display_name, window, cx);
    let username = input("Username", &draft.username, window, cx);
    let bio = cx.new(|cx| {
      let mut state = TextareaState::new(window, cx)
        .rows(3)
        .placeholder("A little about you");
      state.set_accessibility(
        InputAccessibility::new(Some(Role::MultilineTextInput)).with_label(Some("Bio".into())),
      );
      state.set_editor_style(look.input_style());
      state.set_value(draft.bio.clone(), window, cx);
      state
    });
    let _subscriptions = vec![
      cx.subscribe(
        &display_name,
        |view, _, event: &InputEvent, cx| match event {
          InputEvent::PressEnter {
            secondary: false,
            shift: false,
          } => view.save(cx),
          InputEvent::Change | InputEvent::Focus | InputEvent::Blur => cx.notify(),
          _ => (),
        },
      ),
      cx.subscribe(&username, |view, _, event: &InputEvent, cx| match event {
        InputEvent::PressEnter {
          secondary: false,
          shift: false,
        } => view.save(cx),
        InputEvent::Change | InputEvent::Focus | InputEvent::Blur => cx.notify(),
        _ => (),
      }),
      cx.subscribe(&bio, |_, _, event: &InputEvent, cx| {
        if matches!(
          event,
          InputEvent::Change | InputEvent::Focus | InputEvent::Blur
        ) {
          cx.notify();
        }
      }),
    ];
    Self {
      layout: draft.layout.normalized(),
      avatar: draft.avatar_url.clone(),
      avatar_error: None,
      picking: false,
      saving: false,
      initial: draft,
      appearance,
      display_name,
      username,
      bio,
      _subscriptions,
    }
  }

  pub(super) fn layout(&self) -> &ModuleLayout {
    &self.layout
  }

  pub(super) fn draft(&self, cx: &App) -> Draft {
    Draft {
      display_name: self.display_name.read(cx).value().to_string(),
      username: self.username.read(cx).value().to_string(),
      bio: self.bio.read(cx).value().to_string(),
      avatar_url: self.avatar.clone(),
      layout: self.layout.clone(),
    }
  }

  pub(super) fn can_save(&self, cx: &App) -> bool {
    !self.saving
      && !self.picking
      && self
        .draft(cx)
        .validated()
        .as_ref()
        .is_ok_and(|draft| self.initial.validated().as_ref() != Ok(draft))
  }

  pub(super) fn save(&self, cx: &mut Context<Self>) {
    if !self.saving
      && !self.picking
      && let Ok(draft) = self.draft(cx).validated()
      && self.initial.validated().as_ref() != Ok(&draft)
    {
      cx.emit(EditorEvent::Save(draft));
    }
  }
  pub(super) fn set_appearance(&mut self, appearance: WindowAppearance, cx: &mut Context<Self>) {
    if self.appearance == appearance {
      return;
    }
    self.appearance = appearance;
    let look = EditorColors::new(appearance);
    self
      .display_name
      .update(cx, |input, _| input.set_editor_style(look.input_style()));
    self
      .username
      .update(cx, |input, _| input.set_editor_style(look.input_style()));
    self
      .bio
      .update(cx, |input, _| input.set_editor_style(look.input_style()));
    cx.notify();
  }

  pub(super) fn set_saving(&mut self, saving: bool, cx: &mut Context<Self>) {
    if self.saving != saving {
      self.saving = saving;
      cx.notify();
    }
  }

  pub(super) fn move_module(&mut self, kind: ModuleKind, step: isize, cx: &mut Context<Self>) {
    if !self.saving {
      self.layout.move_one(kind, step);
      cx.notify();
    }
  }

  pub(super) fn toggle_module(&mut self, kind: ModuleKind, cx: &mut Context<Self>) {
    if !self.saving {
      self.layout.toggle(kind);
      cx.notify();
    }
  }

  pub(super) fn set_module_range(
    &mut self,
    kind: ModuleKind,
    range: ModuleRange,
    cx: &mut Context<Self>,
  ) {
    if !self.saving {
      self.layout.set_range(kind, range);
      cx.notify();
    }
  }

  pub(super) fn move_module_to_column(
    &mut self,
    kind: ModuleKind,
    column: usize,
    visible: bool,
    cx: &mut Context<Self>,
  ) {
    if !self.saving {
      self.layout.move_to_column(kind, column, visible);
      cx.notify();
    }
  }

  fn pick_avatar(&mut self, cx: &mut Context<Self>) {
    if self.saving || self.picking {
      return;
    }
    self.picking = true;
    self.avatar_error = None;
    cx.notify();
    let paths = cx.prompt_for_paths(PathPromptOptions {
      files: true,
      directories: false,
      multiple: false,
      prompt: Some("Choose an avatar".into()),
    });
    let background = cx.background_executor().clone();
    cx.spawn(async move |entity, cx| {
      let result = match paths.await {
        Ok(Ok(Some(mut paths))) => {
          if let Some(path) = paths.pop() {
            background
              .spawn(async move { verify_local_avatar(&path).map(Some) })
              .await
          } else {
            Ok(None)
          }
        }
        Ok(Ok(None)) => Ok(None),
        _ => Err("Couldn’t open the file picker."),
      };
      let _ = entity.update(cx, |view, cx| {
        view.picking = false;
        match result {
          Ok(Some(path)) => view.avatar = Some(path),
          Ok(None) => (),
          Err(error) => view.avatar_error = Some(error.to_owned()),
        }
        cx.notify();
      });
    })
    .detach();
  }
}

const CAMERA: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linejoin="round"><path d="M4 6.5h4l1.5-2h5l1.5 2h4a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V8A1.5 1.5 0 0 1 4 6.5Z"/><circle cx="12" cy="13" r="3.3"/></svg>"#;
const DELETE: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M9 6V3.5h6V6M6 6l1 14h10l1-14M10 10v6m4-6v6"/></svg>"#;

fn verify_local_avatar(path: &std::path::Path) -> Result<String, &'static str> {
  const IMAGE_LIMIT: u64 = 8 * 1024 * 1024;
  let metadata = path.metadata().map_err(|_| "Couldn’t open the image.")?;
  if !metadata.is_file() || metadata.len() > IMAGE_LIMIT {
    return Err("Image is larger than 8 MB or is not a file.");
  }
  let reader = image::ImageReader::open(path)
    .and_then(|reader| reader.with_guessed_format())
    .map_err(|_| "Couldn’t open the image.")?;
  if !matches!(
    reader.format(),
    Some(image::ImageFormat::Png | image::ImageFormat::Jpeg | image::ImageFormat::WebP)
  ) {
    return Err("Pick a PNG, JPG or WebP image.");
  }
  let (width, height) = reader
    .into_dimensions()
    .map_err(|_| "Couldn’t read this image.")?;
  if width == 0 || height == 0 || width > 4096 || height > 4096 {
    return Err("Use an image up to 4096 × 4096 pixels.");
  }
  if !path.is_absolute() {
    return Err("Couldn’t resolve the local image path.");
  }
  path
    .to_str()
    .map(str::to_owned)
    .ok_or("Couldn’t read the file name.")
}

#[derive(Clone, Copy)]
struct EditorColors {
  surface: Rgba,
  fill: Rgba,
  avatar: Rgba,
  strong: Rgba,
  pressed: Rgba,
  text: Rgba,
  muted: Rgba,
  tertiary: Rgba,
  accent: Rgba,
  on_accent: Rgba,
  danger: Rgba,
}

impl EditorColors {
  fn new(appearance: WindowAppearance) -> Self {
    let c = window_colors(appearance);
    let dark = matches!(
      appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    Self {
      surface: if dark {
        rgba(0xffffff0a)
      } else {
        rgb(0xffffff)
      },
      fill: if dark {
        rgba(0xffffff12)
      } else {
        rgba(0x0000000d)
      },
      avatar: if dark { rgb(0x1a1a1a) } else { rgb(0xdedee3) },
      strong: if dark {
        rgba(0xffffff1a)
      } else {
        rgba(0x00000014)
      },
      pressed: c.line,
      text: c.foreground,
      muted: if dark { rgb(0xb8b8b8) } else { rgb(0x525252) },
      tertiary: if dark { rgb(0x929292) } else { rgb(0x6b6b6b) },
      accent: rgb(0x111111),
      on_accent: rgb(0xffffff),
      danger: if dark { rgb(0xfca5a5) } else { rgb(0xb4232b) },
    }
  }

  fn input_style(self) -> InputEditorStyle {
    InputEditorStyle {
      foreground: self.text.into(),
      caret: self.text.into(),
      muted_foreground: self.tertiary.into(),
      ..Default::default()
    }
  }
}

fn action(
  id: impl Into<ElementId>,
  title: &'static str,
  enabled: bool,
  primary: bool,
  footer: bool,
  c: EditorColors,
) -> Stateful<Div> {
  div()
    .id(id)
    .role(Role::Button)
    .aria_label(title)
    .h(px(if footer { 44. } else { 28. }))
    .rounded(px(if footer { 12. } else { 8. }))
    .px(px(10.))
    .flex()
    .gap(px(5.))
    .items_center()
    .justify_center()
    .border_1()
    .border_color(rgba(0x00000000))
    .bg(if primary { c.accent } else { c.strong })
    .text_color(if primary { c.on_accent } else { c.text })
    .text_size(px(if footer { 14. } else { 13. }))
    .font_weight(FontWeight::MEDIUM)
    .when_else(
      enabled,
      |button| {
        button
          .tab_index(0)
          .cursor_pointer()
          .focus_visible(move |style| style.border_color(c.text))
          .when(!primary, |button| {
            button.hover(move |style| style.bg(c.pressed))
          })
      },
      |button| button.opacity(if primary { 0.4 } else { 0.55 }),
    )
}

fn card(title: Option<&'static str>, c: EditorColors) -> Div {
  div()
    .flex()
    .flex_col()
    .flex_shrink_0()
    .gap(px(12.))
    .rounded(px(12.))
    .p(px(12.))
    .bg(c.surface)
    .when_some(title, |card, title| {
      card.child(
        div()
          .text_size(px(20.))
          .line_height(px(28.))
          .font_weight(FontWeight::SEMIBOLD)
          .text_color(c.text)
          .opacity(0.8)
          .child(title),
      )
    })
}

fn field(
  (id, label, focused): (&'static str, &'static str, bool),
  count: Option<String>,
  content: impl IntoElement,
  focus: impl Fn(&gpui::MouseDownEvent, &mut Window, &mut App) + 'static,
  note: Option<&str>,
  c: EditorColors,
) -> Div {
  let multiline = id == "profile-bio-plate";
  div()
    .flex()
    .flex_col()
    .gap(px(4.))
    .child(
      div()
        .id(id)
        .rounded(px(12.))
        .min_h(px(if multiline { 92.5625 } else { 59. }))
        .bg(if focused { c.strong } else { c.fill })
        .px(px(12.))
        .py(px(8.))
        .flex()
        .flex_col()
        .gap(px(4.))
        .cursor_text()
        .hover(move |style| style.bg(c.strong))
        .on_mouse_down(MouseButton::Left, focus)
        .child(
          div()
            .flex()
            .justify_between()
            .gap(px(8.))
            .text_size(px(12.))
            .line_height(px(16.))
            .text_color(c.muted)
            .child(label)
            .when_some(count, |row, count| {
              row.child(div().text_color(c.tertiary).child(count))
            }),
        )
        .child(
          div()
            .text_size(px(14.))
            .line_height(px(if multiline { 18.2 } else { 23. }))
            .font_weight(FontWeight::SEMIBOLD)
            .child(content),
        ),
    )
    .when_some(note, |field, note| {
      field.child(
        div()
          .px(px(4.))
          .text_size(px(11.))
          .text_color(c.danger)
          .child(note.to_owned()),
      )
    })
}

impl Render for ProfileEditor {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    let c = EditorColors::new(self.appearance);
    let current = self.draft(cx);
    let can_save = self.can_save(cx);
    let enabled = !self.saving && !self.picking;
    let avatar_path = self
      .avatar
      .as_ref()
      .map(PathBuf::from)
      .filter(|path| path.is_absolute());
    let initial = current
      .display_name
      .chars()
      .next()
      .map(|first| first.to_uppercase().collect::<String>())
      .unwrap_or_default();
    let avatar = div()
      .size(px(64.))
      .relative()
      .flex_shrink_0()
      .rounded(px(12.))
      .overflow_hidden()
      .flex()
      .items_center()
      .justify_center()
      .text_size(px(26.))
      .font_weight(FontWeight::MEDIUM)
      .bg(c.avatar)
      .when_else(
        avatar_path.is_some(),
        |avatar| {
          avatar.child(
            img(avatar_path.unwrap())
              .size_full()
              .object_fit(ObjectFit::Cover),
          )
        },
        |avatar| avatar.child(initial),
      );
    let avatar = avatar
      .id("profile-avatar")
      .role(Role::Button)
      .aria_label("Change avatar")
      .group("profile-avatar-preview")
      .when(enabled, |button| {
        button.child(
          div()
            .group_hover("profile-avatar-preview", |style| style.opacity(1.))
            .absolute()
            .inset_0()
            .flex()
            .items_center()
            .justify_center()
            .rounded(px(12.))
            .bg(rgba(0x00000073))
            .opacity(0.)
            .child(svg().data(CAMERA).size(px(20.)).text_color(rgb(0xffffff))),
        )
      })
      .when(enabled, |button| {
        button
          .tab_index(0)
          .cursor_pointer()
          .press_motion(window, cx)
          .focus_visible(move |style| style.border_1().border_color(c.text))
          .on_click(cx.listener(|view, _, _, cx| view.pick_avatar(cx)))
      })
      .a11y_disabled(!enabled);
    let pick = action(
      "profile-avatar-pick",
      "Change avatar",
      enabled,
      false,
      false,
      c,
    )
    .w(px(129.))
    .child(svg().data(CAMERA).size(px(14.)).text_color(c.text))
    .child("Change avatar")
    .when(enabled, |button| {
      button
        .press_motion(window, cx)
        .on_click(cx.listener(|view, _, _, cx| view.pick_avatar(cx)))
    })
    .a11y_disabled(!enabled);
    let remove = action(
      "profile-avatar-remove",
      "Remove avatar",
      enabled,
      false,
      false,
      c,
    )
    .when(enabled, |button| {
      button
        .press_motion(window, cx)
        .on_click(cx.listener(|view, _, _, cx| {
          view.avatar = None;
          view.avatar_error = None;
          cx.notify();
        }))
    })
    .child(svg().data(DELETE).size(px(14.)).text_color(c.text))
    .a11y_disabled(!enabled);
    let media = card(None, c)
      .child(
        div().flex().items_end().gap(px(12.)).child(avatar).child(
          div()
            .flex()
            .flex_1()
            .min_w_0()
            .flex_col()
            .gap(px(6.))
            .pb(px(2.))
            .child(
              div()
                .flex()
                .gap(px(6.))
                .child(pick)
                .when_some(self.avatar.as_ref(), |row, _| row.child(remove)),
            )
            .child(
              div()
                .text_size(px(11.))
                .line_height(px(18.))
                .text_color(c.tertiary)
                .child(if self.picking {
                  "Choosing image…"
                } else {
                  "Up to 8 MB"
                }),
            ),
        ),
      )
      .when_some(self.avatar_error.clone(), |card, error| {
        card.child(div().text_size(px(11.)).text_color(c.danger).child(error))
      });
    let name_focus = self.display_name.clone();
    let user_focus = self.username.clone();
    let bio_focus = self.bio.clone();
    let username_input = div()
      .flex()
      .items_center()
      .gap(px(2.))
      .child(div().text_color(c.tertiary).child("@"))
      .child(div().flex_1().min_w_0().child(Input::new(&self.username)));
    let name_note = if current.display_name.trim().is_empty()
      && current.display_name != self.initial.display_name
    {
      Some("Name can’t be empty")
    } else if current.display_name.trim().encode_utf16().count() > 64 {
      Some("Use at most 64 characters")
    } else {
      None
    };
    let username_note = {
      let normalized = current.username.trim();
      let valid = (3..=30).contains(&normalized.len())
        && normalized
          .bytes()
          .all(|c| c.is_ascii_alphanumeric() || c == b'_');
      (!valid && current.username != self.initial.username)
        .then_some("3–30 characters: a-z, 0-9 and _")
    };
    let about = card(Some("About"), c)
      .child(field(
        (
          "profile-name-plate",
          "Display name",
          self
            .display_name
            .read(cx)
            .focus_handle(cx)
            .is_focused(window),
        ),
        Some(format!(
          "{}/64",
          current.display_name.encode_utf16().count()
        )),
        Input::new(&self.display_name),
        move |_, window, cx| name_focus.update(cx, |input, cx| input.focus(window, cx)),
        name_note,
        c,
      ))
      .child(field(
        (
          "profile-username-plate",
          "Username",
          self.username.read(cx).focus_handle(cx).is_focused(window),
        ),
        None,
        username_input,
        move |_, window, cx| user_focus.update(cx, |input, cx| input.focus(window, cx)),
        username_note,
        c,
      ))
      .child(field(
        (
          "profile-bio-plate",
          "About me",
          self.bio.read(cx).focus_handle(cx).is_focused(window),
        ),
        Some(format!("{}/300", current.bio.encode_utf16().count())),
        Textarea::new(&self.bio),
        move |_, window, cx| bio_focus.update(cx, |input, cx| input.focus(window, cx)),
        (current.bio.trim().encode_utf16().count() > 300).then_some("About me is too long"),
        c,
      ));
    // Main omits Connect when no authorized OAuth capability was supplied.
    let integrations = card(Some("Integrations"), c).child(
      div()
        .h(px(44.))
        .rounded(px(12.))
        .bg(c.fill)
        .flex()
        .items_center()
        .gap(px(10.))
        .p(px(6.))
        .child(
          div()
            .size(px(32.))
            .rounded(px(8.))
            .bg(c.fill)
            .flex()
            .items_center()
            .justify_center()
            .child(
              svg()
                .path("settings/discord.svg")
                .size(px(20.))
                .text_color(c.tertiary),
            ),
        )
        .child(
          div()
            .text_size(px(13.))
            .font_weight(FontWeight::MEDIUM)
            .text_color(c.tertiary)
            .child("Not connected"),
        ),
    );

    let cancel = action(
      "profile-edit-cancel",
      "Cancel",
      !self.saving,
      false,
      true,
      c,
    )
    .flex_1()
    .child("Cancel")
    .when(!self.saving, |button| {
      button
        .press_motion(window, cx)
        .on_click(cx.listener(|_, _, _, cx| cx.emit(EditorEvent::Cancel)))
    })
    .a11y_disabled(self.saving);
    let save = action("profile-edit-save", "Save", can_save, true, true, c)
      .flex_1()
      .when(self.saving, |button| button.opacity(1.))
      .child(if self.saving { "Saving…" } else { "Save" })
      .when(can_save, |button| {
        button
          .press_motion(window, cx)
          .on_click(cx.listener(|view, _, _, cx| view.save(cx)))
      })
      .a11y_disabled(!can_save);
    div()
      .id("profile-editor")
      .size_full()
      .min_h_0()
      .min_w_0()
      .flex()
      .flex_col()
      .text_color(c.text)
      .on_key_down(cx.listener(|view, event: &KeyDownEvent, _, cx| {
        if event.keystroke.key == "escape" && !view.saving {
          cx.stop_propagation();
          cx.emit(EditorEvent::Cancel);
        }
      }))
      .child(
        div()
          .id("profile-edit-scroll")
          .flex()
          .flex_col()
          .flex_1()
          .min_h_0()
          .overflow_y_scroll()
          .p(px(12.))
          .gap(px(10.))
          .child(media)
          .child(about)
          .child(integrations),
      )
      .child(
        div()
          .flex()
          .gap(px(8.))
          .flex_shrink_0()
          .px(px(12.))
          .pt(px(4.))
          .pb(px(12.))
          .child(cancel)
          .child(save),
      )
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  fn draft() -> Draft {
    Draft {
      display_name: " TUB ".into(),
      username: " Ex_amp1e ".into(),
      bio: " hello ".into(),
      ..Draft::default()
    }
  }

  #[test]
  fn normalizes_fields_and_enforces_existing_limits() {
    let actual = draft().validated().unwrap();
    assert_eq!(actual.display_name, "TUB");
    assert_eq!(actual.username, "ex_amp1e");
    assert_eq!(actual.bio, "hello");
    assert_eq!(
      Draft {
        username: "not-valid".into(),
        ..draft()
      }
      .validated(),
      Err(DraftError::InvalidUsername)
    );
    assert_eq!(
      Draft {
        display_name: "𝄞".repeat(33),
        ..draft()
      }
      .validated(),
      Err(DraftError::DisplayNameTooLong)
    );
    assert_eq!(
      Draft {
        bio: "a".repeat(301),
        ..draft()
      }
      .validated(),
      Err(DraftError::BioTooLong)
    );
  }

  #[test]
  fn reordering_visibility_and_range_are_independent() {
    let mut layout = ModuleLayout::default();
    layout.move_one(ModuleKind::TopArtists, -1);
    layout.move_one(ModuleKind::TopArtists, -1);
    layout.toggle(ModuleKind::TopTracks);
    layout.set_range(ModuleKind::TopArtists, ModuleRange::Week);
    layout.set_range(ModuleKind::NowPlaying, ModuleRange::All);
    assert_eq!(layout.columns(true)[0][0].kind, ModuleKind::TopArtists);
    assert_eq!(layout.columns(true)[0][0].range, ModuleRange::Week);
    assert_eq!(layout.columns(true)[0][1].range, ModuleRange::Month);
    assert!(
      !layout
        .visible()
        .any(|entry| entry.kind == ModuleKind::TopTracks)
    );
    assert_eq!(layout.columns(false)[1][0].kind, ModuleKind::TopTracks);
    layout.move_to_column(ModuleKind::TopTracks, 0, true);
    assert_eq!(
      layout.columns(true)[0].last().unwrap().kind,
      ModuleKind::TopTracks
    );
    let restored: ModuleLayout =
      serde_json::from_slice(&serde_json::to_vec(&layout).unwrap()).unwrap();
    assert_eq!(restored.columns(true), layout.columns(true));
  }

  #[test]
  fn local_avatar_accepts_supported_verified_image_and_rejects_junk() {
    let tmp = tempfile::tempdir().unwrap();
    let png = tmp.path().join("avatar.png");
    image::RgbImage::new(4, 4).save(&png).unwrap();
    assert_eq!(
      verify_local_avatar(&png),
      Ok(png.to_str().unwrap().to_owned())
    );
    let junk = tmp.path().join("junk.png");
    std::fs::write(&junk, b"This is not an image").unwrap();
    assert!(verify_local_avatar(&junk).is_err());
  }

  #[test]
  fn local_save_is_owner_scoped_and_invalid_save_preserves_previous_draft() {
    let tmp = tempfile::tempdir().unwrap();
    let store = DraftStore(tmp.path().join("owner-a.json"));
    let other = DraftStore(tmp.path().join("owner-b.json"));
    assert!(store.load().unwrap().is_none());
    store.save(&draft()).unwrap();
    assert!(store.save(&Draft::default()).is_err());
    assert_eq!(store.load().unwrap(), Some(draft().validated().unwrap()));
    assert!(other.load().unwrap().is_none());
    assert!(DraftStore::for_owner("com.hkamori.liner.staging", "local").is_ok());
    assert!(DraftStore::for_owner("../outside", "local").is_err());
    assert!(DraftStore::for_owner("liner", "../outside").is_err());
  }
}
