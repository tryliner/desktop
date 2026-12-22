import {
  clamp01,
  drawInstrumentalPulse,
  drawSubtitleCaption,
  easeOutBack,
  easeOutCubic,
  fitFontSize,
  hash01,
  linePlainText,
  pickColor,
  rgba,
  type ActiveLineContext,
  type StylizedFrame,
} from "./helpers";

const SANS = `Montserrat, "SF Pro", system-ui, sans-serif`;
const CONDENSED = `Anton, Impact, "Roboto Flex", sans-serif`;

/**
 * Marker Drift: Single active italicized bold uppercase white word with luminous
 * bloom halo, drifting smoothly across the center on each beat.
 */
export function renderMarkerDrift(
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

  const word = active.activeWord;
  const text = (word?.text ?? linePlainText(active.line)).toUpperCase();
  const baseSize = Math.max(18, Math.min(width * 0.145, height * 0.29, 88));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `italic 600 ${s}px ${SANS}`,
    width * 0.78,
    baseSize,
    14,
  );
  const progress = word ? easeOutCubic(word.progress) : 0.5;
  const driftX = (progress - 0.5) * size * 0.55;
  const driftY = Math.sin(now * 0.0035) * size * 0.08;

  ctx.save();
  ctx.translate(cx + driftX, cy + driftY);
  ctx.scale(0.84, 1.18);
  ctx.font = `italic 600 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = rgba(color, 0.9);
  ctx.shadowBlur = size * 0.95;
  ctx.fillStyle = rgba(color, 0.96);
  ctx.fillText(text, 0, 0);
  ctx.shadowBlur = size * 0.32;
  ctx.fillText(text, 0, 0);
  ctx.restore();

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 1.1,
      width * 0.76,
      size * 0.3,
      color,
    );
  }
}

/**
 * Swipe Neon: Electric acid/lime green bold wide uppercase active word duplicated
 * vertically into twin glowing stacked rows with intense green bloom.
 */
export function renderSwipeNeon(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const lime = pickColor(frame, "#4dff2a");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      lime,
    );
    return;
  }

  const word = active.activeWord;
  const text = (word?.text ?? linePlainText(active.line)).toUpperCase();
  const baseSize = Math.max(16, Math.min(width * 0.115, height * 0.22, 68));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `900 ${s}px ${SANS}`,
    width * 0.68,
    baseSize,
    13,
  );
  const p = word ? easeOutCubic(clamp01(word.progress * 1.6)) : 1;
  const slide = (1 - p) * width * 0.08;
  const rowOffset = size * 0.96;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const drawRow = (dx: number, dy: number) => {
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.scale(1.24, 0.92);
    ctx.font = `900 ${size}px ${SANS}`;
    ctx.shadowColor = rgba(lime, 0.95);
    ctx.shadowBlur = size * 0.95;
    ctx.fillStyle = rgba(lime, 0.95);
    ctx.fillText(text, 0, 0);
    ctx.shadowBlur = size * 0.28;
    ctx.fillStyle = "rgba(218, 255, 200, 0.85)";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  drawRow(-slide, -rowOffset);
  drawRow(slide, rowOffset);

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + rowOffset + size * 1.05,
      width * 0.78,
      size * 0.36,
      lime,
    );
  }
  ctx.restore();
}

/**
 * Rubber Sway: Playful tall bold white uppercase active word whose individual
 * letters squash, stretch, tilt, and sway elastically like rubber!
 */
export function renderRubberSway(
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

  const word = active.activeWord;
  const text = (word?.text ?? linePlainText(active.line)).toUpperCase();
  const baseSize = Math.max(22, Math.min(width * 0.19, height * 0.38, 108));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `400 ${s}px ${CONDENSED}`,
    width * 0.74,
    baseSize,
    15,
  );
  const chars = [...text];
  const pop = word ? easeOutBack(clamp01(word.progress * 2.2)) : 1;

  ctx.save();
  ctx.font = `400 ${size}px ${CONDENSED}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const charWidths = chars.map((ch) =>
    Math.max(size * 0.28, ctx.measureText(ch).width * 1.08),
  );
  const totalW = charWidths.reduce((sum, w) => sum + w, 0);
  let cursor = cx - totalW / 2;

  chars.forEach((ch, idx) => {
    const w = charWidths[idx];
    const phase = now * 0.0065 + idx * 1.15;
    const tilt = Math.sin(phase) * 0.16 + (idx % 2 === 0 ? -0.05 : 0.06);
    const scaleY =
      (0.9 + 0.22 * Math.sin(phase * 1.2 + 0.6)) * (0.85 + 0.15 * pop);
    const scaleX = 1 / Math.sqrt(Math.max(0.65, scaleY));
    const bobY = Math.cos(phase) * size * 0.08;

    ctx.save();
    ctx.translate(cursor + w / 2, cy + bobY);
    ctx.rotate(tilt);
    ctx.scale(scaleX, scaleY);
    ctx.fillStyle = rgba(color, 0.98);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    cursor += w;
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 0.85,
      width * 0.78,
      size * 0.25,
      color,
    );
  }
  ctx.restore();
}

/**
 * Color Burst: Bold italic uppercase active word bursting with vivid neon
 * magenta-pink/purple aura and luminous beat pulse.
 */
export function renderColorBurst(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const magenta = pickColor(frame, "#f654ff");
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

  const word = active.activeWord;
  const text = (word?.text ?? linePlainText(active.line)).toUpperCase();
  const baseSize = Math.max(18, Math.min(width * 0.14, height * 0.28, 86));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `italic 900 ${s}px ${SANS}`,
    width * 0.72,
    baseSize,
    14,
  );
  const burst = word
    ? 1 + Math.sin(clamp01(word.progress) * Math.PI) * 0.14
    : 1;

  ctx.save();
  // Radiant magenta-purple aura burst
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 2.4 * burst);
  grad.addColorStop(0, rgba(magenta, 0.36));
  grad.addColorStop(0.55, rgba("#9a2eff", 0.14));
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.translate(cx, cy);
  ctx.scale(1.12 * burst, 0.96 * burst);
  ctx.font = `italic 900 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = rgba(magenta, 0.98);
  ctx.shadowBlur = size * 0.95;
  ctx.fillStyle = rgba(magenta, 0.96);
  ctx.fillText(text, 0, 0);
  ctx.shadowBlur = size * 0.25;
  ctx.fillStyle = "rgba(255, 224, 255, 0.94)";
  ctx.fillText(text, 0, 0);
  ctx.restore();

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 1.02,
      width * 0.76,
      size * 0.3,
      magenta,
    );
  }
}

/**
 * Word Float: Single bold wide italic uppercase word glowing vibrant neon yellow
 * with warm golden halo, floating gently in the center.
 */
export function renderWordFloat(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const yellow = pickColor(frame, "#fff23b");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      yellow,
    );
    return;
  }

  const word = active.activeWord;
  const text = (word?.text ?? linePlainText(active.line)).toUpperCase();
  const baseSize = Math.max(18, Math.min(width * 0.15, height * 0.29, 88));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `italic 900 ${s}px ${SANS}`,
    width * 0.72,
    baseSize,
    14,
  );
  const floatY = Math.sin(now * 0.004) * size * 0.12;
  const pop = word
    ? 0.92 + 0.08 * easeOutBack(clamp01(word.progress * 2.4))
    : 1;

  ctx.save();
  const halo = ctx.createRadialGradient(
    cx,
    cy + floatY,
    4,
    cx,
    cy + floatY,
    size * 2.2,
  );
  halo.addColorStop(0, rgba(yellow, 0.28));
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  ctx.translate(cx, cy + floatY);
  ctx.scale(1.16 * pop, 0.94 * pop);
  ctx.font = `italic 900 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = rgba(yellow, 0.95);
  ctx.shadowBlur = size * 0.85;
  ctx.fillStyle = rgba(yellow, 0.98);
  ctx.fillText(text, 0, 0);
  ctx.shadowBlur = size * 0.2;
  ctx.fillStyle = "#fffde0";
  ctx.fillText(text, 0, 0);
  ctx.restore();

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 1.05,
      width * 0.76,
      size * 0.3,
      yellow,
    );
  }
}

/**
 * Red Stage: Dramatic high-bloom stage spotlight illuminating each active word
 * with intense white core and warm stage glow.
 */
export function renderRedStage(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const stageTint = pickColor(frame, "#ff4a5e");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      stageTint,
    );
    return;
  }

  const word = active.activeWord;
  const text = (word?.text ?? linePlainText(active.line)).toUpperCase();
  const baseSize = Math.max(18, Math.min(width * 0.145, height * 0.3, 92));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `900 ${s}px ${SANS}`,
    width * 0.76,
    baseSize,
    14,
  );
  const pulse = 0.94 + 0.06 * Math.sin(now * 0.008);

  ctx.save();
  // Stage spotlight radial bloom
  const spot = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 2.5);
  spot.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  spot.addColorStop(0.45, rgba(stageTint, 0.16));
  spot.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, width, height);

  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(255, 255, 255, 0.98)";
  ctx.shadowBlur = size * 1.1;
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.fillText(text, 0, 0);
  ctx.shadowColor = rgba(stageTint, 0.85);
  ctx.shadowBlur = size * 0.45;
  ctx.fillText(text, 0, 0);
  ctx.restore();

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 1.05,
      width * 0.78,
      size * 0.3,
      "#ffffff",
    );
  }
}

/**
 * Red Sparkle: Clean compact bold lowercase white line centered with luminous
 * white/soft-crimson halo and delicate twinkling sparkle stars!
 */
export function renderRedSparkle(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const textHex = pickColor(frame, "#ffffff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.1,
      now,
      textHex,
    );
    return;
  }

  const text = linePlainText(active.line).toLowerCase();
  const baseSize = Math.max(11, Math.min(width * 0.056, height * 0.115, 36));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `700 ${s}px ${SANS}`,
    width * 0.78,
    baseSize,
    10,
  );

  ctx.save();
  // Soft luminous white/rose aura behind line
  const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, width * 0.34);
  aura.addColorStop(0, "rgba(255, 255, 255, 0.24)");
  aura.addColorStop(0.5, "rgba(255, 70, 95, 0.1)");
  aura.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  // Subtle twinkling sparkles around the line
  const sparkCount = frame.preview ? 10 : 18;
  for (let i = 0; i < sparkCount; i++) {
    const sx = cx + (hash01(i * 17.1 + active.lineIndex) - 0.5) * width * 0.65;
    const sy = cy + (hash01(i * 31.7 + active.lineIndex) - 0.5) * size * 5.2;
    const twinkle = Math.max(0, Math.sin(now * 0.0055 + i * 2.3));
    if (twinkle < 0.25) continue;
    const r = Math.max(1.2, size * 0.16 * twinkle);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle =
      i % 3 === 0
        ? rgba("#ff5c7c", twinkle * 0.85)
        : rgba("#ffffff", twinkle * 0.9);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.8);
    ctx.lineTo(r * 0.38, -r * 0.38);
    ctx.lineTo(r * 1.8, 0);
    ctx.lineTo(r * 0.38, r * 0.38);
    ctx.lineTo(0, r * 1.8);
    ctx.lineTo(-r * 0.38, r * 0.38);
    ctx.lineTo(-r * 1.8, 0);
    ctx.lineTo(-r * 0.38, -r * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.font = `700 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(255, 255, 255, 0.98)";
  ctx.shadowBlur = size * 1.2;
  ctx.fillStyle = rgba(textHex, 0.98);
  ctx.fillText(text, cx, cy);
  ctx.shadowBlur = size * 0.35;
  ctx.fillText(text, cx, cy);

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 1.9,
      width * 0.76,
      size * 0.65,
      textHex,
    );
  }
  ctx.restore();
}

/**
 * Neon Drizzle: Bold condensed uppercase glowing white line with shimmering
 * vertical light drizzle streaks falling gently through the stage.
 */
export function renderNeonDrizzle(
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

  const text = linePlainText(active.line).toUpperCase();
  const baseSize = Math.max(14, Math.min(width * 0.088, height * 0.19, 58));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `400 ${s}px ${CONDENSED}`,
    width * 0.78,
    baseSize,
    12,
  );

  ctx.save();
  // Shimmering vertical light drizzle
  const drops = frame.preview ? 16 : 30;
  for (let i = 0; i < drops; i++) {
    const x = hash01(i * 11.3) * width;
    const speed = 0.04 + hash01(i * 5.7) * 0.06;
    const y = ((now * speed + hash01(i * 23.1) * height) % (height + 40)) - 20;
    const len = 10 + hash01(i * 3.9) * 18;
    const grad = ctx.createLinearGradient(x, y, x, y + len);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(1, rgba(color, 0.22));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }

  ctx.font = `400 ${size}px ${CONDENSED}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = rgba(color, 0.95);
  ctx.shadowBlur = size * 0.65;
  ctx.fillStyle = rgba(color, 0.98);
  ctx.fillText(text, cx, cy);
  ctx.shadowBlur = size * 0.2;
  ctx.fillText(text, cx, cy);

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 0.98,
      width * 0.76,
      size * 0.36,
      color,
    );
  }
  ctx.restore();
}
