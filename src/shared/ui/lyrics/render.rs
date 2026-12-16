//! Native port of Liner's features/lyrics/canvas layout and paint passes.
use super::{
  Align, Line, Song,
  motion::{self, Motion},
};
use gpui::{
  App, Bounds, BoxShadow, ContentMask, Font, FontWeight, PathBuilder, Pixels, ShapedLine, TextRun,
  Window, point, px, size, white,
};

const LEFT: f32 = 32.;
const ROW: f32 = 44.8;
const SUB_ROW: f32 = 25.6 * 1.3;
const PAD: f32 = 20.;

#[derive(Default)]
pub(super) struct Renderer {
  width: Option<f32>,
  layouts: Vec<motion::Bounds>,
  lines: Vec<Vec<Block>>,
}

struct Piece {
  shape: std::rc::Rc<ShapedLine>,
  starts_word: bool,
  token: Option<usize>,
  x: f32,
  baseline: f32,
}

fn shape(text: &str, size: f32, weight: FontWeight, window: &Window) -> ShapedLine {
  let text = text.replace(['\n', '\r'], " ");
  // The Linux default fallback is often a wider bold DejaVu face.
  // Leave mixed tokens to the shaper so Latin runs still use Montserrat.
  let family = if cfg!(target_os = "linux")
    && text.starts_with(|c: char| matches!(c, '\u{0600}'..='\u{06ff}'))
    && !text.contains(|c: char| c.is_ascii_alphanumeric())
  {
    "Noto Sans Arabic"
  } else {
    "Montserrat"
  };
  let run = TextRun {
    len: text.len(),
    font: Font {
      family: family.into(),
      weight,
      ..Default::default()
    },
    ..Default::default()
  };
  window
    .text_system()
    .shape_line(text.into(), px(size), &[run], None)
}

fn align(row: &mut [Piece], line: &Line, max: f32, ink: f32) {
  let free = max - ink;
  let shift = LEFT
    + match line.align {
      Align::Start if !line.rtl => 0.,
      Align::Center => free / 2.,
      _ if free < 0. => free / 2.,
      _ => free,
    };
  for piece in row {
    if line.rtl {
      piece.x = ink - piece.x - f32::from(piece.shape.width);
    }
    piece.x += shift;
  }
}

// Shape once per song. A word can span several timed syllables; resizing
// repositions the whole word without touching the shaper or the atlas.
struct Block {
  pieces: Vec<Piece>,
  space: f32,
  step: f32,
  baseline: f32,
  gap: f32,
}

impl Block {
  fn wrap(&mut self, line: &Line, max: f32, top: f32) -> f32 {
    let mut baseline = top + self.gap + self.baseline;
    let mut row = 0;
    let mut start = 0;
    let mut ink = 0.;
    let pieces = &mut self.pieces;
    while start < pieces.len() {
      let mut end = start + 1;
      while end < pieces.len() && !pieces[end].starts_word {
        end += 1;
      }
      let word: f32 = pieces[start..end]
        .iter()
        .map(|p| f32::from(p.shape.width))
        .sum();
      if ink > 0. && ink + self.space + word > max {
        align(&mut pieces[row..start], line, max, ink);
        row = start;
        baseline += self.step;
        ink = 0.;
      }
      if ink > 0. {
        ink += self.space;
      }
      for piece in &mut pieces[start..end] {
        piece.x = ink;
        piece.baseline = baseline;
        ink += f32::from(piece.shape.width);
      }
      start = end;
    }
    align(&mut pieces[row..], line, max, ink);
    baseline - self.baseline + self.step
  }
}

fn shape_song(song: &Song, window: &Window) -> Vec<Vec<Block>> {
  let sample = shape("Hg", 32., FontWeight::SEMIBOLD, window);
  let ascent = f32::from(sample.ascent).round();
  let descent = f32::from(sample.descent).round();
  let baseline = ((ROW - ascent - descent) / 2.).floor() + ascent;
  let faces = [
    (32., FontWeight::SEMIBOLD),
    (24., FontWeight::MEDIUM),
    (25.6, FontWeight::SEMIBOLD),
  ];
  let spaces = faces.map(|(size, weight)| f32::from(shape(" ", size, weight, window).width));
  let mut cache = std::collections::HashMap::new();
  let mut lines = Vec::with_capacity(song.lines.len());
  for line in &song.lines {
    let mut blocks = Vec::new();
    if !line.instrumental {
      for (style, (size, weight)) in faces.iter().copied().enumerate() {
        let mut pieces = Vec::new();
        let mut push = |text, token, starts_word| {
          let glyphs = cache
            .entry((style, text))
            .or_insert_with(|| std::rc::Rc::new(shape(text, size, weight, window)));
          pieces.push(Piece {
            shape: glyphs.clone(),
            token,
            starts_word,
            x: 0.,
            baseline: 0.,
          });
        };
        let subtitle = style == 2;
        if subtitle {
          if let Some(text) = &line.subtitle {
            for word in text.split_whitespace() {
              push(word, None, true);
            }
          }
        } else {
          let mut boundary = true;
          for (i, t) in line.tokens.iter().enumerate() {
            if t.space {
              boundary = true;
            } else if t.background == (style == 1) && !t.text.is_empty() {
              push(t.text.as_str(), Some(i), boundary);
              boundary = false;
            }
          }
        }
        if !pieces.is_empty() {
          blocks.push(Block {
            pieces,
            space: spaces[style],
            step: if subtitle { SUB_ROW } else { ROW },
            baseline: if subtitle { SUB_ROW * 0.78 } else { baseline },
            gap: if subtitle { 8. } else { 0. },
          });
        }
      }
    }
    lines.push(blocks);
  }
  lines
}

impl Renderer {
  pub(super) fn layout(
    &mut self,
    song: &Song,
    width: f32,
    _height: f32,
    window: &mut Window,
    _cx: &mut App,
  ) -> &[motion::Bounds] {
    if self.width == Some(width) {
      return &self.layouts;
    }
    if self.width.is_none() {
      self.lines = shape_song(song, window);
    }
    self.width = Some(width);
    self.layouts.clear();
    let mut top = 32.;
    let max = (width - 2. * LEFT).max(1.);
    for (line, blocks) in song.lines.iter().zip(&mut self.lines) {
      let mut y = if line.instrumental { PAD + 32. } else { PAD };
      for block in blocks {
        y = block.wrap(line, max, y);
      }
      let height = y + PAD;
      self.layouts.push(motion::Bounds { top, height });
      top += height;
    }
    &self.layouts
  }

  #[allow(clippy::too_many_arguments)]
  pub(super) fn paint(
    &self,
    bounds: Bounds<Pixels>,
    song: &Song,
    motion: &Motion,
    _time_ms: f64,
    now_ms: f64,
    window: &mut Window,
    _cx: &mut App,
  ) {
    let h = f32::from(bounds.size.height);
    let (top_fog, bottom_fog) = motion.fog(h, now_ms);
    let fog = |y: f32| {
      (y / top_fog.max(0.01))
        .min((h - y) / bottom_fog.max(0.01))
        .clamp(0., 1.)
    };
    let ox = f32::from(bounds.origin.x);
    let oy = f32::from(bounds.origin.y);
    let scale = window.scale_factor();
    window.with_content_mask(Some(ContentMask { bounds }), |window| {
      for i in motion.visible(&self.layouts, h, now_ms) {
        let line = &song.lines[i];
        let top = self.layouts[i].top + motion.offset(i, now_ms);
        if line.instrumental {
          let max = f32::from(bounds.size.width) - LEFT * 2.;
          let x = ox
            + LEFT
            + match line.align {
              Align::Start => -32. / 6.,
              Align::Center => (max - 32.) / 2.,
              Align::End => max - 32. + 32. / 6.,
            };
          note(
            window,
            x,
            oy + top + PAD,
            fog(top + PAD + 16.),
            motion.instrumental(i, line),
          );
          continue;
        }
        for piece in self.lines[i].iter().flat_map(|b| &b.pieces) {
          let y = top + piece.baseline;
          let alpha = fog(y - f32::from(piece.shape.font_size) * 0.35);
          if alpha <= 0. {
            continue;
          }
          let x = ox + piece.x;
          let baseline = ((oy + y) * scale).round() / scale;
          let token = piece.token.map(|t| &line.tokens[t]);
          let base = match token {
            None => 0.6,
            Some(t) if t.background => 0.234,
            _ => 0.3,
          };
          glyphs(window, &piece.shape, x, baseline, base * alpha, true);
          if let Some(fill) = token
            .filter(|_| song.timed)
            .and_then(|t| motion.highlight(i, t))
            && fill.clear > 0.
            && fill.opacity > 0.
          {
            sweep(window, &piece.shape, x, baseline, line.rtl, alpha, fill);
          }
        }
      }
    });
  }
}

fn glyphs(window: &mut Window, shape: &ShapedLine, x: f32, y: f32, alpha: f32, emoji: bool) {
  let color = white().opacity(alpha);
  let origin = point(px(x), px(y));
  let clip = window.content_mask().bounds;
  for run in &shape.runs {
    for glyph in &run.glyphs {
      let at = origin + glyph.position;
      if at.x + shape.font_size * 2. < clip.left() || at.x - shape.font_size > clip.right() {
        continue;
      }
      if glyph.is_emoji {
        if emoji {
          let _ = window.paint_emoji(at, run.font_id, glyph.id, shape.font_size);
        }
      } else {
        let _ = window.paint_glyph(at, run.font_id, glyph.id, shape.font_size, color);
      }
    }
  }
}

fn rect(x: f32, y: f32, w: f32, h: f32) -> Bounds<Pixels> {
  Bounds::new(point(px(x), px(y)), size(px(w), px(h)))
}

// The glyph atlas takes a solid tint. Only the live edge needs narrow
// coverage bands; the completed part is a single clipped paint.
fn sweep(
  window: &mut Window,
  shape: &ShapedLine,
  x: f32,
  y: f32,
  rtl: bool,
  alpha: f32,
  fill: motion::Highlight,
) {
  let width = f32::from(shape.width).max(1.);
  let opacity = alpha * fill.opacity;
  let solid = fill.solid * width;
  let clear = fill.clear * width + 1.;
  let size = f32::from(shape.font_size);
  if fill.glow_rem > 0. {
    let w = ((solid + clear) * 0.5).clamp(0., width);
    if w > 0. {
      let radius = fill.glow_rem * 16.;
      let shadow = BoxShadow::new(
        px(0.),
        px(0.),
        white().opacity(0.23 * opacity * (radius / 5.).min(1.)),
      )
      .blur_radius(px(radius));
      window.paint_drop_shadows(
        rect(
          if rtl { x + width - w } else { x },
          y - size * 0.68,
          w,
          size * 0.62,
        ),
        px(6.).into(),
        &[shadow],
      );
    }
  }
  if solid >= width {
    glyphs(window, shape, x, y, opacity, false);
    return;
  }
  let scale = window.scale_factor();
  let edge = |d: f32| ((x + if rtl { width - d } else { d }) * scale).round() / scale;
  let mut band = |from: f32, to: f32, amount: f32| {
    let a = edge(from);
    let b = edge(to);
    if a == b {
      return;
    }
    let bounds = rect(a.min(b), y - size * 1.5, (a - b).abs(), size * 2.);
    window.with_content_mask(Some(ContentMask { bounds }), |window| {
      glyphs(window, shape, x, y, amount * opacity, false)
    });
  };
  if solid > 0. {
    band(-size * 0.5, solid, 1.);
  }
  let lo = solid.max(0.);
  let hi = clear.min(width + size * 0.5);
  let steps = ((hi - lo) * scale).ceil().clamp(1., 10.);
  let step = (hi - lo) / steps;
  for n in 0..steps as usize {
    let from = lo + step * n as f32;
    band(
      from,
      from + step,
      ((clear - from - step * 0.5) / (clear - solid).max(0.001)).clamp(0., 1.),
    );
  }
}

fn note(window: &mut Window, x: f32, y: f32, alpha: f32, state: Option<motion::Instrumental>) {
  let p = |a: f32, b: f32| point(px(x + a * 32. / 24.), px(y + b * 32. / 24.));
  let mut path = PathBuilder::fill();
  path.move_to(p(10., 21.));
  for (a, b, c, d) in [
    (7.175, 19.825, 8.35, 21.),
    (6., 17., 6., 18.65),
    (7.175, 14.175, 6., 15.35),
    (10., 13., 8.35, 13.),
    (11.063, 13.138, 10.575, 13.),
    (12., 13.55, 11.551, 13.276),
  ] {
    path.curve_to(p(a, b), p(c, d));
  }
  path.line_to(p(12., 4.));
  path.curve_to(p(13., 3.), p(12., 3.));
  path.line_to(p(17., 3.));
  path.curve_to(p(18., 4.), p(18., 3.));
  path.line_to(p(18., 6.));
  path.curve_to(p(17., 7.), p(18., 7.));
  path.line_to(p(14., 7.));
  path.line_to(p(14., 17.));
  path.curve_to(p(12.825, 19.825), p(14., 18.65));
  path.curve_to(p(10., 21.), p(11.65, 21.));
  path.close();
  let Ok(note) = path.build() else { return };
  if let Some(state) = state {
    // Match the illuminated portion of the note without blurring a whole layer.
    let surface = y + (state.shift + (4. - state.height) / 24.) * 32.;
    let start = surface.max(y + 4.);
    let height = y + 28. - start;
    if height > 0. {
      let shadow = BoxShadow::new(
        px(0.),
        px(0.),
        white().opacity(0.55 * state.opacity * alpha),
      )
      .blur_radius(px(6.7));
      window.paint_drop_shadows(
        rect(x + 9., start, 10., height),
        px(5.0_f32.min(height * 0.5)).into(),
        &[shadow],
      );
    }
  }
  window.paint_path(note.clone(), white().opacity(alpha * 0.3));
  if let Some(state) = state {
    for i in 0..8 {
      let wave = (state.phase_ms * std::f32::consts::TAU / 1250.).cos()
        * ((i as f32 + 0.5) * std::f32::consts::FRAC_PI_2).sin();
      let top = y + (state.shift + (4. - (1. + 0.5 * wave) * state.height) / 24.) * 32.;
      let bounds = rect(x + 8. + i as f32 * 2., top, 2., 32.);
      window.with_content_mask(Some(ContentMask { bounds }), |window| {
        window.paint_path(note.clone(), white().opacity(state.opacity * alpha))
      });
    }
  }
}
