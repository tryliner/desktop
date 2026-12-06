import { useState, type ReactNode } from "react";
import { cn } from "@/shared/lib";

export type LinkHandler = (url: string) => void;

interface InlineRule {
  pattern: RegExp;
  render: (
    match: RegExpExecArray,
    key: string,
    onLink: LinkHandler,
  ) => ReactNode;
}

export function isSafeLink(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function link(
  url: string,
  label: ReactNode,
  key: string,
  onLink: LinkHandler,
): ReactNode {
  return (
    <a
      key={key}
      href={url}
      data-no-window-drag
      onClick={(event) => {
        event.preventDefault();
        onLink(url);
      }}
      className="cursor-pointer font-[500] text-accent-brand-text no-underline hover:underline"
    >
      {label}
    </a>
  );
}

function Spoiler({ children }: { children: ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={() => setRevealed(true)}
      onKeyDown={(event) => {
        if (event.key === "Enter") setRevealed(true);
      }}
      className={cn(
        "rounded-xs px-[3px] transition-colors",
        revealed
          ? "bg-fill"
          : "cursor-pointer bg-fill-strong text-transparent [&_*]:!text-transparent",
      )}
    >
      {children}
    </span>
  );
}

function wrapped(
  pattern: RegExp,
  Tag: "strong" | "em" | "u" | "s",
  className?: string,
): InlineRule {
  return {
    pattern,
    render: (match, key, onLink) => (
      <Tag key={key} className={className}>
        {renderInline(match[1], onLink, key)}
      </Tag>
    ),
  };
}

const INLINE_RULES: InlineRule[] = [
  {
    pattern: /\\([\\`*_~|[\]()<>#>.-])/,
    render: (match) => match[1],
  },
  {
    pattern: /`([^`\n]+)`/,
    render: (match, key) => (
      <code
        key={key}
        className="rounded-xs bg-fill px-[5px] py-[1px] font-mono text-[0.92em]"
      >
        {match[1]}
      </code>
    ),
  },
  {
    pattern: /\[((?:[^[\]]|\[[^[\]]*\])+)\]\(<?(https:\/\/[^\s)>]+)>?\)/,
    render: (match, key, onLink) =>
      isSafeLink(match[2])
        ? link(match[2], renderInline(match[1], onLink, key), key, onLink)
        : match[0],
  },
  {
    pattern: /<?(https:\/\/[^\s<>]*[^\s<>.,:;!?'")\]*_~|])>?/,
    render: (match, key, onLink) =>
      isSafeLink(match[1]) ? link(match[1], match[1], key, onLink) : match[0],
  },
  {
    pattern: /\|\|([\s\S]+?)\|\|/,
    render: (match, key, onLink) => (
      <Spoiler key={key}>{renderInline(match[1], onLink, key)}</Spoiler>
    ),
  },
  wrapped(/\*\*([\s\S]+?)\*\*(?!\*)/, "strong", "font-[650] text-text-primary"),
  wrapped(/__([\s\S]+?)__(?!_)/, "u", "underline underline-offset-2"),
  wrapped(/~~([\s\S]+?)~~/, "s"),
  wrapped(/\*(?!\s)((?:\*\*|[^*])+?)(?<!\s)\*(?!\*)/, "em", "italic"),
  wrapped(
    /(?<![\p{L}\p{N}_])_(?!_)([^_]+?)_(?![\p{L}\p{N}_])/u,
    "em",
    "italic",
  ),
];

export function renderInline(
  source: string,
  onLink: LinkHandler,
  prefix = "i",
): ReactNode[] {
  const nodes: ReactNode[] = [];
  let rest = source;
  let index = 0;
  while (rest) {
    let best: { match: RegExpExecArray; rule: InlineRule } | null = null;
    for (const rule of INLINE_RULES) {
      const match = rule.pattern.exec(rest);
      if (match && (!best || match.index < best.match.index)) {
        best = { match, rule };
      }
    }
    if (!best) {
      nodes.push(rest);
      break;
    }
    if (best.match.index > 0) nodes.push(rest.slice(0, best.match.index));
    nodes.push(best.rule.render(best.match, `${prefix}-${index}`, onLink));
    rest = rest.slice(best.match.index + best.match[0].length);
    index += 1;
  }
  return nodes;
}

const HEADING = /^(#{1,3})\s+(.+)$/;
const SUBTEXT = /^-#\s+(.+)$/;
const BULLET = /^\s*[-*]\s+(.+)$/;
const ORDERED = /^\s*(\d+)\.\s+(.+)$/;
const QUOTE = /^>\s?(.*)$/;
const FENCE = /^```/;

const HEADING_CLASS = [
  "text-heading font-[650]",
  "text-title font-[650]",
  "text-label font-[650]",
];

export function renderMarkdown(
  source: string,
  onLink: LinkHandler,
): ReactNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let cursor = 0;

  const collect = (pattern: RegExp) => {
    const matches: RegExpExecArray[] = [];
    while (cursor < lines.length) {
      const match = pattern.exec(lines[cursor]);
      if (!match) break;
      matches.push(match);
      cursor += 1;
    }
    return matches;
  };

  while (cursor < lines.length) {
    const line = lines[cursor];
    const key = `b-${cursor}`;

    if (FENCE.test(line)) {
      const end = lines.findIndex(
        (candidate, at) => at > cursor && FENCE.test(candidate),
      );
      if (end !== -1) {
        blocks.push(
          <pre
            key={key}
            className="m-0 shrink-0 overflow-x-auto rounded-control bg-fill p-[10px] text-left font-mono text-caption"
          >
            {lines.slice(cursor + 1, end).join("\n")}
          </pre>,
        );
        cursor = end + 1;
        continue;
      }
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push(
        <div
          key={key}
          className={cn(
            "leading-[1.3] text-text-primary",
            HEADING_CLASS[heading[1].length - 1],
          )}
        >
          {renderInline(heading[2], onLink, key)}
        </div>,
      );
      cursor += 1;
      continue;
    }

    const subtext = SUBTEXT.exec(line);
    if (subtext) {
      blocks.push(
        <div key={key} className="text-caption text-text-tertiary">
          {renderInline(subtext[1], onLink, key)}
        </div>,
      );
      cursor += 1;
      continue;
    }

    if (BULLET.test(line)) {
      blocks.push(
        <ul key={key} className="m-0 list-disc pl-[18px] text-left">
          {collect(BULLET).map((match, at) => (
            <li key={at}>{renderInline(match[1], onLink, `${key}-${at}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (ORDERED.test(line)) {
      const items = collect(ORDERED);
      blocks.push(
        <ol
          key={key}
          start={Number(items[0][1])}
          className="m-0 list-decimal pl-[18px] text-left"
        >
          {items.map((match, at) => (
            <li key={at}>{renderInline(match[2], onLink, `${key}-${at}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    if (QUOTE.test(line)) {
      blocks.push(
        <blockquote
          key={key}
          className="m-0 rounded-control bg-fill-subtle px-[10px] py-[6px] text-left"
        >
          {collect(QUOTE).map((match, at) => (
            <div key={at} className="min-h-[1lh]">
              {renderInline(match[1], onLink, `${key}-${at}`)}
            </div>
          ))}
        </blockquote>,
      );
      continue;
    }

    blocks.push(
      <div key={key} className="min-h-[0.5lh]">
        {renderInline(line, onLink, key)}
      </div>,
    );
    cursor += 1;
  }

  return blocks;
}
