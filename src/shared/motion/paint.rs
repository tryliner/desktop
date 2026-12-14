use gpui::{Div, Styled, canvas, div, img, point, prelude::*, px, relative};

use super::Frame;

impl Frame {
  pub fn apply<T: Styled>(self, element: T) -> T {
    element.relative().top(px(self.y)).opacity(self.opacity)
  }

  /// Keep the layout box fixed while the artwork scales about its center.
  pub fn artwork(self, sharp: &'static str, soft: &'static str, radius: f32) -> Div {
    let image = |path| {
      img(path)
        .absolute()
        .left(relative((1. - self.scale) / 2.))
        .top(relative((1. - self.scale) / 2.))
        .size(relative(self.scale))
        .rounded(px(radius))
    };
    // Compensate for source-over blending under a translucent parent.
    let sharp_weight = (1. - self.blur) / (1. - self.opacity * self.blur).max(0.001);
    div()
      .relative()
      .child(image(sharp).opacity(sharp_weight))
      .when(self.blur > 0., |cover| {
        cover.child(image(soft).opacity(self.blur))
      })
  }

  /// Soften a single line using the glyph atlas. Only the original line takes
  /// part in layout and accessibility. No framebuffer copy or CPU raster pass.
  pub fn label(self, text: impl Into<gpui::SharedString>) -> Div {
    let text = text.into();
    let blur = self.blur;
    div()
      .relative()
      .child(div().opacity(1. - blur).child(text.clone()))
      .when(blur > 0.01 && self.opacity > 0., |label| {
        label.child(
          canvas(
            |_, _, _| (),
            move |bounds, _, window, cx| {
              const SAMPLES: usize = 12;
              let style = window.text_style();
              let mut run = style.to_run(text.len());
              run.color.a *= blur / SAMPLES as f32;
              let size = style.font_size.to_pixels(window.rem_size());
              let line = window.text_system().shape_line(text, size, &[run], None);
              let height = window.line_height();
              // Golden-angle disk, with more weight near the center.
              for i in 0..SAMPLES {
                let angle = i as f32 * 2.399963;
                let radius = (i as f32 + 0.5) / SAMPLES as f32 * 5. * blur.sqrt();
                let offset = point(px(radius * angle.cos()), px(radius * angle.sin()));
                let _ = line.paint(
                  bounds.origin + offset,
                  height,
                  style.text_align,
                  Some(bounds.size.width),
                  window,
                  cx,
                );
              }
            },
          )
          .absolute()
          .inset_0(),
        )
      })
  }
}
