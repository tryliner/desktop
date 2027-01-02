import { Component, createRef, type ReactNode } from "react";
import { cn } from "@/shared/lib";

const ROLL_MS = 250;
const ROW_MS = 25;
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
  id: string;
  direction?: 1 | -1;
  className?: string;
  children: ReactNode;
}

function rollRows(content: HTMLElement, direction: number, leaving: boolean) {
  const away = {
    opacity: 0,
    filter: "blur(2px)",
    transform: `translateY(${(leaving ? -direction : direction) * TRAVEL_EM}em)`,
  };
  const home = { opacity: 1, filter: "none", transform: "none" };
  return Array.from(content.children, (row, index) =>
    row.animate(leaving ? [home, away] : [away, home], {
      duration: ROLL_MS,
      delay: index * ROW_MS,
      easing: EASING,
      fill: leaving ? "both" : "backwards",
    }),
  );
}

export default class TextRoll extends Component<TextRollProps> {
  private host = createRef<HTMLDivElement>();
  private content = createRef<HTMLDivElement>();
  private entering: Animation[] = [];
  private leaving: HTMLElement | null = null;

  getSnapshotBeforeUpdate(previous: TextRollProps) {
    const content = this.content.current;
    if (previous.id === this.props.id || !content) return null;
    const copy = content.cloneNode(true) as HTMLElement;
    copy.inert = true;
    copy.style.position = "absolute";
    copy.style.inset = "0 auto auto 0";
    copy.style.width = getComputedStyle(content).width;
    return copy;
  }

  componentDidUpdate(
    _props: TextRollProps,
    _state: unknown,
    copy: HTMLElement | null,
  ) {
    if (!copy) return;
    for (const animation of this.entering) animation.cancel();
    this.entering = [];
    this.leaving?.remove();
    this.leaving = null;
    const host = this.host.current;
    const content = this.content.current;
    if (!host || !content || !("animate" in host)) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    host.append(copy);
    this.leaving = copy;
    const direction = this.props.direction ?? 1;
    const last = rollRows(copy, direction, true).at(-1);
    this.entering = rollRows(content, direction, false);
    const remove = () => {
      copy.remove();
      if (this.leaving === copy) this.leaving = null;
    };
    if (last) last.onfinish = remove;
    else remove();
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
