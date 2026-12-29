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
  wrapWordsIntoRows,
  type ActiveLineContext,
  type StylizedFrame,
} from "./helpers";

const SANS = `Montserrat, "SF Pro", system-ui, sans-serif`;
const CONDENSED = `Anton, Impact, "Roboto Flex", sans-serif`;
const SERIF = `"Playfair Display", Georgia, serif`;
const MONO = `"Geist Mono", Consolas, monospace`;
const HAND = `Caveat, "Segoe Print", "Bradley Hand", cursive`;

/**
 * Wall Scrawl: Large bold uppercase white text with soft halo over sketchy
 * chalk/graffiti background scribble loops, tally marks, and zigzag borders!
 */
export function renderWallScrawl(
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

  ctx.save();
  // Sketchy chalk background loops & tallies
  const phase = Math.floor(now / 260);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = Math.max(1, Math.min(width, height) * 0.0055);
  ctx.lineCap = "round";

  // Top-left & bottom-left spiral scribbles
  const drawSpiral = (
    ox: number,
    oy: number,
    rx: number,
    ry: number,
    count: number,
    seed: number,
  ) => {
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 10;
      const px =
        ox +
        (i / count) * rx * 2.4 +
        Math.cos(t) * rx * 0.45 +
        (hash01(seed + i + phase * 0.1) - 0.5) * 2;
      const py = oy + Math.sin(t) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  drawSpiral(width * 0.06, height * 0.1, width * 0.16, height * 0.1, 44, 1);
  drawSpiral(width * 0.04, height * 0.88, width * 0.18, height * 0.11, 48, 2);

  // Right-edge jagged zigzag line
  ctx.beginPath();
  const zx = width * 0.92;
  for (let i = 0; i <= 14; i++) {
    const py = (i / 14) * height;
    const px = zx + (i % 2 === 0 ? -1 : 1) * width * 0.025;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Bottom-right tally marks
  const tx = width * 0.78;
  const ty = height * 0.86;
  const th = height * 0.09;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(tx + i * 7, ty);
    ctx.lineTo(tx + i * 7 - 2, ty + th);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(tx - 4, ty + th * 0.75);
  ctx.lineTo(tx + 26, ty + th * 0.2);
  ctx.stroke();

  // Foreground bold glowing white uppercase headline
  const text = linePlainText(active.line).toUpperCase();
  const baseSize = Math.max(16, Math.min(width * 0.115, height * 0.24, 72));
  const size = fitFontSize(
    ctx,
    text,
    (s) => `900 ${s}px ${SANS}`,
    width * 0.82,
    baseSize,
    13,
  );
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Faded echo behind
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.fillText(text, cx + size * 0.06, cy - size * 0.18);
  // Crisp glowing main text
  ctx.shadowColor = rgba(color, 0.9);
  ctx.shadowBlur = size * 0.45;
  ctx.fillStyle = rgba(color, 0.98);
  ctx.fillText(text, cx, cy);

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + size * 0.95,
      width * 0.78,
      size * 0.34,
      color,
    );
  }
  ctx.restore();
}

/**
 * Horror Stretch: Deep fiery crimson/red glowing condensed uppercase text where
 * the active word stretches dramatically taller while other words sit compact beside it!
 */
export function renderHorrorStretch(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const crimson = pickColor(frame, "#ff2a14");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      crimson,
    );
    return;
  }

  const words = active.words;
  const activeIdx = Math.max(0, active.activeWordIndex);
  const smallSize = Math.max(11, Math.min(width * 0.065, height * 0.14, 42));
  const tallSize = smallSize * 1.9;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // Measure combined horizontal footprint
  const parts = words.map((w, i) => {
    const isHero = i === activeIdx;
    const text = w.text.toUpperCase();
    const s = isHero ? tallSize : smallSize;
    const sx = isHero ? 0.68 : 0.82;
    const sy = isHero ? 1.25 : 0.95;
    ctx.font = `400 ${s}px ${CONDENSED}`;
    const visualW = ctx.measureText(text).width * sx;
    return { word: w, text, isHero, s, sx, sy, visualW };
  });

  const gap = smallSize * 0.4;
  const rawTotal =
    parts.reduce((sum, p) => sum + p.visualW, 0) +
    Math.max(0, parts.length - 1) * gap;
  const fitScale = rawTotal > width * 0.84 ? (width * 0.84) / rawTotal : 1;

  let cursor = cx - (rawTotal * fitScale) / 2;
  for (const p of parts) {
    const tremor = p.isHero
      ? (hash01(Math.floor(now / 60) + p.word.index) - 0.5) * 1.8
      : 0;
    ctx.save();
    ctx.translate(cursor, cy + tremor);
    ctx.scale(p.sx * fitScale, p.sy * fitScale);
    ctx.font = `400 ${p.s}px ${CONDENSED}`;
    ctx.shadowColor = rgba(crimson, 0.98);
    ctx.shadowBlur = p.s * (p.isHero ? 0.55 : 0.45);
    ctx.fillStyle = rgba(crimson, p.isHero ? 0.98 : 0.88);
    ctx.fillText(p.text, 0, 0);
    ctx.shadowBlur = p.s * 0.16;
    ctx.fillStyle = "rgba(255, 160, 110, 0.55)";
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
    cursor += (p.visualW + gap) * fitScale;
  }

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      cy + tallSize * 0.9,
      width * 0.78,
      smallSize * 0.48,
      crimson,
    );
  }
  ctx.restore();
}

/**
 * Stacked Poster: Bold chunky fiery red-orange uppercase stacked left-aligned
 * words punching in rhythmically line by line!
 */
export function renderStackedPoster(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const orangeRed = pickColor(frame, "#ff2c08");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      orangeRed,
    );
    return;
  }

  const shown = active.beforeStart
    ? active.words
    : active.words.filter((w) => w.sung);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);
  const maxW = width * 0.62;
  const baseSize = Math.max(18, Math.min(width * 0.145, height * 0.27, 82));
  const rows = wrapWordsIntoRows(
    ctx,
    words,
    maxW * 0.75,
    `900 ${baseSize}px ${CONDENSED}`,
    (t) => t.toUpperCase(),
    3,
  );
  const fontSize = Math.min(
    baseSize,
    ...rows.map((r) =>
      fitFontSize(
        ctx,
        r.text,
        (s) => `400 ${s}px ${CONDENSED}`,
        maxW,
        baseSize,
        14,
      ),
    ),
  );

  ctx.save();
  ctx.font = `400 ${fontSize}px ${CONDENSED}`;
  const blockW = Math.max(...rows.map((r) => ctx.measureText(r.text).width));
  const left = cx - blockW / 2;
  const lineH = fontSize * 0.92;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const tilt = (hash01(rIdx * 13 + active.lineIndex) - 0.5) * 0.04;
    const isCurrent = row.words.some((w) => w.active);
    const pop =
      isCurrent && active.activeWord
        ? 0.92 + 0.08 * easeOutBack(clamp01(active.activeWord.progress * 2.5))
        : 1;
    ctx.save();
    ctx.translate(left, y);
    ctx.rotate(tilt);
    ctx.scale(pop, pop);
    ctx.fillStyle = rgba(orangeRed, 0.98);
    ctx.fillText(row.text, 0, 0);
    ctx.restore();
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + fontSize * 0.4,
      width * 0.78,
      fontSize * 0.3,
      orangeRed,
    );
  }
  ctx.restore();
}

/**
 * Clipped Labels: Ransom-note collage cutout strips! Each word sits on its own
 * slightly tilted colored paper label (cream, coral-red, warm yellow) with italic serif text.
 */
export function renderClippedLabels(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      "#f2d89b",
    );
    return;
  }

  const palette = [
    { bg: "#f4b79b", fg: "#fff9f0" },
    { bg: "#d94336", fg: "#fff7e8" },
    { bg: "#f3df9e", fg: "#5e1c14" },
    { bg: "#e8e3d5", fg: "#1c1917" },
    { bg: "#e86a4c", fg: "#fff8f0" },
  ];

  const shown = active.beforeStart
    ? active.words
    : active.words.filter((w) => w.sung);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);

  const maxW = width * 0.7;
  const baseSize = Math.max(13, Math.min(width * 0.072, height * 0.16, 46));
  const font = `italic 700 ${baseSize}px ${SERIF}`;
  const rows = wrapWordsIntoRows(
    ctx,
    words,
    maxW * 0.78,
    font,
    (t) => t.toLowerCase(),
    3,
  );
  const padX = baseSize * 0.28;
  const padY = baseSize * 0.18;
  const gapX = baseSize * 0.24;
  const rowH = baseSize + padY * 2 + baseSize * 0.22;
  const startY = cy - ((rows.length - 1) * rowH) / 2;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * rowH;
    const widths = row.words.map(
      (w) => ctx.measureText(w.text.toLowerCase()).width + padX * 2,
    );
    const totalW =
      widths.reduce((sum, w) => sum + w, 0) +
      Math.max(0, widths.length - 1) * gapX;
    let cursor = cx - totalW / 2;

    row.words.forEach((word, idx) => {
      const boxW = widths[idx];
      const boxH = baseSize * 1.15 + padY * 2;
      const swatch = palette[(word.index + active.lineIndex) % palette.length];
      const angle =
        (hash01(word.index * 19 + active.lineIndex * 7) - 0.5) * 0.08;
      const pop = word.active ? easeOutBack(clamp01(word.progress * 3)) : 1;

      ctx.save();
      ctx.translate(cursor + boxW / 2, y);
      ctx.rotate(angle);
      ctx.scale(pop, pop);
      ctx.fillStyle = swatch.bg;
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 8;
      ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
      ctx.shadowBlur = 0;
      ctx.fillStyle = swatch.fg;
      ctx.fillText(word.text.toLowerCase(), 0, baseSize * 0.04);
      ctx.restore();

      cursor += boxW + gapX;
    });
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * rowH + baseSize * 0.45,
      maxW,
      baseSize * 0.45,
      "#f3df9e",
    );
  }
  ctx.restore();
}

/**
 * Sketch: Playful handwritten casual marker/script words alternating pastel pink
 * and sky blue on a clean dark canvas.
 */
export function renderChalkSketch(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const cx = width / 2;
  const cy = height / 2;
  const pink = "#d977b8";
  const blue = "#5ab4ff";
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      blue,
    );
    return;
  }

  const shown = active.beforeStart
    ? active.words
    : active.words.filter((w) => w.sung);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);
  const maxW = width * 0.72;
  const baseSize = Math.max(18, Math.min(width * 0.11, height * 0.23, 68));
  const font = `600 ${baseSize}px ${HAND}`;
  const rows = wrapWordsIntoRows(
    ctx,
    words,
    maxW,
    font,
    (t) => t.toLowerCase(),
    3,
  );
  const lineH = baseSize * 1.05;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const spaceW = ctx.measureText(" ").width * 1.1;

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const totalW = ctx.measureText(row.text).width;
    let x = cx - totalW / 2;

    for (const word of row.words) {
      const t = word.text.toLowerCase();
      const w = ctx.measureText(t).width;
      const isPink = word.index % 3 === 0;
      const col = pickColor(frame, isPink ? pink : blue);
      const wobble = Math.sin(now * 0.004 + word.index * 2) * 0.025;
      ctx.save();
      ctx.translate(x + w / 2, y);
      ctx.rotate(wobble);
      ctx.fillStyle = rgba(col, 0.96);
      ctx.fillText(t, -w / 2, 0);
      ctx.restore();
      x += w + spaceW;
    }
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + baseSize * 0.4,
      maxW,
      baseSize * 0.35,
      blue,
    );
  }
  ctx.restore();
}

/**
 * Torn Paper: Scattered jagged white torn-paper cutouts stamped with crisp black
 * monospace words organically arranged around the canvas!
 */
export function renderTornPaper(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      "#ffffff",
    );
    return;
  }

  const shown = active.beforeStart
    ? active.words.slice(0, 4)
    : active.words.filter((w) => w.sung).slice(-5);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);

  const size = Math.max(10, Math.min(width * 0.048, height * 0.105, 32));
  const padX = size * 0.45;
  const padY = size * 0.34;

  // Deterministic scattered anchor zones so scraps never overlap awkwardly
  const anchors: [number, number][] = [
    [0.24, 0.42],
    [0.64, 0.74],
    [0.78, 0.24],
    [0.36, 0.72],
    [0.52, 0.38],
  ];

  ctx.save();
  ctx.font = `700 ${size}px ${MONO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  words.forEach((word, idx) => {
    const t = word.text.toLowerCase();
    const tw = ctx.measureText(t).width;
    const bw = tw + padX * 2;
    const bh = size + padY * 2;
    const [ax, ay] = anchors[(word.index + active.lineIndex) % anchors.length];
    const px =
      width * ax +
      (hash01(word.index * 13 + active.lineIndex) - 0.5) * width * 0.08;
    const py =
      height * ay +
      (hash01(word.index * 29 + active.lineIndex) - 0.5) * height * 0.08;
    const clampedX = Math.max(bw * 0.6 + 8, Math.min(width - bw * 0.6 - 8, px));
    const clampedY = Math.max(
      bh * 0.6 + 8,
      Math.min(height - bh * 0.6 - 8, py),
    );
    const angle = (hash01(word.index * 7 + idx) - 0.5) * 0.14;
    const pop = word.active ? easeOutBack(clamp01(word.progress * 3)) : 1;

    ctx.save();
    ctx.translate(clampedX, clampedY);
    ctx.rotate(angle);
    ctx.scale(pop, pop);

    // Draw jagged torn paper polygon
    ctx.fillStyle = "#f7f6f2";
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    const halfW = bw / 2;
    const halfH = bh / 2;
    ctx.moveTo(-halfW, -halfH);
    const teeth = 8;
    for (let i = 1; i <= teeth; i++) {
      const tx = -halfW + (bw * i) / teeth;
      const ty = -halfH + (hash01(word.index * 31 + i) - 0.5) * 3;
      ctx.lineTo(tx, ty);
    }
    ctx.lineTo(halfW + 1.5, 0);
    ctx.lineTo(halfW, halfH);
    for (let i = teeth - 1; i >= 0; i--) {
      const tx = -halfW + (bw * i) / teeth;
      const ty = halfH + (hash01(word.index * 47 + i) - 0.5) * 3;
      ctx.lineTo(tx, ty);
    }
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#111113";
    ctx.fillText(t, 0, 0.5);
    ctx.restore();
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      height * 0.91,
      width * 0.8,
      size * 0.65,
      "#ffffff",
    );
  }
  ctx.restore();
}

/**
 * Drift: Floating scattered glowing words drifting organically across the dark
 * stage in luminous cyan-blue and bright white, with gentle orbital motion!
 */
export function renderDrift(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const cyan = pickColor(frame, "#5ce1ff");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.11,
      now,
      cyan,
    );
    return;
  }

  const shown = active.beforeStart
    ? active.words.slice(0, 3)
    : active.words.filter((w) => w.sung).slice(-4);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);

  const slots: [number, number, string, number][] = [
    [0.29, 0.28, cyan, -0.09],
    [0.72, 0.68, "#ffffff", 0.07],
    [0.32, 0.66, cyan, 0.05],
    [0.7, 0.28, "#ffffff", -0.06],
  ];
  const baseSize = Math.max(13, Math.min(width * 0.075, height * 0.165, 48));

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  words.forEach((word, idx) => {
    const [sx, sy, col, rot] =
      slots[(word.index + active.lineIndex) % slots.length];
    const floatX = Math.sin(now * 0.0018 + word.index * 1.7) * width * 0.025;
    const floatY = Math.cos(now * 0.0022 + word.index * 2.1) * height * 0.03;
    const fade = idx === words.length - 1 ? 1 : 0.72;
    const text = word.text.toUpperCase();
    const size = fitFontSize(
      ctx,
      text,
      (s) => `italic 900 ${s}px ${SANS}`,
      width * 0.42,
      baseSize,
      11,
    );

    ctx.save();
    ctx.translate(width * sx + floatX, height * sy + floatY);
    ctx.rotate(rot);
    ctx.font = `italic 900 ${size}px ${SANS}`;
    ctx.shadowColor = rgba(col, 0.95 * fade);
    ctx.shadowBlur = size * 0.82;
    ctx.fillStyle = rgba(col, 0.96 * fade);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  });

  // Warm floating sparkle accent at bottom-left like screenshot
  const starX = width * 0.36 + Math.sin(now * 0.0024) * width * 0.03;
  const starY = height * 0.76 + Math.cos(now * 0.003) * height * 0.02;
  const starR = Math.max(3, baseSize * 0.22);
  ctx.fillStyle = "#ffca45";
  ctx.shadowColor = "#ff9900";
  ctx.shadowBlur = starR * 3;
  ctx.beginPath();
  ctx.arc(starX, starY, starR * 0.65, 0, Math.PI * 2);
  ctx.fill();

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      height * 0.9,
      width * 0.8,
      baseSize * 0.42,
      cyan,
    );
  }
  ctx.restore();
}

/**
 * Bolt: Electric kinetic punk poster — stacked bold uppercase hot-pink & white
 * words surrounded by animated neon magenta & white lightning bolts and specks!
 */
export function renderBolt(frame: StylizedFrame, active: ActiveLineContext) {
  const { ctx, width, height, now } = frame;
  const hotPink = pickColor(frame, "#ff2b7d");
  const cx = width / 2;
  const cy = height / 2;
  if (active.instrumental) {
    drawInstrumentalPulse(
      ctx,
      cx,
      cy,
      Math.min(width, height) * 0.12,
      now,
      hotPink,
    );
    return;
  }

  // Animated lightning bolts scattered around the frame
  const drawBoltShape = (
    bx: number,
    by: number,
    scale: number,
    rot: number,
    col: string,
  ) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(2, -10);
    ctx.lineTo(-5, 1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-3, 10);
    ctx.lineTo(6, -2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  ctx.save();
  const boltCount = frame.preview ? 11 : 18;
  const pulseTick = Math.floor(now / 180);
  for (let i = 0; i < boltCount; i++) {
    const bx = hash01(i * 19.7 + active.lineIndex) * width * 0.9 + width * 0.05;
    const by =
      hash01(i * 37.3 + active.lineIndex) * height * 0.86 + height * 0.07;
    const scale =
      Math.max(0.45, Math.min(width, height) * 0.005) *
      (0.7 + hash01(i * 5) * 0.9);
    const rot = (hash01(i * 13) - 0.5) * 1.1;
    const flash = hash01(i * 7 + pulseTick) > 0.2;
    if (!flash) continue;
    drawBoltShape(bx, by, scale, rot, i % 4 === 0 ? "#ffffff" : hotPink);
  }

  const shown = active.beforeStart
    ? active.words.slice(0, 2)
    : active.words.filter((w) => w.sung).slice(-2);
  const words = shown.length > 0 ? shown : active.words.slice(0, 1);
  const baseSize = Math.max(18, Math.min(width * 0.145, height * 0.28, 86));
  const lineH = baseSize * 0.95;
  const startY = cy - ((words.length - 1) * lineH) / 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  words.forEach((word, idx) => {
    const text = word.text.toUpperCase();
    const size = fitFontSize(
      ctx,
      text,
      (s) => `400 ${s}px ${CONDENSED}`,
      width * 0.68,
      baseSize,
      14,
    );
    const offsetX = idx === 0 ? -size * 0.35 : size * 0.35;
    const y = startY + idx * lineH;
    const isHot = idx === 0;
    const pop = word.active
      ? 0.92 + 0.08 * easeOutBack(clamp01(word.progress * 3))
      : 1;

    ctx.save();
    ctx.translate(cx + offsetX, y);
    ctx.scale(pop, pop);
    ctx.font = `400 ${size}px ${CONDENSED}`;
    ctx.shadowColor = rgba(isHot ? hotPink : "#ffffff", 0.55);
    ctx.shadowBlur = size * 0.28;
    ctx.fillStyle = isHot ? hotPink : "#ffffff";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + words.length * lineH + baseSize * 0.45,
      width * 0.78,
      baseSize * 0.3,
      hotPink,
    );
  }
  ctx.restore();
}

/**
 * Wide Stack: Wide heavy uppercase stacked lines — previous/lead rows in crisp
 * glowing white, currently active bottom row blazing in glowing neon yellow!
 */
export function renderWideStack(
  frame: StylizedFrame,
  active: ActiveLineContext,
) {
  const { ctx, width, height, now } = frame;
  const yellow = pickColor(frame, "#fff22b");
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

  const maxW = width * 0.64;
  const baseSize = Math.max(13, Math.min(width * 0.082, height * 0.165, 54));
  const rows = wrapWordsIntoRows(
    ctx,
    active.words,
    maxW * 0.72,
    `italic 900 ${baseSize}px ${SANS}`,
    (t) => t.toUpperCase(),
    3,
  );
  const lineH = baseSize * 0.96;
  const startY = cy - ((rows.length - 1) * lineH) / 2;

  let activeRowIdx = rows.findIndex((r) => r.words.some((w) => w.active));
  if (activeRowIdx === -1) activeRowIdx = rows.length - 1;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    const isYellow = rIdx === activeRowIdx;
    const col = isYellow ? yellow : "#ffffff";
    const alpha = rIdx <= activeRowIdx || active.beforeStart ? 0.98 : 0.42;

    ctx.save();
    ctx.translate(cx, y);
    ctx.scale(1.38, 0.82);
    const size = fitFontSize(
      ctx,
      row.text,
      (s) => `italic 900 ${s}px ${SANS}`,
      maxW * 0.72,
      baseSize,
      10,
    );
    ctx.font = `italic 900 ${size}px ${SANS}`;
    ctx.shadowColor = rgba(col, isYellow ? 0.95 : 0.7);
    ctx.shadowBlur = size * (isYellow ? 0.85 : 0.45);
    ctx.fillStyle = rgba(col, alpha);
    ctx.fillText(row.text, 0, 0);
    ctx.restore();
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + baseSize * 0.45,
      width * 0.78,
      baseSize * 0.42,
      yellow,
    );
  }
  ctx.restore();
}

/**
 * Negative Stack: Bold italic uppercase centered stacked white words with crisp
 * high-contrast punch-in animation.
 */
export function renderNegativeStack(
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

  const maxW = width * 0.78;
  const baseSize = Math.max(15, Math.min(width * 0.105, height * 0.215, 68));
  const rows = wrapWordsIntoRows(
    ctx,
    active.words,
    maxW * 0.74,
    `italic 900 ${baseSize}px ${SANS}`,
    (t) => t.toUpperCase(),
    3,
  );
  const lineH = baseSize * 1.05;
  const startY = cy - ((rows.length - 1) * lineH) / 2;
  const enter = easeOutCubic(clamp01(active.elapsedMs / 220));

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  rows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH + (1 - enter) * baseSize * 0.25;
    const isActive = row.words.some((w) => w.active);
    const sung = active.beforeStart || row.words.some((w) => w.sung);
    const size = fitFontSize(
      ctx,
      row.text,
      (s) => `italic 900 ${s}px ${SANS}`,
      maxW,
      baseSize,
      12,
    );
    ctx.save();
    ctx.translate(cx, y);
    const punch = isActive ? 1.04 : 1;
    ctx.scale(punch, punch);
    ctx.font = `italic 900 ${size}px ${SANS}`;
    ctx.fillStyle = rgba(color, sung ? 0.98 : 0.34);
    ctx.fillText(row.text, 0, 0);
    ctx.restore();
  });

  if (!frame.preview) {
    drawSubtitleCaption(
      ctx,
      active.line.subtitle,
      cx,
      startY + rows.length * lineH + baseSize * 0.45,
      maxW,
      baseSize * 0.36,
      color,
    );
  }
  ctx.restore();
}
