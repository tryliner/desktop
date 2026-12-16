//! Corresponds to Liner's Canvas buildLines and tokens passes.
use unicode_script::{Script, UnicodeScript};
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Align {
  Start,
  End,
  Center,
}

pub struct Part {
  text: String,
  start_ms: f64,
  duration_ms: f64,
  background: bool,
}

pub(super) struct Token {
  pub text: String,
  pub start_ms: f64,
  pub duration_ms: f64,
  pub background: bool,
  pub space: bool,
}

fn millis(ms: f64) -> f64 {
  if ms.is_finite() { ms.max(0.) } else { 0. }
}

impl Part {
  pub fn new(start_ms: f64, duration_ms: f64, text: &str) -> Self {
    Self {
      text: text.into(),
      start_ms: millis(start_ms),
      duration_ms: millis(duration_ms),
      background: false,
    }
  }
  pub fn background(mut self) -> Self {
    self.background = true;
    self
  }
  fn split(&self, out: &mut Vec<Token>, line_synced: bool) {
    // Canvas apportions milliseconds in JS string units, not UTF-8 bytes.
    let count = self
      .text
      .chars()
      .filter(|c| !c.is_whitespace())
      .map(char::len_utf16)
      .sum::<usize>()
      .max(1);
    let at =
      |offset: usize| self.start_ms + (self.duration_ms * offset as f64 / count as f64).round();
    let mut offset = 0;
    let mut word = 0;
    let mut tail = self.text.as_str();
    while let Some(c) = tail.chars().next() {
      let space = c.is_whitespace();
      let n = tail
        .find(|ch: char| ch.is_whitespace() != space)
        .unwrap_or(tail.len());
      let (chunk, rest) = tail.split_at(n);
      tail = rest;
      let (start_ms, duration_ms) = if space {
        (0., 0.)
      } else if line_synced {
        word += 1;
        (self.start_ms + (word - 1) as f64 * 50., 0.)
      } else {
        let start = at(offset);
        offset += chunk.encode_utf16().count();
        (start, at(offset) - start)
      };
      out.push(Token {
        text: chunk.into(),
        start_ms,
        duration_ms,
        space,
        background: self.background,
      });
    }
  }
}

pub struct Line {
  pub(super) start_ms: f64,
  pub(super) duration_ms: f64,
  pub(super) end_ms: f64,
  pub(super) next_start_ms: f64,
  pub(super) tokens: Vec<Token>,
  pub(super) align: Align,
  pub(super) rtl: bool,
  pub(super) instrumental: bool,
  pub(super) subtitle: Option<String>,
  rich: bool,
}
fn rtl(words: &str) -> bool {
  use Script::*;
  for c in words.chars() {
    match c.script() {
      Arabic | Hebrew | Syriac | Thaana | Nko | Adlam | Mandaic | Hanifi_Rohingya | Samaritan
      | Yezidi | Mende_Kikakui | Old_Hungarian => return true,
      Latin | Greek | Cyrillic | Han | Hangul | Hiragana | Katakana => return false,
      _ => {}
    }
  }
  false
}
impl Line {
  pub fn new(start_ms: f64, duration_ms: f64, text: &str) -> Self {
    let part = Part::new(start_ms, duration_ms, text);
    let mut tokens = Vec::new();
    part.split(&mut tokens, true);
    Self {
      start_ms: part.start_ms,
      duration_ms: part.duration_ms,
      end_ms: part.start_ms + part.duration_ms,
      next_start_ms: f64::INFINITY,
      tokens,
      align: Align::Start,
      rtl: rtl(text),
      instrumental: false,
      subtitle: None,
      rich: false,
    }
  }
  pub fn parts(mut self, parts: Vec<Part>) -> Self {
    if !parts.is_empty() && !self.instrumental {
      self.tokens.clear();
      self.rich = parts.iter().any(|p| p.duration_ms > 0.);
      for p in parts {
        p.split(&mut self.tokens, false);
      }
    }
    self
  }
  pub fn subtitle(mut self, s: &str) -> Self {
    self.subtitle = (!s.trim().is_empty()).then(|| s.trim().into());
    self
  }
  pub fn align(mut self, a: Align) -> Self {
    self.align = a;
    self
  }
  pub fn instrumental(mut self) -> Self {
    self.instrumental = true;
    self.tokens.clear();
    self.rich = false;
    self
  }
}

pub struct Song {
  pub(super) lines: Vec<Line>,
  pub(super) timed: bool,
  pub(super) shift_ms: f64,
}
impl Song {
  pub fn new(mut lines: Vec<Line>) -> Self {
    lines.sort_by(|a, b| a.start_ms.total_cmp(&b.start_ms));
    let mut next = f64::INFINITY;
    for l in lines.iter_mut().rev() {
      l.next_start_ms = next;
      next = l.start_ms;
    }
    Self {
      timed: lines
        .iter()
        .any(|l| l.start_ms != 0. || l.duration_ms != 0.),
      shift_ms: if lines.iter().any(|l| l.rich) {
        150.
      } else {
        115.
      },
      lines,
    }
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn whitespace_and_utf16() {
    let l = Line::new(0., 900., "🎧 x").parts(vec![Part::new(0., 900., "🎧  x").background()]);
    assert_eq!(l.tokens[0].duration_ms, 600.);
    assert_eq!(l.tokens[1].text, "  ");
    assert_eq!(l.tokens[2].start_ms, 600.);
    assert!(l.tokens[2].background);
    assert_eq!(Song::new(vec![l]).shift_ms, 150.);
  }
  #[test]
  fn line_synced() {
    let s = Song::new(vec![
      Line::new(500., 100., "").instrumental(),
      Line::new(0., 0., "… שלום world"),
    ]);
    assert!(s.lines[0].rtl);
    assert_eq!(s.lines[0].tokens[4].start_ms, 100.);
    assert_eq!(s.lines[0].next_start_ms, 500.);
    assert_eq!(s.shift_ms, 115.);
    assert!(!Song::new(vec![]).timed);
  }
}
