export type LyricsStyleId =
  | "karaoke"
  | "spread"
  | "typewriter"
  | "neon"
  | "echo"
  | "glitch"
  | "soft-blur"
  | "drift"
  | "bolt"
  | "rain"
  | "wall-scrawl"
  | "teal-sweep"
  | "crt"
  | "fisheye-tube"
  | "horror-stretch"
  | "stacked-poster"
  | "clipped-labels"
  | "chalk-sketch"
  | "marker-drift"
  | "prism-rows"
  | "swipe-neon"
  | "wet-glass"
  | "rubber-sway"
  | "color-burst"
  | "torn-paper"
  | "neon-drizzle"
  | "red-stage"
  | "vhs"
  | "word-float"
  | "flicker-serif"
  | "red-sparkle"
  | "wide-stack"
  | "negative-stack"
  | "minimal-focus";

export type LyricsStyleCategory =
  "classic" | "neon" | "retro" | "poster" | "kinetic";

export interface LyricsStyleDefinition {
  id: LyricsStyleId;
  name: string;
  category: LyricsStyleCategory;
  description: string;
}

export const DEFAULT_LYRICS_STYLE: LyricsStyleId = "karaoke";

export const LYRICS_STYLES: readonly LyricsStyleDefinition[] = [
  {
    id: "karaoke",
    name: "Karaoke",
    category: "classic",
    description: "Classic scrolling lyrics with smooth word-by-word highlight.",
  },
  {
    id: "spread",
    name: "Spread",
    category: "classic",
    description: "Bold serif typography justified cleanly across the stage.",
  },
  {
    id: "typewriter",
    name: "Typewriter",
    category: "classic",
    description: "Monospace lines typed out letter by letter with cursor.",
  },
  {
    id: "neon",
    name: "Neon",
    category: "neon",
    description: "Active words ignite with vibrant magenta neon bloom.",
  },
  {
    id: "echo",
    name: "Echo",
    category: "neon",
    description: "Chromatic pink and cyan trails echoing behind active words.",
  },
  {
    id: "glitch",
    name: "Glitch",
    category: "retro",
    description: "RGB chromatic slice glitches firing on the current word.",
  },
  {
    id: "soft-blur",
    name: "Blur Italic",
    category: "classic",
    description: "Editorial italic serif focusing smoothly out of soft blur.",
  },
  {
    id: "drift",
    name: "Drift",
    category: "kinetic",
    description: "Glowing words floating organically across the dark canvas.",
  },
  {
    id: "bolt",
    name: "Bolt",
    category: "poster",
    description: "Electric stacked punk type with flickering neon bolts.",
  },
  {
    id: "rain",
    name: "Rain",
    category: "retro",
    description: "Spherical fisheye stacked type with subtle raindrop grain.",
  },
  {
    id: "wall-scrawl",
    name: "Wall Scrawl",
    category: "poster",
    description: "Bold glowing headline over sketchy chalk wall scribbles.",
  },
  {
    id: "teal-sweep",
    name: "Teal Sweep",
    category: "neon",
    description: "Wide futuristic teal type with luminous horizontal flare.",
  },
  {
    id: "crt",
    name: "CRT",
    category: "retro",
    description:
      "Hot-pink phosphor tube text with scanlines and letter ghosts.",
  },
  {
    id: "fisheye-tube",
    name: "Fisheye Tube",
    category: "retro",
    description: "Barrel-warped neon magenta stack with dreamy CRT glow.",
  },
  {
    id: "horror-stretch",
    name: "Horror Stretch",
    category: "poster",
    description: "Crimson condensed type stretching tall on the sung word.",
  },
  {
    id: "stacked-poster",
    name: "Stacked Poster",
    category: "poster",
    description: "Chunky fiery red-orange poster stack punching in per word.",
  },
  {
    id: "clipped-labels",
    name: "Clipped Labels",
    category: "poster",
    description: "Collage paper label strips tilted behind each word.",
  },
  {
    id: "chalk-sketch",
    name: "Sketch",
    category: "poster",
    description: "Handwritten pastel pink and sky-blue marker lettering.",
  },
  {
    id: "marker-drift",
    name: "Marker Drift",
    category: "kinetic",
    description: "Single italic uppercase word drifting smoothly with bloom.",
  },
  {
    id: "prism-rows",
    name: "Prism Rows",
    category: "retro",
    description:
      "Stacked condensed rows with horizontal chromatic motion blur.",
  },
  {
    id: "swipe-neon",
    name: "Swipe Neon",
    category: "neon",
    description: "Twin acid-green neon words pulsing in glowing parallel rows.",
  },
  {
    id: "wet-glass",
    name: "Wet Glass",
    category: "neon",
    description: "Crimson and white glowing phrases seen through wet glass.",
  },
  {
    id: "rubber-sway",
    name: "Rubber Sway",
    category: "kinetic",
    description: "Playful rubbery letters squashing and swaying on the beat.",
  },
  {
    id: "color-burst",
    name: "Color Burst",
    category: "neon",
    description: "Punchy italic word bursting with radiant purple-pink aura.",
  },
  {
    id: "torn-paper",
    name: "Torn Paper",
    category: "poster",
    description: "Jagged white paper scraps stamped with black typewriter ink.",
  },
  {
    id: "neon-drizzle",
    name: "Neon Drizzle",
    category: "neon",
    description:
      "Luminous condensed white line with shimmering vertical drizzle.",
  },
  {
    id: "red-stage",
    name: "Red Stage",
    category: "neon",
    description: "High-bloom stage spotlight illuminating each active word.",
  },
  {
    id: "vhs",
    name: "VHS",
    category: "retro",
    description: "Retro blocky pixel OSD typography with cobalt shadow.",
  },
  {
    id: "word-float",
    name: "Word Float",
    category: "kinetic",
    description: "Single wide italic neon-yellow word floating gently center.",
  },
  {
    id: "flicker-serif",
    name: "Flicker Serif",
    category: "classic",
    description: "Tall condensed serif word with delicate analog halo flicker.",
  },
  {
    id: "red-sparkle",
    name: "Red Sparkle",
    category: "neon",
    description:
      "Clean glowing lowercase line framed by subtle twinkling sparks.",
  },
  {
    id: "wide-stack",
    name: "Wide Stack",
    category: "kinetic",
    description: "Wide uppercase stack lighting the active row in neon yellow.",
  },
  {
    id: "negative-stack",
    name: "Negative Stack",
    category: "kinetic",
    description: "Stark high-contrast bold italic stacked words.",
  },
  {
    id: "minimal-focus",
    name: "Focus Stack",
    category: "classic",
    description: "Tight three-line spotlight with crisp hierarchy.",
  },
] as const;

const STYLE_SET = new Set<string>(LYRICS_STYLES.map((style) => style.id));
const STYLE_MAP = new Map<LyricsStyleId, LyricsStyleDefinition>(
  LYRICS_STYLES.map((style) => [style.id, style]),
);

export function isLyricsStyleId(value: unknown): value is LyricsStyleId {
  return typeof value === "string" && STYLE_SET.has(value);
}

export function getLyricsStyleById(id: LyricsStyleId): LyricsStyleDefinition {
  return STYLE_MAP.get(id) ?? LYRICS_STYLES[0];
}
