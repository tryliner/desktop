import {
  clamp01,
  drawInstrumentalPulse,
  drawSubtitleCaption,
  easeOutCubic,
  fitFontSize,
  hash01,
  linePlainText,
  pickColor,
  rgba,
  wrapWordsIntoRows,
  type ActiveLineContext,
  type StylizedFrame,
} from "./helpers";

const SERIF = `"Playfair Display", Georgia, "Times New Roman", serif`;
const SANS = `Montserrat, "SF Pro", system-ui, sans-serif`;
const MONO = `"Geist Mono", "Cascadia Mono", Consolas, monospace`;

export function renderKaraokePreview(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height } = frame;
  const baseColor = pickColor(frame, "#ffffff");
  const size = Math.max(11, Math.min(width * 0.068, height * 0.145));
  const left = width * 0.12;
  const maxW = width * 0.76;
  const cy = height * 0.54;
  const gap = size * 2.1;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const prevText = linePlainText(active.prevLine);
  if (prevText) {
    ctx.font = `600 ${size * 0.92}px ${SANS}`;
    ctx.fillStyle = rgba(baseColor, 0.18);
    ctx.fillText(prevText, left, cy - gap, maxW);
  }

  const lineText = linePlainText(active.line);
  ctx.font = `700 ${size}px ${SANS}`;
  let x = left;
  const spaceW = ctx.measureText(" ").width;
  for (const word of active.words) {
    const w = ctx.measureText(word.text).width;
    if (x + w > left + maxW && x > left) break;
    const alpha = word.sung ? 0.35 + 0.65 * easeOutCubic(word.progress) : 0.28;
    ctx.fillStyle = rgba(baseColor, alpha);
    if (word.active) {
      ctx.shadowColor = rgba(baseColor, 0.45);
      ctx.shadowBlur = size * 0.4;
    } else {
      ctx.shadowBlur = 0;
    }
    ctx.fillText(word.text, x, cy);
    x += w + spaceW;
  }
  if (active.words.length === 0 && lineText) {
    ctx.fillStyle = rgba(baseColor, 0.95);
    ctx.fillText(lineText, left, cy, maxW);
  }

  const nextText = linePlainText(active.nextLine);
  if (nextText) {
    ctx.shadowBlur = 0;
    ctx.font = `600 ${size * 0.92}px ${SANS}`;
    ctx.fillStyle = rgba(baseColor, 0.22);
    ctx.fillText(nextText, left, cy + gap, maxW);
  }
  ctx.restore();
}

export function renderSpread(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const color = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      color,
    );
    return;
  }

  const maxW = width * 0.72;
  const baseSize = Math.max(14, Math.min(width * 0.085, height * 0.175, 58));
  const font = `700 ${baseSize}px ${SERIF}`;
  const rows = wrapWordsIntoRows(
    ctx,
    active.words,
    maxW * 0.85,
    font,
    undefined,
    3,
  );
  const lineH = baseSize * 1.28;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const targetRowW = Math.min(
    maxW,
    Math.max(
      width * 0.56,
      ...rows.map((r) => ctx.measureText(r.text).width * 1.18),
    ),
  );

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const widths = row.words.map((w) => ctx.measureText(w.text).width);
    const totalWordW = widths.reduce((sum, w) => sum + w, 0);
    const left = cx - targetRowW / 2;

    if (row.words.length === 1) {
      const w = row.words[0];
      const alpha = w.sung ? 0.98 : 0.42;
      ctx.shadowColor = rgba(color, w.sung ? 0.55 : 0.12);
      ctx.shadowBlur = baseSize * 0.45;
      ctx.fillStyle = rgba(color, alpha);
      ctx.fillText(w.text, cx - widths[0] / 2, y);
      return;
    }

    const gap = Math.max(
      baseSize * 0.25,
      (targetRowW - totalWordW) / (row.words.length - 1),
    );
    let cursor = left;
    row.words.forEach((word, i) => {
      const pop = word.active ? Math.sin(word.progress * Math.PI) * 0.04 : 0;
      const alpha = active.beforeStart ? 0.55 : word.sung ? 0.98 : 0.34;
      ctx.save();
      ctx.translate(cursor + widths[i] / 2, y);
      ctx.scale(1 + pop, 1 + pop);
      ctx.shadowColor = rgba(color, word.sung ? 0.65 : 0.1);
      ctx.shadowBlur = word.sung ? baseSize * 0.48 : 0;
      ctx.fillStyle = rgba(color, alpha);
      ctx.fillText(word.text, -widths[i] / 2, 0);
      ctx.restore();
      cursor += widths[i] + gap;
    });
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + baseSize * 0.35,
      maxW,
      baseSize * 0.45,
      color,
    );
  }
  ctx.restore();
}

export function renderTypewriter(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const color = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      color,
    );
    return;
  }

  const left = width * 0.14;
  const maxW = width * 0.72;
  const size = Math.max(11, Math.min(width * 0.056, height * 0.115, 36));
  const lineH = size * 1.48;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${size}px ${MONO}`;

  // Dimmed previous line wrapped above
  const prevText = linePlainText(active.prevLine);
  let prevRows: string[] = [];
  if (prevText) {
    const words = prevText.split(" ");
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && ctx.measureText(next).width > maxW) {
        prevRows.push(line);
        line = w;
      } else {
        line = next;
      }
    }
    if (line) prevRows.push(line);
    prevRows = prevRows.slice(-2);
  }

  // Typed string of current line driven by word timing
  let typed = "";
  for (let i = 0; i < active.words.length; i++) {
    const w = active.words[i];
    if (!w.sung && !active.beforeStart) break;
    if (active.beforeStart) break;
    if (i > 0) typed += " ";
    if (w.active && w.progress < 0.96) {
      const chars = Math.max(
        1,
        Math.ceil(w.text.length * clamp01(w.progress * 1.15)),
      );
      typed += w.text.slice(0, chars);
      break;
    }
    typed += w.text;
  }
  if (!typed && active.words[0]) {
    typed = active.words[0].text.slice(0, 1);
  }

  const typedRows: string[] = [];
  {
    const words = typed.split(" ");
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && ctx.measureText(next).width > maxW) {
        typedRows.push(line);
        line = w;
      } else {
        line = next;
      }
    }
    if (line) typedRows.push(line);
  }

  const totalRows =
    prevRows.length + typedRows.length + (prevRows.length > 0 ? 0.35 : 0);
  let y = cy - ((totalRows - 1) * lineH) / 2;

  ctx.fillStyle = rgba(color, 0.32);
  for (const row of prevRows) {
    ctx.fillText(row, left, y, maxW);
    y += lineH;
  }
  if (prevRows.length > 0) y += lineH * 0.35;

  ctx.fillStyle = rgba(color, 0.96);
  ctx.shadowColor = rgba(color, 0.35);
  ctx.shadowBlur = size * 0.35;
  typedRows.forEach((row, idx) => {
    ctx.fillText(row, left, y, maxW);
    if (idx === typedRows.length - 1) {
      const blink = Math.floor(now / 420) % 2 === 0;
      if (blink) {
        const w = ctx.measureText(row).width;
        ctx.fillRect(
          left + w + size * 0.12,
          y - size * 0.52,
          Math.max(2, size * 0.14),
          size * 1.04,
        );
      }
    }
    y += lineH;
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      y + size * 0.5,
      maxW,
      size * 0.55,
      color,
    );
  }
  ctx.restore();
}

export function renderNeon(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const neonHex = pickColor(frame, "#ff6ad5");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      neonHex,
    );
    return;
  }

  const maxW = width * 0.82;
  const baseSize = Math.max(13, Math.min(width * 0.068, height * 0.155, 52));
  const font = `700 ${baseSize}px ${SANS}`;
  const rows = wrapWordsIntoRows(ctx, active.words, maxW, font, undefined, 3);
  const lineH = baseSize * 1.38;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const spaceW = ctx.measureText(" ").width;

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const totalW = ctx.measureText(row.text).width;
    let x = cx - totalW / 2;
    for (const word of row.words) {
      const w = ctx.measureText(word.text).width;
      if (word.sung && !active.beforeStart) {
        const pulse = word.active
          ? 1 + 0.15 * Math.sin(word.progress * Math.PI)
          : 1;
        ctx.save();
        ctx.shadowColor = rgba(neonHex, 0.95);
        ctx.shadowBlur = baseSize * 0.72 * pulse;
        ctx.fillStyle = rgba(neonHex, 0.95);
        ctx.fillText(word.text, x, y);
        ctx.shadowBlur = baseSize * 0.25;
        ctx.fillStyle = "rgba(255, 240, 252, 0.96)";
        ctx.fillText(word.text, x, y);
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.fillText(word.text, x, y);
      }
      x += w + spaceW;
    }
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + baseSize * 0.35,
      maxW,
      baseSize * 0.45,
      neonHex,
    );
  }
  ctx.restore();
}

export function renderEcho(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const pink = pickColor(frame, "#ff5ec4");
  const cyan = "#64e9ff";
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      pink,
    );
    return;
  }

  const maxW = width * 0.8;
  const size = Math.max(14, Math.min(width * 0.082, height * 0.175, 56));
  const font = `700 ${size}px ${SANS}`;
  const visibleWords = active.beforeStart
    ? active.words
    : active.words.filter((w) => w.sung);
  const shown =
    visibleWords.length > 0 ? visibleWords : active.words.slice(0, 1);
  const rows = wrapWordsIntoRows(ctx, shown, maxW, font, undefined, 2);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const prevText = linePlainText(active.prevLine);
  if (prevText) {
    const prevSize = Math.max(9, size * 0.44);
    ctx.font = `500 ${prevSize}px ${SANS}`;
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fillText(prevText, cx, cy - size * 1.45, maxW * 0.8);
  }

  ctx.font = font;
  ctx.textAlign = "left";
  const spaceW = ctx.measureText(" ").width;
  const lineH = size * 1.28;
  const startY = cy + size * 0.1 - ((rows.length - 1) * lineH) / 2;

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const totalW = ctx.measureText(row.text).width;
    let x = cx - totalW / 2;

    for (const word of row.words) {
      const w = ctx.measureText(word.text).width;
      const isRecent = word.active || word.index >= active.activeWordIndex - 1;
      if (isRecent) {
        const wave = Math.sin(now * 0.008 + word.index) * size * 0.06;
        // Echo ghosts
        ctx.save();
        ctx.fillStyle = rgba(cyan, 0.34);
        ctx.fillText(word.text, x + size * 0.11 + wave, y + size * 0.07);
        ctx.shadowColor = rgba(pink, 0.88);
        ctx.shadowBlur = size * 0.48;
        ctx.fillStyle = rgba(pink, 0.72);
        ctx.fillText(word.text, x - size * 0.08, y - size * 0.03);
        ctx.restore();
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.97)";
      ctx.fillText(word.text, x, y);
      x += w + spaceW;
    }
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + size * 0.45,
      maxW,
      size * 0.42,
    );
  }
  ctx.restore();
}

export function renderGlitch(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const baseColor = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      "#39f0ff",
    );
    return;
  }

  const maxW = width * 0.82;
  const size = Math.max(14, Math.min(width * 0.078, height * 0.175, 56));
  const font = `800 ${size}px ${SANS}`;
  const shown = active.beforeStart
    ? active.words
    : active.words.filter((w) => w.sung);
  const wordsToShow = shown.length > 0 ? shown : active.words.slice(0, 1);
  const rows = wrapWordsIntoRows(ctx, wordsToShow, maxW, font, undefined, 2);
  const lineH = size * 1.28;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const spaceW = ctx.measureText(" ").width;
  const tick = Math.floor(now / 65);

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const totalW = ctx.measureText(row.text).width;
    let x = cx - totalW / 2;

    for (const word of row.words) {
      const w = ctx.measureText(word.text).width;
      if (word.active) {
        const jx = (hash01(tick + word.index * 7) - 0.5) * size * 0.28;
        const jy = (hash01(tick * 3 + word.index) - 0.5) * size * 0.12;
        const sliceH = size * 0.45;
        // Cyan split top slice
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - size, y - size, w + size * 2, size);
        ctx.clip();
        ctx.fillStyle = "rgba(40, 240, 255, 0.85)";
        ctx.fillText(word.text, x - size * 0.1 + jx, y + jy);
        ctx.restore();

        // Magenta split bottom slice
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - size, y - sliceH * 0.15, w + size * 2, size);
        ctx.clip();
        ctx.fillStyle = "rgba(255, 45, 165, 0.85)";
        ctx.fillText(word.text, x + size * 0.11 - jx, y - jy);
        ctx.restore();

        // Crisp white core sliced slightly
        ctx.save();
        ctx.fillStyle = rgba(baseColor, 0.98);
        ctx.fillText(word.text, x + jx * 0.35, y);
        ctx.restore();

        // Horizontal scan glitch bar
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        const barY = y + (hash01(tick * 11) - 0.5) * size * 0.65;
        ctx.fillRect(
          x - size * 0.08,
          barY,
          w + size * 0.16,
          Math.max(1.5, size * 0.06),
        );
      } else {
        ctx.fillStyle = rgba(baseColor, 0.94);
        ctx.fillText(word.text, x, y);
      }
      x += w + spaceW;
    }
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + size * 0.4,
      maxW,
      size * 0.44,
      baseColor,
    );
  }
  ctx.restore();
}

export function renderSoftBlur(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const color = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      color,
    );
    return;
  }

  const maxW = width * 0.78;
  const size = Math.max(13, Math.min(width * 0.072, height * 0.16, 48));
  const font = `italic 500 ${size}px ${SERIF}`;
  const rows = wrapWordsIntoRows(ctx, active.words, maxW, font, undefined, 3);
  const lineH = size * 1.38;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const spaceW = ctx.measureText(" ").width;

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const totalW = ctx.measureText(row.text).width;
    let x = cx - totalW / 2;

    for (const word of row.words) {
      const w = ctx.measureText(word.text).width;
      const focus = active.beforeStart
        ? 0.15
        : word.sung
          ? easeOutCubic(
              clamp01(word.progress * 1.8 + (word.active ? 0.25 : 1)),
            )
          : 0;
      const blurPx = (1 - focus) * Math.max(3, size * 0.16);
      const alpha = 0.22 + focus * 0.75;
      ctx.save();
      if ("filter" in ctx) {
        ctx.filter = blurPx > 0.35 ? `blur(${blurPx.toFixed(1)}px)` : "none";
      }
      ctx.fillStyle = rgba(color, alpha);
      ctx.fillText(word.text, x, y);
      ctx.restore();
      x += w + spaceW;
    }
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + size * 0.4,
      maxW,
      size * 0.46,
      color,
    );
  }
  ctx.restore();
}

export function renderFlickerSerif(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const color = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      color,
    );
    return;
  }

  const word = active.activeWord?.text ?? linePlainText(active.line);
  const text = word.toUpperCase();
  const baseSize = Math.max(15, Math.min(width * 0.1, height * 0.22, 66));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `600 ${s}px ${SERIF}`,
    width * 0.78,
    baseSize,
    13,
  );
  const flicker =
    0.78 +
    0.22 * hash01(Math.floor(now / 55)) * (0.75 + 0.25 * Math.sin(now * 0.023));

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.68, 1.24);
  ctx.font = `600 ${size}px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = rgba(color, 0.9 * flicker);
  ctx.shadowBlur = size * 0.55;
  ctx.fillStyle = rgba(color, 0.92 * flicker);
  ctx.fillText(text, 0, 0);
  ctx.shadowBlur = size * 0.18;
  ctx.fillStyle = rgba(color, flicker);
  ctx.fillText(text, 0, 0);
  ctx.restore();

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 1.05,
      width * 0.75,
      size * 0.34,
      color,
    );
  }
}

export function renderMinimalFocus(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const color = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      color,
    );
    return;
  }

  const maxW = width * 0.8;
  const mainSize = Math.max(12, Math.min(width * 0.062, height * 0.135, 44));
  const line1 = linePlainText(active.line);
  const line2 = linePlainText(active.nextLine);
  const line3 = linePlainText(active.nextNextLine);

  const slide =
    (1 - easeOutCubic(clamp01(active.elapsedMs / 240))) * mainSize * 0.55;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const fitted1 = fitFontSize(
    ctx,
    line1,
    (s) => `700 ${s}px ${SANS}`,
    maxW,
    mainSize,
    11,
  );
  ctx.font = `700 ${fitted1}px ${SANS}`;
  ctx.fillStyle = rgba(color, 0.98);
  ctx.shadowColor = rgba(color, 0.28);
  ctx.shadowBlur = fitted1 * 0.35;
  ctx.fillText(line1, cx, cy - mainSize * 0.65 + slide, maxW);

  ctx.shadowBlur = 0;
  if (line2) {
    const s2 = fitted1 * 0.58;
    ctx.font = `500 ${s2}px ${SANS}`;
    ctx.fillStyle = rgba(color, 0.45);
    ctx.fillText(line2, cx, cy + mainSize * 0.38 + slide * 0.7, maxW);
  }
  if (line3) {
    const s3 = fitted1 * 0.72;
    ctx.font = `600 ${s3}px ${SANS}`;
    ctx.fillStyle = rgba(color, 0.58);
    ctx.fillText(line3, cx, cy + mainSize * 1.25 + slide * 0.5, maxW);
  }

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + mainSize * 2.15,
      maxW,
      fitted1 * 0.42,
      color,
    );
  }
  ctx.restore();
}
