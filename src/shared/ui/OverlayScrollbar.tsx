import { useEffect, useRef } from "react";

const MIN_THUMB = 36;
const MIN_CONTAINER = 120;
const MIN_OVERFLOW = 24;
const AT_TOP = 2;
const NEAR_ZONE = 28;
const HIDE_AFTER_MS = 900;
const GAP = 4;
const BEND_RADIUS = 12;
const BEND_ANGLE = (Math.PI * 5) / 18;
const BEND_TRIM = 0.3;
const WIDTH_IDLE = 4;
const WIDTH_ACTIVE = 8;
const HIT_WIDTH = 22;
const WIDTH_EASE = 0.28;
const COLOR_IDLE = "color-mix(in srgb, var(--text-primary) 26%, transparent)";
const COLOR_ACTIVE = "color-mix(in srgb, var(--text-primary) 40%, transparent)";
const COLOR_DRAG = "color-mix(in srgb, var(--text-primary) 50%, transparent)";

export const OVERLAY_SCROLLBAR_MIN_ITEMS = 50;

export function overlayScrollbar(count: number) {
  return count >= OVERLAY_SCROLLBAR_MIN_ITEMS
    ? { "data-overlay-scrollbar": "" }
    : {};
}

export function OverlayScrollbar() {
  const svgRef = useRef<SVGSVGElement>(null);
  const barRef = useRef<SVGPathElement>(null);
  const hitRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const bar = barRef.current;
    const hit = hitRef.current;
    if (!svg || !bar || !hit) return;

    const lastTop = new WeakMap<Element, number>();
    let current: Element | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let frame = 0;
    let widthFrame = 0;
    let dragging = false;
    let hovering = false;
    let near = false;
    let width = WIDTH_IDLE;
    let drag = { y: 0, scrollTop: 0, perPixel: 1 };
    let thumbLength = MIN_THUMB;
    let trimLength = 0;

    const clearHide = () => {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = null;
    };

    const draw = () => {
      const el = current;
      if (!el) return;
      const overflow = el.scrollHeight - el.clientHeight;
      const rect = el.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const center = GAP + width / 2;
      const arc = BEND_RADIUS;
      const lift = arc * Math.sin(BEND_ANGLE);
      const lean = arc * (1 - Math.cos(BEND_ANGLE));
      const bend = center + lift;
      const length = 2 * arc * BEND_ANGLE + Math.max(0, h - 2 * bend);
      const right = w - center;
      const d =
        `M ${right - lean} ${center} ` +
        `A ${arc} ${arc} 0 0 1 ${right} ${bend} ` +
        `L ${right} ${h - bend} ` +
        `A ${arc} ${arc} 0 0 1 ${right - lean} ${h - center}`;
      thumbLength = Math.max(
        MIN_THUMB,
        (length * el.clientHeight) / el.scrollHeight,
      );
      trimLength = arc * BEND_ANGLE * BEND_TRIM;
      const room = Math.max(1, length - thumbLength - 2 * trimLength);
      const progress =
        overflow > 0 ? Math.min(1, Math.max(0, el.scrollTop / overflow)) : 0;
      svg.setAttribute("width", String(w));
      svg.setAttribute("height", String(h));
      bar.setAttribute("d", d);
      hit.setAttribute("d", d);
      for (const path of [bar, hit]) {
        path.style.strokeDasharray = `${thumbLength} ${length}`;
        path.style.strokeDashoffset = String(-(trimLength + progress * room));
      }
      bar.style.strokeWidth = String(width);
      svg.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
    };

    const tweenWidth = () => {
      cancelAnimationFrame(widthFrame);
      const step = () => {
        const target = dragging || hovering || near ? WIDTH_ACTIVE : WIDTH_IDLE;
        width += (target - width) * WIDTH_EASE;
        if (Math.abs(target - width) < 0.05) width = target;
        draw();
        if (width !== target) widthFrame = requestAnimationFrame(step);
      };
      step();
    };

    const look = () => {
      const strong = dragging || hovering || near;
      bar.style.stroke = dragging
        ? COLOR_DRAG
        : strong
          ? COLOR_ACTIVE
          : COLOR_IDLE;
      tweenWidth();
    };

    const hide = () => {
      svg.style.opacity = "0";
      hit.style.pointerEvents = "none";
    };

    const scheduleHide = () => {
      clearHide();
      if (dragging || hovering || near) return;
      hideTimer = setTimeout(hide, HIDE_AFTER_MS);
    };

    const setNear = (value: boolean) => {
      if (near === value) return;
      near = value;
      look();
      if (value) clearHide();
      else scheduleHide();
    };

    const place = (el: Element) => {
      const overflow = el.scrollHeight - el.clientHeight;
      if (el.clientHeight < MIN_CONTAINER || overflow < MIN_OVERFLOW) {
        hide();
        return;
      }
      if (el.scrollTop < AT_TOP && !dragging) {
        hide();
        return;
      }
      current = el;
      draw();
      svg.style.opacity = "1";
      hit.style.pointerEvents = "stroke";
      scheduleHide();
    };

    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.hasAttribute("data-overlay-scrollbar")) return;
      const previous = lastTop.get(target) ?? 0;
      lastTop.set(target, target.scrollTop);
      if (previous === target.scrollTop) return;
      if (dragging && target !== current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => place(target));
    };

    const onMove = (event: PointerEvent) => {
      if (dragging || hovering) return;
      const target = event.target;
      const el =
        target instanceof Element
          ? target.closest("[data-overlay-scrollbar]")
          : null;
      if (!el) {
        setNear(false);
        return;
      }
      const rect = el.getBoundingClientRect();
      const inZone =
        event.clientX >= rect.right - NEAR_ZONE && event.clientX <= rect.right;
      if (!inZone) {
        setNear(false);
        return;
      }
      lastTop.set(el, el.scrollTop);
      place(el);
      setNear(svg.style.opacity === "1");
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!current || event.button !== 0) return;
      const overflow = current.scrollHeight - current.clientHeight;
      const room = Math.max(
        1,
        bar.getTotalLength() - thumbLength - 2 * trimLength,
      );
      event.preventDefault();
      dragging = true;
      drag = {
        y: event.clientY,
        scrollTop: current.scrollTop,
        perPixel: overflow / room,
      };
      hit.setPointerCapture(event.pointerId);
      look();
      clearHide();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging || !current) return;
      current.scrollTop =
        drag.scrollTop + (event.clientY - drag.y) * drag.perPixel;
    };

    const endDrag = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (hit.hasPointerCapture(event.pointerId)) {
        hit.releasePointerCapture(event.pointerId);
      }
      look();
      scheduleHide();
    };

    const onEnter = () => {
      hovering = true;
      look();
      clearHide();
    };

    const onLeave = () => {
      hovering = false;
      look();
      scheduleHide();
    };

    bar.style.stroke = COLOR_IDLE;
    document.addEventListener("scroll", onScroll, true);
    document.addEventListener("pointermove", onMove, { passive: true });
    hit.addEventListener("pointerdown", onPointerDown);
    hit.addEventListener("pointermove", onPointerMove);
    hit.addEventListener("pointerup", endDrag);
    hit.addEventListener("pointercancel", endDrag);
    hit.addEventListener("pointerenter", onEnter);
    hit.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointermove", onMove);
      hit.removeEventListener("pointerdown", onPointerDown);
      hit.removeEventListener("pointermove", onPointerMove);
      hit.removeEventListener("pointerup", endDrag);
      hit.removeEventListener("pointercancel", endDrag);
      hit.removeEventListener("pointerenter", onEnter);
      hit.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(widthFrame);
      clearHide();
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[2147483000] overflow-visible opacity-0 transition-opacity duration-300 ease-out"
      style={{ willChange: "transform, opacity" }}
    >
      <path
        ref={barRef}
        fill="none"
        strokeLinecap="round"
        className="transition-[stroke] duration-200 ease-out"
      />
      <path
        ref={hitRef}
        fill="none"
        stroke="transparent"
        strokeWidth={HIT_WIDTH}
        strokeLinecap="round"
        style={{ pointerEvents: "none" }}
      />
    </svg>
  );
}

export default OverlayScrollbar;
