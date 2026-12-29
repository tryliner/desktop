import {
  clamp01,
  drawFisheyeWarp,
  drawInstrumentalPulse,
  drawSubtitleCaption,
  easeOutBack,
  fitFontSize,
  hash01,
  linePlainText,
  pickColor,
  rgba,
  wrapWordsIntoRows,
  type ActiveLineContext,
  type StylizedFrame,
} from "./helpers";

const ROUNDED = `Rubik, Montserrat, "SF Pro", system-ui, sans-serif`;
const CONDENSED = `Anton, Impact, "Roboto Flex", sans-serif`;
const PIXEL = `"Press Start 2P", "Geist Mono", monospace`;
const WIDE = `Montserrat, "Roboto Flex", system-ui, sans-serif`;

/**
 * Rain: Signature stacked centered bold rounded white words curved in a spherical
 * dome/fisheye warp with organic raindrop/grunge texture speckles and soft white bloom
 * (matching Screenshot 2 "Rain" and Screenshot 4 live desktop overlay!).
 */
export function renderRain(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, dpr, now } = frame;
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

  const visibleWords = active.beforeStart
    ? active.words
    : active.words.filter((w) => w.sung);
  const words =
    visibleWords.length > 0 ? visibleWords : active.words.slice(0, 1);

  const minDim = Math.min(width, height);
  const baseSize = Math.max(16, Math.min(minDim * 0.22, width * 0.135, 76));

  drawFisheyeWarp(ctx, width, height, dpr, 0.92, (sctx) => {
    const maxW = width * 0.56;
    const rows = wrapWordsIntoRows(
      sctx,
      words,
      maxW,
      `800 ${baseSize}px ${ROUNDED}`,
      (t) => t.toLowerCase(),
      4,
    );
    const fontSize = Math.min(
      baseSize,
      ...rows.map((row) =>
        fitFontSize(
          sctx,
          row.text,
          (s) => `800 ${s}px ${ROUNDED}`,
          maxW,
          baseSize,
          13,
        ),
      ),
    );
    const lineH = fontSize * 1.02;
    const startY = cy - ((rows.length - 1) * lineH) / 2;

    sctx.save();
    sctx.font = `800 ${fontSize}px ${ROUNDED}`;
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";

    rows.forEach((row, rIdx) => {
      const y = startY + rIdx * lineH;
      const isLastRow = rIdx === rows.length - 1;
      const pop =
        isLastRow && active.activeWord
          ? 0.92 + 0.08 * easeOutBack(clamp01(active.activeWord.progress * 2.2))
          : 1;
      sctx.save();
      sctx.translate(cx, y);
      sctx.scale(pop, pop);
      sctx.shadowColor = rgba(color, 0.65);
      sctx.shadowBlur = fontSize * 0.42;
      sctx.fillStyle = rgba(color, 0.97);
      sctx.fillText(row.text, 0, 0);
      sctx.restore();
    });

    // Organic raindrop / grunge negative speckles carved subtly across letters
    sctx.globalCompositeOperation = "destination-out";
    const speckCount = frame.preview ? 32 : 54;
    const seedBase = active.lineIndex * 101;
    for (let i = 0; i < speckCount; i++) {
      const rx = cx + (hash01(seedBase + i * 3.1) - 0.5) * maxW * 1.25;
      const ry =
        cy + (hash01(seedBase + i * 7.7) - 0.5) * lineH * rows.length * 1.1;
      const r = Math.max(
        0.7,
        fontSize * (0.015 + hash01(seedBase + i * 13) * 0.032),
      );
      sctx.fillStyle = `rgba(0,0,0,${(0.22 + hash01(i * 5) * 0.35).toFixed(2)})`;
      sctx.beginPath();
      sctx.arc(rx, ry, r, 0, Math.PI * 2);
      sctx.fill();
    }
    sctx.restore();
  });

  // Subtle floating luminous rain specks outside text
  ctx.save();
  const moteCount = frame.preview ? 14 : 24;
  for (let i = 0; i < moteCount; i++) {
    const angle = hash01(i * 19.3 + active.lineIndex) * Math.PI * 2;
    const dist =
      minDim * (0.28 + hash01(i * 29.1) * 0.24) + Math.sin(now * 0.002 + i) * 4;
    const mx = cx + Math.cos(angle) * dist * 1.12;
    const my =
      cy + Math.sin(angle) * dist * 0.85 + ((now * 0.018 + i * 17) % 18) - 9;
    const alpha = 0.22 + 0.45 * hash01(i * 7 + Math.floor(now / 180));
    ctx.fillStyle = rgba(color, alpha);
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(0.8, minDim * 0.0045), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      height * 0.84,
      width * 0.72,
      baseSize * 0.32,
      color,
    );
  }
}

/**
 * Fisheye Tube: Stacked centered uppercase neon pink/magenta text wrapped in a
 * heavy barrel fisheye lens warp with dreamy phosphor CRT glow.
 */
export function renderFisheyeTube(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, dpr, now } = frame;
  const pink = pickColor(frame, "#ff3fa4");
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

  const shown = active.beforeStart
    ? active.words
    : active.words.filter((w) => w.sung);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);
  const minDim = Math.min(width, height);
  const baseSize = Math.max(16, Math.min(minDim * 0.22, width * 0.135, 76));

  drawFisheyeWarp(ctx, width, height, dpr, 1.12, (sctx) => {
    const maxW = width * 0.56;
    const rows = wrapWordsIntoRows(
      sctx,
      words,
      maxW,
      `900 ${baseSize}px ${ROUNDED}`,
      (t) => t.toUpperCase(),
      3,
    );
    const fontSize = Math.min(
      baseSize,
      ...rows.map((row) =>
        fitFontSize(
          sctx,
          row.text,
          (s) => `900 ${s}px ${ROUNDED}`,
          maxW,
          baseSize,
          13,
        ),
      ),
    );
    const lineH = fontSize * 1.04;
    const startY = cy - ((rows.length - 1) * lineH) / 2;

    sctx.save();
    sctx.font = `900 ${fontSize}px ${ROUNDED}`;
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";

    rows.forEach((row, rIdx) => {
      const y = startY + rIdx * lineH;
      // Outer deep magenta phosphor bloom
      sctx.shadowColor = rgba(pink, 0.95);
      sctx.shadowBlur = fontSize * 0.72;
      sctx.fillStyle = rgba(pink, 0.92);
      sctx.fillText(row.text, cx, y);
      // Hot neon core
      sctx.shadowBlur = fontSize * 0.24;
      sctx.fillStyle = "rgba(255, 195, 232, 0.92)";
      sctx.fillText(row.text, cx, y);
    });
    sctx.restore();
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      height * 0.85,
      width * 0.72,
      baseSize * 0.3,
      pink,
    );
  }
}

/**
 * CRT: Bold condensed uppercase glowing hot-pink/violet text with horizontal CRT
 * scanlines, phosphor bloom, and ghost letter echoes on the flanks.
 */
export function renderCrt(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const magenta = pickColor(frame, "#ff68df");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      magenta,
    );
    return;
  }

  const word = (
    active.activeWord?.text ?? linePlainText(active.line)
  ).toUpperCase();
  const prevWord =
    active.activeWordIndex > 0
      ? active.words[active.activeWordIndex - 1]?.text.toUpperCase()
      : "";
  const nextWord =
    active.activeWordIndex + 1 < active.words.length
      ? active.words[active.activeWordIndex + 1]?.text.toUpperCase()
      : "";

  const baseSize = Math.max(22, Math.min(width * 0.21, height * 0.42, 112));
  const size = fitFontSize(
    ctx,
    word,
    (s) => `400 ${s}px ${CONDENSED}`,
    width * 0.68,
    baseSize,
    16,
  );
  const jitterY = Math.sin(now * 0.04) * 0.7;

  ctx.save();
  ctx.font = `400 ${size}px ${CONDENSED}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const wordW = ctx.measureText(word).width;
  // Lateral ghost trailing letters (classic CRT persistence)
  ctx.fillStyle = rgba(magenta, 0.28);
  ctx.shadowColor = rgba(magenta, 0.6);
  ctx.shadowBlur = size * 0.28;
  if (prevWord) {
    ctx.fillText(prevWord.slice(-2), cx - wordW * 0.56, cy + jitterY);
  } else {
    ctx.fillText(word.slice(0, 1), cx - wordW * 0.52, cy + jitterY);
  }
  if (nextWord) {
    ctx.fillText(nextWord.slice(0, 2), cx + wordW * 0.56, cy + jitterY);
  } else {
    ctx.fillText(word.slice(-1), cx + wordW * 0.52, cy + jitterY);
  }

  // Main phosphor word
  ctx.shadowColor = rgba(magenta, 0.98);
  ctx.shadowBlur = size * 0.58;
  ctx.fillStyle = rgba(magenta, 0.95);
  ctx.fillText(word, cx, cy + jitterY);
  ctx.shadowBlur = size * 0.16;
  ctx.fillStyle = "rgba(255, 224, 250, 0.95)";
  ctx.fillText(word, cx, cy + jitterY);

  // Subtle horizontal CRT scanlines
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(0, 0, 0, 0.26)";
  const step = Math.max(2, Math.round(size * 0.075));
  const bandTop = cy - size * 0.72;
  const bandBottom = cy + size * 0.72;
  for (let y = bandTop; y <= bandBottom; y += step * 2) {
    ctx.fillRect(cx - width * 0.46, y, width * 0.92, step * 0.75);
  }

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 0.85,
      width * 0.76,
      size * 0.24,
      magenta,
    );
  }
  ctx.restore();
}

/**
 * VHS: Retro blocky pixel/arcade white uppercase font with sharp cobalt-blue
 * offset shadow — large lead word on left, remaining words stacked tightly on right!
 */
export function renderVhs(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const white = pickColor(frame, "#ffffff");
  const shadowBlue = "#1a28e8";
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      white,
    );
    return;
  }

  const words = active.words;
  const lead = (words[0]?.text ?? linePlainText(active.line)).toUpperCase();
  const rest = words.slice(1).map((w) => w.text.toUpperCase());

  const hasSplit = rest.length > 0;
  const leadBase = Math.max(16, Math.min(width * 0.12, height * 0.28, 66));
  const leadSize = fitFontSize(
    ctx,
    lead,
    (s) => `400 ${s}px ${PIXEL}`,
    hasSplit ? width * 0.46 : width * 0.82,
    leadBase,
    11,
  );

  const offset = Math.max(2, leadSize * 0.11);
  const trackingJitter =
    hash01(Math.floor(now / 140)) > 0.92 ? (hash01(now) - 0.5) * 4 : 0;

  ctx.save();
  ctx.textBaseline = "middle";

  if (!hasSplit) {
    ctx.translate(cx + trackingJitter, cy);
    ctx.scale(0.72, 1.38);
    ctx.font = `400 ${leadSize}px ${PIXEL}`;
    ctx.textAlign = "center";
    ctx.fillStyle = shadowBlue;
    ctx.fillText(lead, offset, offset);
    ctx.fillStyle = rgba(white, 0.98);
    ctx.fillText(lead, 0, 0);
    ctx.restore();
    return;
  }

  // Split arcade layout: giant left word + stacked right rows
  const rightRow1 = rest[0] ?? "";
  const rightRow2 = rest.slice(1).join(" ");
  const smallSize = Math.max(8, leadSize * 0.44);

  ctx.font = `400 ${leadSize}px ${PIXEL}`;
  const leadVisualW = ctx.measureText(lead).width * 0.62;
  ctx.font = `400 ${smallSize}px ${PIXEL}`;
  const rightVisualW =
    Math.max(
      ctx.measureText(rightRow1).width,
      ctx.measureText(rightRow2).width,
    ) * 0.65;
  const gap = Math.max(8, leadSize * 0.35);
  const totalW = Math.min(width * 0.88, leadVisualW + gap + rightVisualW);
  const startX = cx - totalW / 2 + trackingJitter;

  // Draw lead word stretched tall like VHS OSD
  ctx.save();
  ctx.translate(startX, cy);
  ctx.scale(0.62, 1.48);
  ctx.font = `400 ${leadSize}px ${PIXEL}`;
  ctx.textAlign = "left";
  ctx.fillStyle = shadowBlue;
  ctx.fillText(lead, offset, offset * 0.7);
  ctx.fillStyle = rgba(white, 0.98);
  ctx.fillText(lead, 0, 0);
  ctx.restore();

  // Draw right stacked rows
  const rightX = startX + leadVisualW + gap;
  const rows = rightRow2 ? [rightRow1, rightRow2] : [rightRow1];
  const rowGap = smallSize * 1.95;
  const rStartY = cy - ((rows.length - 1) * rowGap) / 2;

  rows.forEach((rowText, idx) => {
    const ry = rStartY + idx * rowGap;
    ctx.save();
    ctx.translate(rightX, ry);
    ctx.scale(0.65, 1.42);
    ctx.font = `400 ${smallSize}px ${PIXEL}`;
    ctx.textAlign = "left";
    ctx.fillStyle = shadowBlue;
    ctx.fillText(rowText, offset * 0.75, offset * 0.55);
    ctx.fillStyle = rgba(white, 0.96);
    ctx.fillText(rowText, 0, 0);
    ctx.restore();
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + leadSize * 1.15,
      width * 0.8,
      smallSize * 0.85,
      white,
    );
  }
  ctx.restore();
}

/**
 * Teal Sweep: Futuristic wide geometric uppercase cyan/teal glowing stacked words
 * with a sharp horizontal teal light-flare sweeping across the active line.
 */
export function renderTealSweep(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const teal = pickColor(frame, "#3fffe2");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      teal,
    );
    return;
  }

  const maxW = width * 0.7;
  const baseSize = Math.max(14, Math.min(width * 0.088, height * 0.185, 58));
  const rows = wrapWordsIntoRows(
    ctx,
    active.words,
    maxW * 0.72,
    `900 ${baseSize}px ${WIDE}`,
    (t) => t.toUpperCase(),
    3,
  );
  const lineH = baseSize * 1.05;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  ctx.save();
  // Subtle ambient teal horizon scan glow
  const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, width * 0.45);
  bgGrad.addColorStop(0, rgba(teal, 0.14));
  bgGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  let flareY = cy;
  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const isActiveRow = row.words.some((w) => w.active);
    if (isActiveRow) flareY = y;
    const rowSung = active.beforeStart || row.words.some((w) => w.sung);

    ctx.save();
    ctx.translate(cx, y);
    ctx.scale(1.26, 0.88);
    const size = fitFontSize(
      ctx,
      row.text,
      (s) => `900 ${s}px ${WIDE}`,
      maxW * 0.78,
      baseSize,
      11,
    );
    ctx.font = `900 ${size}px ${WIDE}`;
    ctx.shadowColor = rgba(teal, rowSung ? 0.95 : 0.35);
    ctx.shadowBlur = size * (isActiveRow ? 0.85 : 0.45);
    ctx.fillStyle = rgba(teal, rowSung ? 0.96 : 0.42);
    ctx.fillText(row.text, 0, 0);
    if (isActiveRow) {
      ctx.shadowBlur = size * 0.2;
      ctx.fillStyle = "rgba(220, 255, 250, 0.9)";
      ctx.fillText(row.text, 0, 0);
    }
    ctx.restore();
  });

  // Razor-sharp horizontal teal light flare sweeping across active row
  const sweepPhase = (now * 0.0012) % 1;
  const flareX = cx + (sweepPhase - 0.5) * width * 0.25;
  const flareGrad = ctx.createLinearGradient(
    flareX - width * 0.32,
    flareY,
    flareX + width * 0.32,
    flareY,
  );
  flareGrad.addColorStop(0, "rgba(63,255,226,0)");
  flareGrad.addColorStop(0.5, rgba(teal, 0.88));
  flareGrad.addColorStop(1, "rgba(63,255,226,0)");
  ctx.fillStyle = flareGrad;
  ctx.fillRect(cx - width * 0.42, flareY - 1.2, width * 0.84, 2.4);

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + baseSize * 0.5,
      maxW,
      baseSize * 0.4,
      teal,
    );
  }
  ctx.restore();
}

/**
 * Prism Rows: Stacked bold condensed white words with a horizontal chromatic
 * motion-blur / prism smear trailing off to the left.
 */
export function renderPrismRows(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const white = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      white,
    );
    return;
  }

  const shown = active.beforeStart
    ? active.words.slice(0, 3)
    : active.words.filter((w) => w.sung).slice(-3);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);

  const baseSize = Math.max(15, Math.min(width * 0.11, height * 0.22, 66));
  const lineH = baseSize * 0.94;
  const startY = cy - ((words.length - 1) * lineH) / 2;
  const smearWave = 1 + 0.25 * Math.sin(now * 0.005);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  words.forEach((word, idx) => {
    const text = word.text.toUpperCase();
    const y = startY + idx * lineH;
    const size = fitFontSize(
      ctx,
      text,
      (s) => `400 ${s}px ${CONDENSED}`,
      width * 0.62,
      baseSize * (idx === words.length - 1 ? 1.08 : 0.94),
      13,
    );
    ctx.font = `400 ${size}px ${CONDENSED}`;

    // Horizontal chromatic prism smear trailing to the left
    const layers = 7;
    for (let s = layers; s >= 1; s--) {
      const frac = s / layers;
      const offsetX = -frac * size * 1.15 * smearWave;
      const tint =
        s % 3 === 0
          ? rgba("#60b8ff", 0.12 * (1 - frac * 0.55))
          : s % 3 === 1
            ? rgba("#d6b4ff", 0.11 * (1 - frac * 0.55))
            : rgba(white, 0.12 * (1 - frac * 0.55));
      ctx.fillStyle = tint;
      ctx.fillText(text, cx + offsetX, y);
    }

    // Crisp foreground letter
    ctx.shadowColor = rgba(white, 0.45);
    ctx.shadowBlur = size * 0.22;
    ctx.fillStyle = rgba(white, 0.98);
    ctx.fillText(text, cx, y);
    ctx.shadowBlur = 0;
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + words.length * lineH + baseSize * 0.45,
      width * 0.74,
      baseSize * 0.34,
      white,
    );
  }
  ctx.restore();
}

/**
 * Wet Glass: Small glowing fiery red-orange active line paired with crisp glowing
 * white line below, bathed in a soft refractive wet-glass blur aura.
 */
export function renderWetGlass(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const redOrange = pickColor(frame, "#ff3b1f");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      redOrange,
    );
    return;
  }

  const maxW = width * 0.72;
  const size = Math.max(11, Math.min(width * 0.052, height * 0.115, 36));
  const words = active.words;
  const splitAt = Math.max(1, Math.ceil(words.length * 0.6));
  const topText = words
    .slice(0, splitAt)
    .map((w) => w.text.toLowerCase())
    .join(" ");
  const bottomText = words
    .slice(splitAt)
    .map((w) => w.text.toLowerCase())
    .join(" ");

  const breathe = Math.sin(now * 0.0025) * 1.5;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${size}px ${WIDE}`;

  const topW = ctx.measureText(topText).width;
  const botW = bottomText ? ctx.measureText(bottomText).width : 0;
  const blockW = Math.min(maxW, Math.max(topW, botW));
  const left = cx - blockW / 2;

  // Refractive wet glow behind
  const aura = ctx.createRadialGradient(
    cx,
    cy,
    2,
    cx,
    cy,
    Math.max(blockW * 0.85, size * 4),
  );
  aura.addColorStop(0, rgba(redOrange, 0.24));
  aura.addColorStop(0.55, rgba(redOrange, 0.07));
  aura.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  // Top red-orange glowing phrase
  ctx.shadowColor = rgba(redOrange, 0.98);
  ctx.shadowBlur = size * 1.1;
  ctx.fillStyle = rgba(redOrange, 0.96);
  ctx.fillText(
    topText,
    left,
    cy - (bottomText ? size * 0.65 : 0) + breathe,
    maxW,
  );
  ctx.shadowBlur = size * 0.35;
  ctx.fillStyle = "#ff7c5c";
  ctx.fillText(
    topText,
    left,
    cy - (bottomText ? size * 0.65 : 0) + breathe,
    maxW,
  );

  // Bottom crisp white glowing phrase
  if (bottomText) {
    const showBottom =
      active.beforeStart ||
      words.slice(splitAt).some((w) => w.sung) ||
      active.lineProgress > 0.35;
    const alpha = showBottom ? 0.96 : 0.34;
    ctx.shadowColor = rgba("#ffffff", showBottom ? 0.9 : 0.2);
    ctx.shadowBlur = size * 0.78;
    ctx.fillStyle = rgba("#ffffff", alpha);
    ctx.fillText(bottomText, left, cy + size * 0.72 + breathe * 0.6, maxW);
  }

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 2.1,
      maxW,
      size * 0.62,
      "#ffffff",
    );
  }
  ctx.restore();
}
