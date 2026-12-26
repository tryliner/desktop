import { Component, createRef, type ReactNode } from "react";
import { cn } from "@/shared/lib";

const LETTER_MS = 190;
const SPREAD_MS = 60;
const ROW_MS = 25;
const STEP_MS = 5;
const TRAVEL_EM = 0.35;

/** the phone player's spring (response .32, no bounce), squeezed into 0..1 */
export function rollEase(t: number): number {
  if (t >= 1) return 1;
  return 1 - (1 + 8.6 * t) * Math.exp(-8.6 * t);
}

const EASING = `linear(${Array.from({ length: 21 }, (_, i) =>
  rollEase(i / 20).toFixed(4),
).join(", ")})`;

interface TextRollProps {
  /** a new id rolls the letters, anything else just updates in place */
  id: string;
  direction?: 1 | -1;
  className?: string;
  children: ReactNode;
}

interface Leaving {
  copy: HTMLElement;
  width: number;
}

const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function slice(row: Element): HTMLElement[] {
  const slices: HTMLElement[] = [];
  const visit = (node: Node) => {
    if (node instanceof Text) {
      const spans = Array.from(
        letters.segment(node.textContent ?? ""),
        (part) => {
          const span = document.createElement("span");
          span.textContent = part.segment;
          span.style.display = "inline-block";
          span.style.whiteSpace = "pre";
          return span;
        },
      );
      node.replaceWith(...spans);
      slices.push(...spans);
    } else if (node instanceof HTMLImageElement) {
      slices.push(node);
    } else if (node instanceof SVGElement) {
      if (node.parentElement) slices.push(node.parentElement);
    } else {
      node.childNodes.forEach((child) => visit(child));
    }
  };
  // a snapshot of the list: replacing text nodes changes it on the way
  Array.from(row.childNodes).forEach(visit);
  return slices;
}

function animate(copy: HTMLElement, direction: number, leaving: boolean) {
  const away = {
    opacity: 0,
    filter: "blur(2px)",
    transform: `translateY(${(leaving ? -direction : direction) * TRAVEL_EM}em)`,
  };
  const home = { opacity: 1, filter: "blur(0px)", transform: "translateY(0)" };
  Array.from(copy.children).forEach((row, index) => {
    const slices = slice(row);
    const step = Math.min(STEP_MS, SPREAD_MS / Math.max(1, slices.length));
    slices.forEach((letter, at) =>
      letter.animate(leaving ? [home, away] : [away, home], {
        duration: LETTER_MS,
        delay: index * ROW_MS + at * step,
        easing: EASING,
        fill: "both",
      }),
    );
  });
}

/**
 * Rolls the text letter by letter when the track changes, like the phone player does.
 * React's own nodes are never split: both sides are played by throwaway copies on top.
 */
export default class TextRoll extends Component<TextRollProps> {
  private host = createRef<HTMLDivElement>();
  private content = createRef<HTMLDivElement>();
  private stage: HTMLElement | null = null;
  private resize: Animation | null = null;
  private timer = 0;

  getSnapshotBeforeUpdate(previous: TextRollProps): Leaving | null {
    const content = this.content.current;
    if (previous.id === this.props.id || !content) return null;
    return {
      copy: content.cloneNode(true) as HTMLElement,
      width: content.offsetWidth,
    };
  }

  componentDidUpdate(
    _props: TextRollProps,
    _state: unknown,
    leaving: Leaving | null,
  ) {
    if (leaving) this.roll(leaving);
  }

  componentWillUnmount() {
    this.rest();
  }

  private rest() {
    window.clearTimeout(this.timer);
    this.stage?.remove();
    this.stage = null;
    if (this.content.current) this.content.current.style.opacity = "";
    this.resize?.cancel();
    this.resize = null;
  }

  private roll({ copy, width }: Leaving) {
    this.rest();
    const host = this.host.current;
    const content = this.content.current;
    const calm = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!host || !content || calm || !("animate" in host)) return;

    const stage = document.createElement("div");
    stage.setAttribute("aria-hidden", "true");
    stage.style.cssText = "position:absolute;inset:0;pointer-events:none";
    const entering = content.cloneNode(true) as HTMLElement;
    for (const side of [copy, entering]) {
      side.style.cssText += ";position:absolute;inset:0;opacity:1";
      stage.append(side);
    }
    const next = content.offsetWidth;
    copy.style.right = entering.style.right = "auto";
    copy.style.width = `${width}px`;
    entering.style.width = `${next}px`;

    // whatever stands next to the text slides to its new place, no jump
    if (next !== width) {
      this.resize = host.animate(
        [{ width: `${width}px` }, { width: `${next}px` }],
        { duration: LETTER_MS + SPREAD_MS, easing: EASING },
      );
    }
    content.style.opacity = "0";
    host.append(stage);
    this.stage = stage;

    const direction = this.props.direction ?? 1;
    animate(copy, direction, true);
    animate(entering, direction, false);
    this.timer = window.setTimeout(
      () => this.rest(),
      LETTER_MS + SPREAD_MS + ROW_MS,
    );
  }

  render() {
    return (
      <div ref={this.host} className="relative min-w-0">
        <div ref={this.content} className={cn("min-w-0", this.props.className)}>
          {this.props.children}
        </div>
      </div>
    );
  }
}
