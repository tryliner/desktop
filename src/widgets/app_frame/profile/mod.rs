mod editor;
mod identity;
mod modules;

use std::{io, sync::Arc, time::Duration};

use gpui::{
  AppContext, Bounds, Context, Entity, FocusHandle, Pixels, Point, Render, Role, Window,
  WindowAppearance, div, point, prelude::*, px, rgb, rgba, size,
};

use gpui_base::{
  FocusTrapElement,
  motion::{Easing, Transition, TransitionState},
};

use crate::{
  features::navigation::{Navigation, NavigationAction, Overlay},
  shared::{
    motion::{Morph, ScrollViewport},
    ui::window_colors,
  },
};

use editor::{Draft, DraftStore, EditorEvent, ProfileEditor};

pub(crate) struct Profile {
  navigation: Entity<Navigation>,
  focus: FocusHandle,
  draft: Draft,
  local: bool,
  private_content: bool,
  appearance: WindowAppearance,
  module_data: modules::ModuleData,
  scroll: ScrollViewport,
  editor: Option<Entity<ProfileEditor>>,
  store: Option<Arc<DraftStore>>,
  loading: bool,
  saving: bool,
  error: Option<&'static str>,
  open: bool,
  anchor: Option<Bounds<Pixels>>,
  edit_slot: TransitionState<f32>,
  leaving_editor: Option<Entity<ProfileEditor>>,
  bio: identity::BioState,
  social: identity::Social,
  module_menu: Option<(editor::ModuleKind, Point<Pixels>)>,
}

impl Profile {
  pub(crate) fn new(
    app_id: &'static str,
    navigation: Entity<Navigation>,
    focus: FocusHandle,
    window: &mut Window,
    cx: &mut Context<Self>,
  ) -> Self {
    let load = cx.background_spawn(async move {
      let store = DraftStore::for_owner(app_id, "local")?;
      let draft = store.load()?;
      Ok::<_, io::Error>((store, draft))
    });
    cx.spawn(async move |view, cx| {
      let loaded = load.await;
      let _ = view.update(cx, |view, cx| {
        view.loading = false;
        match loaded {
          Ok((store, draft)) => {
            view.store = Some(Arc::new(store));
            if let Some(draft) = draft {
              view.draft = draft;
            }
          }
          Err(_) => view.error = Some("Couldn’t load your local profile. No changes were made."),
        }
        cx.notify();
      });
    })
    .detach();

    Self {
      navigation,
      focus,
      draft: Draft {
        display_name: "hkamori".into(),
        username: "hkamori".into(),
        bio: "Late-night electronic, shoegaze & ambient.".into(),
        avatar_url: None,
        layout: editor::ModuleLayout::default(),
      },
      local: true,
      private_content: false,
      module_data: modules::mock_data(),
      appearance: window.appearance(),
      scroll: ScrollViewport::default(),
      editor: None,
      store: None,
      loading: true,
      saving: false,
      error: None,
      open: false,
      anchor: None,
      edit_slot: Default::default(),
      leaving_editor: None,
      bio: Default::default(),
      social: Default::default(),
      module_menu: None,
    }
  }

  pub(crate) fn set_anchor(&mut self, anchor: Option<Bounds<Pixels>>) {
    self.anchor = anchor;
  }

  pub(crate) fn open(&mut self, appearance: WindowAppearance, cx: &mut Context<Self>) {
    self.sync_appearance(appearance, cx);
    self.open = true;
    self.module_menu = None;
    self.scroll.reset();
    cx.notify();
  }

  pub(crate) fn needs_appearance(&self, appearance: WindowAppearance) -> bool {
    self.open && self.appearance != appearance
  }

  pub(crate) fn sync_appearance(&mut self, appearance: WindowAppearance, cx: &mut Context<Self>) {
    self.appearance = appearance;
    if let Some(editor) = &self.editor {
      editor.update(cx, |editor, cx| editor.set_appearance(appearance, cx));
    }
    cx.notify();
  }

  pub(crate) fn close(&mut self) {
    self.open = false;
    self.leaving_editor = self.editor.take();
    self.bio.close();
    self.module_menu = None;
    self.scroll.reset();
  }

  pub(crate) fn cancel_edit(&mut self, cx: &mut Context<Self>) -> bool {
    if self.saving {
      return true;
    }
    let Some(editor) = self.editor.take() else {
      return false;
    };
    self.leaving_editor = Some(editor);
    self.module_menu = None;
    self.scroll.reset();
    cx.notify();
    true
  }

  pub(crate) fn sidebar_avatar(&self, appearance: WindowAppearance, cx: &gpui::App) -> gpui::Div {
    let shown = self.shown(cx);
    let name = if shown.display_name.is_empty() {
      shown.username.as_str()
    } else {
      shown.display_name.as_str()
    };
    let dark = matches!(
      appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    let bg = rgb(if dark { 0x141414 } else { 0xe6e6eb });
    let fg = window_colors(appearance).foreground;
    identity::avatar(name, shown.avatar_url.as_deref(), 40., 8., bg, fg)
  }

  fn shown(&self, cx: &gpui::App) -> Draft {
    self
      .editor
      .as_ref()
      .map_or_else(|| self.draft.clone(), |editor| editor.read(cx).draft(cx))
  }

  fn can_edit(&self) -> bool {
    self.local && self.store.is_some() && !self.loading && !self.saving
  }

  fn begin_edit(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    if !self.can_edit() || self.editor.is_some() {
      return;
    }
    let draft = self.draft.clone();
    let editor = cx.new(|cx| ProfileEditor::new(draft, self.appearance, window, cx));
    cx.subscribe_in(&editor, window, |view, editor, event, window, cx| {
      if view.editor.as_ref() != Some(editor) {
        return;
      }
      match event {
        EditorEvent::Cancel => {
          view.back_or_dismiss(window, cx);
        }
        EditorEvent::Save(draft) => view.save(draft.clone(), window, cx),
      }
    })
    .detach();
    cx.observe(&editor, |_, _, cx| cx.notify()).detach();
    self.error = None;
    self.editor = Some(editor);
    self.leaving_editor = None;
    self.module_menu = None;
    self.focus.focus(window, cx);
    self.scroll.reset();
    cx.notify();
  }

  fn save(&mut self, draft: Draft, window: &Window, cx: &mut Context<Self>) {
    if !self.can_edit() || self.editor.is_none() {
      return;
    }
    let Some(store) = self.store.clone() else {
      return;
    };
    self.saving = true;
    if let Some(editor) = &self.editor {
      editor.update(cx, |editor, cx| editor.set_saving(true, cx));
    }
    self.error = None;
    let save = cx.background_spawn(async move {
      store.save(&draft)?;
      Ok::<_, io::Error>(draft)
    });
    cx.spawn_in(window, async move |view, cx| {
      let saved = save.await;
      let _ = cx.update(|window, cx| {
        let _ = view.update(cx, |view, cx| {
          view.saving = false;
          if let Some(editor) = &view.editor {
            editor.update(cx, |editor, cx| editor.set_saving(false, cx));
          }
          match saved {
            Ok(draft) => {
              view.draft = draft;
              if view.cancel_edit(cx)
                && view.navigation.read(cx).overlay() == Some(Overlay::Profile)
              {
                view.focus.focus(window, cx);
              }
            }
            Err(_) => {
              view.error =
                Some("Couldn’t save your local profile. Your previous profile is unchanged.")
            }
          }
          cx.notify();
        });
      });
    })
    .detach();
    cx.notify();
  }

  pub(crate) fn back_or_dismiss(&mut self, window: &mut Window, cx: &mut Context<Self>) {
    if self.dismiss_bio(window, cx) {
      return;
    }
    if self.module_menu.take().is_some() {
      cx.notify();
      return;
    }
    if !self.cancel_edit(cx) {
      Navigation::send(&self.navigation, NavigationAction::Dismiss, cx);
    } else if self.editor.is_none() {
      self.focus.focus(window, cx);
    }
  }
}

const PROFILE_WIDTH: f32 = 820.;
const EDITOR_WIDTH: f32 = 360.;
const CARD_GAP: f32 = 12.;
const GUTTER: f32 = 20.;
const PROFILE_EASE: Easing = Easing::CubicBezier {
  x1: 0.22,
  y1: 1.,
  x2: 0.36,
  y2: 1.,
};

fn profile_width(viewport: Pixels, slot: Pixels) -> Pixels {
  (viewport - px(32.) - slot).clamp(px(0.), px(PROFILE_WIDTH))
}

fn card_surface(element: gpui::Div, surface: gpui::Rgba) -> gpui::Div {
  element
    .min_h_0()
    .flex()
    .flex_col()
    .rounded(px(16.))
    .bg(surface)
    .overflow_hidden()
    .shadow(vec![gpui::BoxShadow {
      color: rgba(0x00000059).into(),
      offset: point(px(0.), px(24.)),
      blur_radius: px(80.),
      spread_radius: px(0.),
      inset: false,
    }])
}

impl Render for Profile {
  fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
    self.scroll.sample(window, cx);
    let morph = Morph::popup("listener-profile", self.open, window, cx);
    let frame = morph.frame();
    let editing = if self.editor.is_some() { 1. } else { 0. };
    let slide = self
      .edit_slot
      .sample(
        editing,
        Transition::new(Duration::from_millis(300)).easing(PROFILE_EASE),
        window,
        cx,
      )
      .value;
    if slide <= 0. && self.editor.is_none() {
      self.leaving_editor = None;
    }
    if morph.progress <= 0. && !self.open {
      self.leaving_editor = None;
      return div().absolute().into_any_element();
    }

    let colors = window_colors(self.appearance);
    let dark = matches!(
      self.appearance,
      WindowAppearance::Dark | WindowAppearance::VibrantDark
    );
    let surface = rgb(if dark { 0x161618 } else { 0xeeeef1 });
    let viewport = window.viewport_size();
    let max_height = viewport.height * 0.85;
    // Keep the side-panel split at supported desktop widths. Resize the editor
    // below that only when required to keep both panes inside the dialog.
    let editor_width =
      px(EDITOR_WIDTH).min(((viewport.width - px(32. + CARD_GAP)) * 0.55).max(px(0.)));
    let active_slot = if self.editor.is_some() || self.leaving_editor.is_some() {
      editor_width + px(CARD_GAP)
    } else {
      px(0.)
    };
    let slot = (editor_width + px(CARD_GAP)) * slide;
    let width = profile_width(viewport.width, active_slot);
    let inner_width = (width - px(GUTTER * 2.)).max(px(0.));
    let active = self.open;

    let content = div()
      .flex()
      .flex_col()
      .gap(px(20.))
      .w_full()
      .p(px(GUTTER))
      .when_some(self.error, |list, error| {
        list.child(
          div()
            .text_color(rgb(if dark { 0xff9c9b } else { 0x9e2525 }))
            .child(error),
        )
      })
      .when(self.loading, |list| list.child(self.identity_loading()))
      .when(!self.loading, |list| {
        list
          .child(self.identity(inner_width, window, cx))
          .child(self.modules(inner_width, window, cx))
      });
    let card = card_surface(div().w(width).max_h(max_height).flex_shrink_0(), surface).child(
      div()
        .id("listener-profile-scroll")
        .min_h_0()
        .max_h(max_height)
        .map(|list| self.scroll.bind(list, cx.entity_id(), px(20.)))
        .child(content),
    );

    let row = div()
      .max_h(max_height)
      .id("listener-profile")
      .flex()
      // Paint the profile after the side editor, like the source's stacking
      // contexts. Both keep their shadow; neither tints the profile's cards.
      .flex_row_reverse()
      .items_stretch()
      .when_some(
        self.editor.as_ref().or(self.leaving_editor.as_ref()),
        |panel, editor| {
          panel.child(
            div()
              .w(slot)
              .when(slide < 1., |slot| slot.overflow_hidden())
              .flex_shrink_0()
              .flex()
              .pl(px(CARD_GAP))
              .child(
                card_surface(
                  div().w(editor_width).max_h(max_height).flex_shrink_0(),
                  surface,
                )
                .relative()
                .left(px(24. * (1. - slide)))
                .opacity(slide)
                .child(editor.clone())
                .when(self.editor.is_none(), |panel| {
                  panel.child(div().absolute().inset_0().occlude())
                }),
              ),
          )
        },
      )
      .child(card)
      .map(|panel| {
        if active {
          panel
            .role(Role::Dialog)
            .aria_label("Listener profile")
            .occlude()
            .focus_trap("profile-dialog", &self.focus)
            .into_any_element()
        } else {
          panel.into_any_element()
        }
      });

    let content_node = if morph.progress < 1. {
      let origin = self.anchor.unwrap_or_else(|| {
        Bounds::new(
          point(px(12.), viewport.height - px(52.)),
          size(px(40.), px(40.)),
        )
      });
      let target_size = size(width + slot, max_height);
      let target = window.pixel_snap_bounds(Bounds::new(
        point(
          (viewport.width - target_size.width) * 0.5,
          (viewport.height - target_size.height) * 0.5,
        ),
        target_size,
      ));
      let panel_bounds = morph.bounds(origin, target);
      let radius = 8. + (16. - 8.) * morph.progress;
      div()
        .absolute()
        .left(panel_bounds.left())
        .top(panel_bounds.top())
        .w(panel_bounds.size.width)
        .h(panel_bounds.size.height)
        .rounded(px(radius))
        .overflow_hidden()
        .opacity(frame.opacity)
        .child(
          div()
            .w(target.size.width)
            .h(target.size.height)
            .flex()
            .items_center()
            .justify_center()
            .child(row),
        )
        .into_any_element()
    } else {
      row.into_any_element()
    };

    div()
      .absolute()
      .inset_0()
      .flex()
      .items_center()
      .justify_center()
      .font_family(if cfg!(target_os = "linux") {
        "Inter"
      } else {
        "SF Pro Text"
      })
      .text_size(px(13.))
      .text_color(colors.foreground)
      .child(
        div()
          .id("listener-profile-backdrop")
          .absolute()
          .inset_0()
          .rounded(px(12.))
          .bg(rgba(0x00000066))
          .opacity(frame.opacity)
          .when(active, |layer| {
            layer
              .occlude()
              .on_click(cx.listener(|view, _, window, cx| view.back_or_dismiss(window, cx)))
          }),
      )
      .child(content_node)
      .children(self.modules_overlay(window, cx))
      .children(self.bio_dialog(window, cx))
      .into_any_element()
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn main_dialog_width_and_editor_split() {
    assert_eq!(profile_width(px(1440.), px(0.)), px(820.));
    assert_eq!(profile_width(px(1200.), px(0.)), px(820.));
    assert_eq!(profile_width(px(1200.), px(372.)), px(796.));
  }
}
