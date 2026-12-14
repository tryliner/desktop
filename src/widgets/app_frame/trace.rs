use std::{cell::RefCell, collections::BTreeMap, path::PathBuf, rc::Rc};

use gpui::{Bounds, IntoElement, Pixels, Styled, Window, canvas};
use serde_json::json;

pub(super) struct FrameTrace {
  path: PathBuf,
  pending: RefCell<Option<BTreeMap<&'static str, Bounds<Pixels>>>>,
}

impl FrameTrace {
  pub fn from_env() -> Option<Rc<Self>> {
    std::env::var_os("LINER_FRAME_TRACE").map(|path| {
      Rc::new(Self {
        path: path.into(),
        pending: RefCell::new(Some(BTreeMap::new())),
      })
    })
  }

  pub fn probe(trace: &Rc<Self>, region: &'static str) -> impl IntoElement {
    let trace = Rc::clone(trace);
    canvas(
      move |bounds, window, _| trace.record(region, bounds, window),
      |_, (), _, _| {},
    )
    .absolute()
    .top_0()
    .left_0()
    .size_full()
  }

  fn record(&self, region: &'static str, bounds: Bounds<Pixels>, window: &Window) {
    let mut pending = self.pending.borrow_mut();
    let Some(regions) = pending.as_mut() else {
      return;
    };
    regions.insert(region, bounds);
    if regions.len() != 4 {
      return;
    }
    let viewport = window.viewport_size();
    let regions = regions
      .iter()
      .map(|(name, bounds)| {
        (
          *name,
          json!({
            "x": bounds.origin.x,
            "y": bounds.origin.y,
            "width": bounds.size.width,
            "height": bounds.size.height,
          }),
        )
      })
      .collect::<BTreeMap<_, _>>();
    let trace = json!({
      "scene": "library-mini-player",
      "theme": "dark",
      "viewport": { "width": viewport.width, "height": viewport.height, "scale": window.scale_factor() },
      "regions": regions,
    });
    let result = (|| -> Result<(), Box<dyn std::error::Error>> {
      let parent = self
        .path
        .parent()
        .filter(|path| !path.as_os_str().is_empty())
        .unwrap_or_else(|| std::path::Path::new("."));
      let mut file = tempfile::NamedTempFile::new_in(parent)?;
      serde_json::to_writer_pretty(file.as_file_mut(), &trace)?;
      file.persist(&self.path)?;
      Ok(())
    })();
    if let Err(error) = result {
      eprintln!("Could not write frame trace: {error}");
    }
    *pending = None;
  }
}
