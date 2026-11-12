const ANGLE = (25 * Math.PI) / 180;
const SLICE = 48;
const SHIFT = 2;
const ACROSS = { x: Math.cos(ANGLE), y: Math.sin(ANGLE) };
const ALONG = { x: -Math.sin(ANGLE), y: Math.cos(ANGLE) };

function coverTile(image: HTMLImageElement, width: number, height: number) {
  const tile = document.createElement("canvas");
  tile.width = width;
  tile.height = height;
  const scale = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const drawnWidth = image.naturalWidth * scale;
  const drawnHeight = image.naturalHeight * scale;
  tile
    .getContext("2d")
    ?.drawImage(
      image,
      (width - drawnWidth) / 2,
      (height - drawnHeight) / 2,
      drawnWidth,
      drawnHeight,
    );
  return tile;
}

function clipSlice(
  ctx: CanvasRenderingContext2D,
  center: { x: number; y: number },
  from: number,
  to: number,
  reach: number,
) {
  const point = (across: number, along: number) =>
    [
      center.x + across * ACROSS.x + along * ALONG.x,
      center.y + across * ACROSS.y + along * ALONG.y,
    ] as const;
  ctx.beginPath();
  ctx.moveTo(...point(from, -reach));
  ctx.lineTo(...point(to, -reach));
  ctx.lineTo(...point(to, reach));
  ctx.lineTo(...point(from, reach));
  ctx.closePath();
  ctx.clip();
}

export function paintSliceShift(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height || !image.naturalWidth) return;
  canvas.width = width;
  canvas.height = height;

  const pattern = ctx.createPattern(coverTile(image, width, height), "repeat");
  if (!pattern) return;
  const size = SLICE * ratio;
  const center = { x: width / 2, y: height / 2 };
  const reach = Math.hypot(width, height);
  const count = Math.ceil(reach / size);

  for (let index = -count; index <= count; index++) {
    const shift = index * size * SHIFT;
    ctx.save();
    clipSlice(ctx, center, (index - 0.5) * size, (index + 0.5) * size, reach);
    pattern.setTransform(
      new DOMMatrix().translate(shift * ACROSS.x, shift * ACROSS.y),
    );
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
