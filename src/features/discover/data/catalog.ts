export type DiscoverCategory = "chart" | "mood" | "genre" | "custom";

export interface DiscoverCoverMeta {
  kind: DiscoverCategory;
  badge: string;
  headline: string;
  sublabel?: string;
  palette: readonly [string, string, string];
}

export interface DiscoverPlaylistCardItem {
  id: string;
  kind: DiscoverCategory;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  cover: DiscoverCoverMeta;
  searchQueries: readonly string[];
  countryCode?: string;
  countryName?: string;
  canRegenerate: boolean;
  seed?: string;
}

export interface CountryChartEntry {
  code: string;
  name: string;
  shortName: string;
  aliases: readonly string[];
  palette: readonly [string, string, string];
  featured?: boolean;
  isViral?: boolean;
}

export interface CuratedMixSpec {
  slug: string;
  title: string;
  headline: string;
  subtitle: string;
  description: string;
  palette: readonly [string, string, string];
  keywords: readonly string[];
  searchQueries: readonly string[];
}

export const COUNTRY_CHARTS: readonly CountryChartEntry[] = [
  {
    code: "ZZ",
    name: "Global",
    shortName: "GLOBAL",
    aliases: ["global", "world", "worldwide", "international"],
    palette: ["#1e3a8a", "#0f766e", "#06b6d4"],
    featured: true,
  },
  {
    code: "PL",
    name: "Poland",
    shortName: "POLAND",
    aliases: ["poland", "polska", "pl", "polish"],
    palette: ["#be123c", "#e11d48", "#fb7185"],
    featured: true,
  },
  {
    code: "US",
    name: "USA",
    shortName: "USA",
    aliases: [
      "usa",
      "us",
      "united states",
      "america",
      "american",
      "states",
      "u.s.",
      "u.s.a.",
    ],
    palette: ["#1d4ed8", "#4338ca", "#dc2626"],
    featured: true,
  },
  {
    code: "GB",
    name: "United Kingdom",
    shortName: "UK",
    aliases: ["uk", "gb", "united kingdom", "britain", "england", "british"],
    palette: ["#312e81", "#7e22ce", "#ec4899"],
    featured: true,
  },
  {
    code: "DE",
    name: "Germany",
    shortName: "GERMANY",
    aliases: ["germany", "deutschland", "de", "german"],
    palette: ["#991b1b", "#d97706", "#f59e0b"],
    featured: true,
  },
  {
    code: "FR",
    name: "France",
    shortName: "FRANCE",
    aliases: ["france", "fr", "french"],
    palette: ["#1e40af", "#6d28d9", "#e11d48"],
    featured: true,
  },
  {
    code: "ES",
    name: "Spain",
    shortName: "SPAIN",
    aliases: ["spain", "espana", "españa", "es", "spanish"],
    palette: ["#b91c1c", "#ea580c", "#facc15"],
    featured: true,
  },
  {
    code: "IT",
    name: "Italy",
    shortName: "ITALY",
    aliases: ["italy", "italia", "it", "italian"],
    palette: ["#047857", "#0d9488", "#e11d48"],
    featured: true,
  },
  {
    code: "UA",
    name: "Ukraine",
    shortName: "UKRAINE",
    aliases: ["ukraine", "ukraina", "ua", "ukrainian", "україна"],
    palette: ["#1d4ed8", "#2563eb", "#eab308"],
    featured: true,
  },
  {
    code: "BR",
    name: "Brazil",
    shortName: "BRAZIL",
    aliases: ["brazil", "brasil", "br", "brazilian"],
    palette: ["#15803d", "#059669", "#eab308"],
    featured: true,
  },
  {
    code: "JP",
    name: "Japan",
    shortName: "JAPAN",
    aliases: ["japan", "jp", "japanese", "tokyo"],
    palette: ["#881337", "#be123c", "#f43f5e"],
    featured: true,
  },
  {
    code: "KR",
    name: "South Korea",
    shortName: "KOREA",
    aliases: ["south korea", "korea", "kr", "korean", "seoul"],
    palette: ["#4c1d95", "#7c3aed", "#ec4899"],
    featured: true,
  },
  {
    code: "VIRAL",
    name: "Global",
    shortName: "VIRAL",
    aliases: ["viral", "viral 50", "trending"],
    palette: ["#065f46", "#059669", "#34d399"],
    featured: true,
    isViral: true,
  },
  {
    code: "CA",
    name: "Canada",
    shortName: "CANADA",
    aliases: ["canada", "ca", "canadian"],
    palette: ["#991b1b", "#dc2626", "#f87171"],
  },
  {
    code: "AU",
    name: "Australia",
    shortName: "AUSTRALIA",
    aliases: ["australia", "au", "australian", "aussie"],
    palette: ["#0c4a6e", "#0284c7", "#38bdf8"],
  },
  {
    code: "NL",
    name: "Netherlands",
    shortName: "NETHERLANDS",
    aliases: ["netherlands", "holland", "nl", "dutch"],
    palette: ["#c2410c", "#ea580c", "#fb923c"],
  },
  {
    code: "SE",
    name: "Sweden",
    shortName: "SWEDEN",
    aliases: ["sweden", "sverige", "se", "swedish"],
    palette: ["#1e3a8a", "#2563eb", "#facc15"],
  },
  {
    code: "NO",
    name: "Norway",
    shortName: "NORWAY",
    aliases: ["norway", "norge", "no", "norwegian"],
    palette: ["#7f1d1d", "#1d4ed8", "#ef4444"],
  },
  {
    code: "MX",
    name: "Mexico",
    shortName: "MEXICO",
    aliases: ["mexico", "méxico", "mx", "mexican"],
    palette: ["#14532d", "#16a34a", "#dc2626"],
  },
  {
    code: "AR",
    name: "Argentina",
    shortName: "ARGENTINA",
    aliases: ["argentina", "ar", "argentine"],
    palette: ["#0369a1", "#38bdf8", "#f59e0b"],
  },
  {
    code: "TR",
    name: "Turkey",
    shortName: "TURKEY",
    aliases: ["turkey", "türkiye", "turkiye", "tr", "turkish"],
    palette: ["#991b1b", "#dc2626", "#f43f5e"],
  },
  {
    code: "ID",
    name: "Indonesia",
    shortName: "INDONESIA",
    aliases: ["indonesia", "id", "indonesian"],
    palette: ["#9f1239", "#e11d48", "#fb7185"],
  },
  {
    code: "PT",
    name: "Portugal",
    shortName: "PORTUGAL",
    aliases: ["portugal", "pt", "portuguese"],
    palette: ["#166534", "#b91c1c", "#eab308"],
  },
  {
    code: "CZ",
    name: "Czechia",
    shortName: "CZECHIA",
    aliases: ["czechia", "czech", "czech republic", "cz"],
    palette: ["#1e3a8a", "#dc2626", "#60a5fa"],
  },
  {
    code: "AT",
    name: "Austria",
    shortName: "AUSTRIA",
    aliases: ["austria", "österreich", "at", "austrian"],
    palette: ["#991b1b", "#ef4444", "#fca5a5"],
  },
  {
    code: "CH",
    name: "Switzerland",
    shortName: "SWITZERLAND",
    aliases: ["switzerland", "schweiz", "ch", "swiss"],
    palette: ["#991b1b", "#b91c1c", "#f87171"],
  },
  {
    code: "BE",
    name: "Belgium",
    shortName: "BELGIUM",
    aliases: ["belgium", "be", "belgian"],
    palette: ["#78350f", "#d97706", "#dc2626"],
  },
  {
    code: "IE",
    name: "Ireland",
    shortName: "IRELAND",
    aliases: ["ireland", "ie", "irish"],
    palette: ["#14532d", "#16a34a", "#f97316"],
  },
  {
    code: "IN",
    name: "India",
    shortName: "INDIA",
    aliases: ["india", "in", "indian"],
    palette: ["#c2410c", "#ea580c", "#16a34a"],
  },
  {
    code: "RU",
    name: "Russia",
    shortName: "RUSSIA",
    aliases: ["russia", "ru", "russian", "россия"],
    palette: ["#1e3a8a", "#2563eb", "#dc2626"],
  },
  {
    code: "FI",
    name: "Finland",
    shortName: "FINLAND",
    aliases: ["finland", "suomi", "fi", "finnish"],
    palette: ["#1e3a8a", "#3b82f6", "#93c5fd"],
  },
  {
    code: "DK",
    name: "Denmark",
    shortName: "DENMARK",
    aliases: ["denmark", "danmark", "dk", "danish"],
    palette: ["#881337", "#e11d48", "#fb7185"],
  },
  {
    code: "CO",
    name: "Colombia",
    shortName: "COLOMBIA",
    aliases: ["colombia", "co", "colombian"],
    palette: ["#ca8a04", "#1d4ed8", "#dc2626"],
  },
  {
    code: "RO",
    name: "Romania",
    shortName: "ROMANIA",
    aliases: ["romania", "ro", "romanian"],
    palette: ["#1e3a8a", "#eab308", "#dc2626"],
  },
  {
    code: "GR",
    name: "Greece",
    shortName: "GREECE",
    aliases: ["greece", "gr", "greek"],
    palette: ["#0369a1", "#0284c7", "#38bdf8"],
  },
  {
    code: "HU",
    name: "Hungary",
    shortName: "HUNGARY",
    aliases: ["hungary", "hu", "hungarian"],
    palette: ["#991b1b", "#15803d", "#ef4444"],
  },
];

export const MOOD_MIXES: readonly CuratedMixSpec[] = [
  {
    slug: "chill",
    title: "Chill Vibes",
    headline: "CHILL",
    subtitle: "Laid-back grooves, mellow indie & soft beats",
    description:
      "A fresh, randomly curated mix of laid-back grooves, soft indie, and mellow chillout tracks.",
    palette: ["#0f766e", "#0e7490", "#38bdf8"],
    keywords: [
      "chill",
      "chillout",
      "relax",
      "relaxing",
      "mellow",
      "calm",
      "lofi",
      "lo-fi",
      "laid back",
      "unwind",
    ],
    searchQueries: [
      "chill vibes playlist",
      "chill indie mellow songs",
      "chillout relaxing music",
      "lofi chill beats songs",
    ],
  },
  {
    slug: "late-night",
    title: "Late Night Drive",
    headline: "NIGHT",
    subtitle: "Moody synths, after-hours R&B & nocturnal cuts",
    description:
      "Atmospheric after-hours tracks built for empty highways and midnight listening.",
    palette: ["#1e1b4b", "#4c1d95", "#7c3aed"],
    keywords: [
      "night",
      "late night",
      "midnight",
      "drive",
      "night drive",
      "after hours",
      "nocturnal",
      "dark",
      "3am",
    ],
    searchQueries: [
      "late night drive playlist",
      "midnight vibes dark r&b synth",
      "after hours moody songs",
      "night drive electronic chill",
    ],
  },
  {
    slug: "workout",
    title: "Workout & Gym",
    headline: "GYM",
    subtitle: "High-voltage rap, EDM & relentless energy",
    description:
      "Hard-hitting, high-BPM tracks to push through every set and sprint.",
    palette: ["#991b1b", "#ea580c", "#f59e0b"],
    keywords: [
      "workout",
      "gym",
      "training",
      "fitness",
      "running",
      "run",
      "cardio",
      "pump",
      "beast mode",
      "hype",
      "energy",
      "energetic",
    ],
    searchQueries: [
      "gym workout hype playlist",
      "high energy workout rap edm",
      "running cardio hits music",
      "beast mode training songs",
    ],
  },
  {
    slug: "focus",
    title: "Deep Focus",
    headline: "FOCUS",
    subtitle: "Ambient textures, instrumental beats & flow state",
    description:
      "Distraction-free instrumental and ambient soundscapes for studying, coding, and deep work.",
    palette: ["#1e3a8a", "#0369a1", "#06b6d4"],
    keywords: [
      "focus",
      "study",
      "studying",
      "work",
      "coding",
      "programming",
      "concentration",
      "deep work",
      "instrumental",
      "productive",
    ],
    searchQueries: [
      "deep focus study instrumental playlist",
      "ambient focus coding music",
      "lofi study beats focus",
      "concentration instrumental tracks",
    ],
  },
  {
    slug: "feel-good",
    title: "Feel Good",
    headline: "HAPPY",
    subtitle: "Sunlit pop, upbeat funk & instant mood boosters",
    description:
      "Bright, feel-good anthems and sunny grooves to lift the room.",
    palette: ["#b45309", "#f59e0b", "#facc15"],
    keywords: [
      "happy",
      "feel good",
      "good mood",
      "upbeat",
      "sunny",
      "summer",
      "joy",
      "positive",
      "cheerful",
      "uplifting",
    ],
    searchQueries: [
      "feel good happy hits playlist",
      "upbeat summer pop songs",
      "good vibes happy music",
      "sunshine feel good tracks",
    ],
  },
  {
    slug: "sad",
    title: "Sad & Melancholy",
    headline: "SAD",
    subtitle: "Heartfelt ballads, moody acoustics & quiet confessions",
    description:
      "Tender, melancholic tracks for late reflections and heavy weather.",
    palette: ["#1e293b", "#334155", "#64748b"],
    keywords: [
      "sad",
      "melancholy",
      "heartbreak",
      "crying",
      "cry",
      "emotional",
      "lonely",
      "depressed",
      "moody",
      "broken",
    ],
    searchQueries: [
      "sad songs emotional playlist",
      "melancholy indie ballads",
      "heartbreak acoustic songs",
      "late night sad vibes music",
    ],
  },
  {
    slug: "party",
    title: "Party & Club",
    headline: "PARTY",
    subtitle: "Dancefloor bangers, club edits & weekend anthems",
    description:
      "Non-stop floor fillers, club remixes, and big-room crowd favorites.",
    palette: ["#86198f", "#db2777", "#f43f5e"],
    keywords: [
      "party",
      "club",
      "dance",
      "dancefloor",
      "weekend",
      "pregame",
      "rave",
      "bangers",
    ],
    searchQueries: [
      "party club bangers playlist",
      "dancefloor hits club music",
      "weekend party pop hip hop",
      "house club dance anthems",
    ],
  },
  {
    slug: "morning",
    title: "Morning Coffee",
    headline: "MORNING",
    subtitle: "Warm acoustics, soft soul & gentle starts",
    description:
      "Easygoing acoustic, indie folk, and warm soul tracks for slow mornings.",
    palette: ["#78350f", "#b45309", "#d97706"],
    keywords: [
      "morning",
      "coffee",
      "cafe",
      "breakfast",
      "acoustic",
      "cozy",
      "warm",
      "sunday",
    ],
    searchQueries: [
      "morning coffee acoustic playlist",
      "cozy cafe indie folk songs",
      "soft morning soul music",
      "sunday morning acoustic vibes",
    ],
  },
  {
    slug: "gaming",
    title: "Gaming & Hype",
    headline: "GAMING",
    subtitle: "Bass-heavy electronic, trap & adrenaline cuts",
    description:
      "Fast-paced bass, phonk, electronic, and trap tracks tuned for long gaming sessions.",
    palette: ["#4338ca", "#7c3aed", "#06b6d4"],
    keywords: [
      "gaming",
      "gamer",
      "esports",
      "fps",
      "cyberpunk",
      "adrenaline",
      "montage",
      "tryhard",
    ],
    searchQueries: [
      "gaming music hype bass playlist",
      "electronic trap gaming tracks",
      "cyberpunk phonk gaming beats",
      "high energy gaming songs",
    ],
  },
  {
    slug: "sleep",
    title: "Sleep & Ambient",
    headline: "SLEEP",
    subtitle: "Soft piano, dreamy drones & peaceful soundscapes",
    description:
      "Gentle ambient textures and hushed instrumentals to help you drift off.",
    palette: ["#0f172a", "#1e3a8a", "#312e81"],
    keywords: [
      "sleep",
      "sleeping",
      "bedtime",
      "ambient",
      "peaceful",
      "meditation",
      "calm",
      "dreamy",
      "soft piano",
    ],
    searchQueries: [
      "sleep ambient peaceful music playlist",
      "soft piano ambient sleep",
      "dreamy calm night instrumentals",
      "deep sleep relaxing soundscapes",
    ],
  },
  {
    slug: "rainy-day",
    title: "Rainy Day",
    headline: "RAINY",
    subtitle: "Cozy indie, soft jazz & windowpane moods",
    description:
      "Warm lo-fi, indie ballads, and hushed jazz for overcast afternoons.",
    palette: ["#1e3a5f", "#3b82f6", "#64748b"],
    keywords: [
      "rain",
      "rainy",
      "rainy day",
      "storm",
      "autumn",
      "fall",
      "winter",
    ],
    searchQueries: [
      "rainy day cozy indie jazz playlist",
      "rainy afternoon chill acoustic songs",
      "autumn cozy mellow vibes",
      "rainy day lofi jazz beats",
    ],
  },
  {
    slug: "road-trip",
    title: "Road Trip",
    headline: "ROAD",
    subtitle: "Sing-along classics, cruising rock & highway hits",
    description:
      "Windows-down sing-alongs and open-road anthems across decades.",
    palette: ["#065f46", "#0d9488", "#f59e0b"],
    keywords: ["road trip", "roadtrip", "car", "driving", "highway", "travel"],
    searchQueries: [
      "road trip sing along hits playlist",
      "driving classic rock pop songs",
      "highway cruise music",
      "car ride hits playlist",
    ],
  },
];

export const GENRE_MIXES: readonly CuratedMixSpec[] = [
  {
    slug: "hip-hop",
    title: "Hip-Hop & Rap",
    headline: "HIP-HOP",
    subtitle: "Essential rap bars, trap anthems & boom-bap cuts",
    description:
      "From chart-topping trap and melodic rap to timeless hip-hop staples.",
    palette: ["#7f1d1d", "#b91c1c", "#f59e0b"],
    keywords: ["hip hop", "hip-hop", "hiphop", "rap", "trap", "boom bap"],
    searchQueries: [
      "hip hop rap hits playlist",
      "best trap rap songs",
      "modern hip hop essentials",
      "classic and new rap tracks",
    ],
  },
  {
    slug: "pop",
    title: "Pop Hits",
    headline: "POP",
    subtitle: "Today's biggest hooks, chart smashes & radio staples",
    description:
      "Fresh pop hits, massive choruses, and global chart favorites.",
    palette: ["#9d174d", "#ec4899", "#f472b6"],
    keywords: ["pop", "pop hits", "mainstream", "radio hits", "synthpop"],
    searchQueries: [
      "today pop hits playlist",
      "top pop songs 2026",
      "biggest pop hits music",
      "fresh pop anthems",
    ],
  },
  {
    slug: "electronic",
    title: "Electronic & Dance",
    headline: "EDM",
    subtitle: "House, techno, drum & bass and festival favorites",
    description:
      "Pulsing house, melodic techno, D&B, and fresh electronic cuts.",
    palette: ["#1e3a8a", "#0284c7", "#22d3ee"],
    keywords: [
      "electronic",
      "edm",
      "house",
      "techno",
      "dnb",
      "drum and bass",
      "trance",
      "dubstep",
      "electro",
    ],
    searchQueries: [
      "electronic dance house hits playlist",
      "melodic techno deep house songs",
      "edm festival anthems",
      "drum and bass electronic tracks",
    ],
  },
  {
    slug: "indie",
    title: "Indie & Alternative",
    headline: "INDIE",
    subtitle: "Dream pop, alt-rock gems & bedroom indie favorites",
    description:
      "Guitars, synths, and standout tracks from the indie and alternative underground.",
    palette: ["#065f46", "#10b981", "#a7f3d0"],
    keywords: [
      "indie",
      "alternative",
      "alt",
      "indie rock",
      "indie pop",
      "dream pop",
      "shoegaze",
    ],
    searchQueries: [
      "indie alternative essentials playlist",
      "best indie rock dream pop songs",
      "modern indie pop hits",
      "alternative indie favorites",
    ],
  },
  {
    slug: "rock",
    title: "Rock Essentials",
    headline: "ROCK",
    subtitle: "Anthemic riffs, classic legends & modern rock",
    description:
      "Guitar-driven anthems spanning classic rock legends and modern alt-rock.",
    palette: ["#7c2d12", "#c2410c", "#fb923c"],
    keywords: ["rock", "classic rock", "alt rock", "punk", "grunge", "guitar"],
    searchQueries: [
      "rock classics and modern rock playlist",
      "best rock anthems songs",
      "alternative rock hits",
      "classic rock essentials",
    ],
  },
  {
    slug: "rnb",
    title: "R&B & Soul",
    headline: "R&B",
    subtitle: "Velvet vocals, alt-R&B & neo-soul warmth",
    description:
      "Silky contemporary R&B, late-night slow jams, and timeless soul.",
    palette: ["#581c87", "#9333ea", "#c084fc"],
    keywords: ["r&b", "rnb", "soul", "neo soul", "slow jams"],
    searchQueries: [
      "r&b soul hits playlist",
      "smooth contemporary r&b songs",
      "alt r&b neo soul tracks",
      "modern r&b slow jams",
    ],
  },
  {
    slug: "phonk",
    title: "Phonk & Drift",
    headline: "PHONK",
    subtitle: "Cowbells, distorted 808s & midnight drift edits",
    description:
      "Aggressive drift phonk, Memphis-inspired beats, and Brazilian funk energy.",
    palette: ["#3b0764", "#9333ea", "#ef4444"],
    keywords: ["phonk", "drift phonk", "brazilian phonk", "drift", "memphis"],
    searchQueries: [
      "drift phonk hits playlist",
      "best phonk music songs",
      "brazilian phonk aggressive beats",
      "midnight drift phonk tracks",
    ],
  },
  {
    slug: "metal",
    title: "Metal & Hard Rock",
    headline: "METAL",
    subtitle: "Crushing riffs, metalcore & heavy classics",
    description:
      "Heavy riffs, soaring choruses, and relentless drums from metalcore to thrash.",
    palette: ["#18181b", "#7f1d1d", "#dc2626"],
    keywords: ["metal", "metalcore", "heavy metal", "hard rock", "nu metal"],
    searchQueries: [
      "heavy metal hard rock playlist",
      "best metalcore modern metal songs",
      "classic heavy metal anthems",
      "nu metal hard rock tracks",
    ],
  },
  {
    slug: "jazz",
    title: "Jazz & Neo-Soul",
    headline: "JAZZ",
    subtitle: "Warm brass, smooth grooves & modern jazz cats",
    description:
      "Timeless blue-note standards blended with contemporary London and Tokyo jazz.",
    palette: ["#713f12", "#a16207", "#f59e0b"],
    keywords: ["jazz", "smooth jazz", "bebop", "saxophone", "blues"],
    searchQueries: [
      "modern jazz smooth grooves playlist",
      "classic jazz cafe standards",
      "chill jazz instrumental songs",
      "neo soul jazz tracks",
    ],
  },
  {
    slug: "kpop",
    title: "K-Pop",
    headline: "K-POP",
    subtitle: "Seoul's biggest comebacks, idol hits & global bops",
    description:
      "High-gloss K-Pop hits, viral choreography anthems, and fresh releases.",
    palette: ["#831843", "#ec4899", "#8b5cf6"],
    keywords: ["kpop", "k-pop", "korean pop", "korean"],
    searchQueries: [
      "k-pop hits playlist",
      "top kpop songs 2026",
      "best kpop comebacks music",
      "popular korean pop tracks",
    ],
  },
  {
    slug: "latin",
    title: "Latin & Reggaeton",
    headline: "LATIN",
    subtitle: "Perreo heaters, Latin pop & tropical rhythms",
    description: "Global reggaeton, Latin trap, and sun-soaked urbano hits.",
    palette: ["#9a3412", "#ea580c", "#ec4899"],
    keywords: ["latin", "reggaeton", "latino", "urbano", "bachata", "salsa"],
    searchQueries: [
      "reggaeton latin hits playlist",
      "top latin urbano songs",
      "latin pop reggaeton party",
      "best reggaeton tracks",
    ],
  },
  {
    slug: "polish-rap",
    title: "Polish Rap",
    headline: "PL RAP",
    subtitle: "Top Polish hip-hop, newschool & Warsaw street cuts",
    description:
      "The biggest tracks and freshest drops from the Polish rap and hip-hop scene.",
    palette: ["#881337", "#dc2626", "#f43f5e"],
    keywords: [
      "polish rap",
      "polski rap",
      "pl rap",
      "polish hip hop",
      "polski hip hop",
      "polska muzyka",
    ],
    searchQueries: [
      "polski rap hity playlist",
      "polish hip hop top songs",
      "najlepszy polski rap",
      "nowy polski rap tracks",
    ],
  },
  {
    slug: "synthwave",
    title: "Synthwave",
    headline: "SYNTH",
    subtitle: "Neon arpeggios, outrun nostalgia & retro-future beats",
    description:
      "Analog 80s synths, glowing outrun melodies, and retro-futuristic soundscapes.",
    palette: ["#312e81", "#c026d3", "#06b6d4"],
    keywords: [
      "synthwave",
      "retrowave",
      "outrun",
      "vaporwave",
      "80s synth",
      "neon",
    ],
    searchQueries: [
      "synthwave retrowave outrun playlist",
      "neon 80s synthwave songs",
      "darksynth cyberpunk music",
      "chillwave synthwave tracks",
    ],
  },
  {
    slug: "classical",
    title: "Classical Essentials",
    headline: "CLASSIC",
    subtitle: "Iconic symphonies, solo piano & cinematic scores",
    description:
      "Timeless orchestral masterpieces, solo piano works, and modern neoclassical.",
    palette: ["#3f3f46", "#52525b", "#a1a1aa"],
    keywords: [
      "classical",
      "orchestra",
      "symphony",
      "piano",
      "violin",
      "soundtrack",
      "cinematic",
      "neoclassical",
    ],
    searchQueries: [
      "classical music essentials playlist",
      "beautiful solo piano classical",
      "famous orchestral symphonies",
      "neoclassical cinematic piano",
    ],
  },
];

const CUSTOM_PALETTES: readonly (readonly [string, string, string])[] = [
  ["#1d4ed8", "#7c3aed", "#ec4899"],
  ["#0f766e", "#0284c7", "#38bdf8"],
  ["#991b1b", "#ea580c", "#f59e0b"],
  ["#4c1d95", "#9333ea", "#f472b6"],
  ["#065f46", "#059669", "#34d399"],
  ["#881337", "#e11d48", "#fb7185"],
  ["#1e3a8a", "#4338ca", "#06b6d4"],
  ["#78350f", "#d97706", "#facc15"],
];

export function hashDiscoverString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function todayDiscoverSeed(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export function randomDiscoverSeed(): string {
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function isDiscoverPlaylistId(id: string): boolean {
  return id.startsWith("discover:");
}

export function buildDiscoverPlaylistId(
  kind: DiscoverCategory,
  slug: string,
  seed?: string,
): string {
  const cleanSlug = encodeURIComponent(slug);
  if (kind === "chart" || !seed) return `discover:${kind}:${cleanSlug}`;
  return `discover:${kind}:${cleanSlug}:${encodeURIComponent(seed)}`;
}

export interface ParsedDiscoverId {
  kind: DiscoverCategory;
  slug: string;
  seed?: string;
}

export function parseDiscoverPlaylistId(id: string): ParsedDiscoverId | null {
  if (!id.startsWith("discover:")) return null;
  const parts = id.split(":");
  const kind = parts[1] as DiscoverCategory | undefined;
  if (
    kind !== "chart" &&
    kind !== "mood" &&
    kind !== "genre" &&
    kind !== "custom"
  ) {
    return null;
  }
  const rawSlug = parts[2];
  if (!rawSlug) return null;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    // keep raw slug if malformed
  }
  let seed: string | undefined;
  if (parts[3]) {
    try {
      seed = decodeURIComponent(parts.slice(3).join(":"));
    } catch {
      seed = parts.slice(3).join(":");
    }
  }
  return { kind, slug, seed };
}

export function chartToCard(
  entry: CountryChartEntry,
): DiscoverPlaylistCardItem {
  const isViral = Boolean(entry.isViral);
  const title = isViral ? "Viral 50 — Global" : `Top 50 — ${entry.name}`;
  const subtitle = isViral
    ? "The most viral tracks worldwide right now"
    : entry.code === "ZZ"
      ? "The 50 most played songs globally"
      : `The 50 most played songs in ${entry.name}`;
  const searchQueries = isViral
    ? [
        "Viral 50 Global",
        "Trending songs worldwide",
        "Viral hits playlist 2026",
      ]
    : entry.code === "ZZ"
      ? [
          "Top 100 Songs Global",
          "Top 50 Global hits",
          "Global Top 50 music playlist",
        ]
      : [
          `Top 100 Songs ${entry.name}`,
          `Top 50 ${entry.name}`,
          `Top hits ${entry.name} 2026`,
        ];

  return {
    id: buildDiscoverPlaylistId("chart", entry.code),
    kind: "chart",
    slug: entry.code,
    title,
    subtitle,
    description: subtitle,
    cover: {
      kind: "chart",
      badge: isViral ? "VIRAL 50" : "TOP 50",
      headline: isViral ? "VIRAL\n50" : "TOP 50",
      sublabel: entry.shortName,
      palette: entry.palette,
    },
    searchQueries,
    countryCode: entry.code,
    countryName: entry.name,
    canRegenerate: false,
  };
}

export function curatedToCard(
  kind: "mood" | "genre",
  spec: CuratedMixSpec,
  seed?: string,
): DiscoverPlaylistCardItem {
  return {
    id: buildDiscoverPlaylistId(kind, spec.slug, seed),
    kind,
    slug: spec.slug,
    title: spec.title,
    subtitle: spec.subtitle,
    description: spec.description,
    cover: {
      kind,
      badge: kind === "mood" ? "MOOD MIX" : "GENRE MIX",
      headline: spec.headline,
      sublabel: spec.title,
      palette: spec.palette,
    },
    searchQueries: spec.searchQueries,
    canRegenerate: true,
    seed,
  };
}

function titleCaseQuery(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) =>
      word.length > 0
        ? word[0].toUpperCase() + word.slice(1).toLowerCase()
        : word,
    )
    .join(" ");
}

function customHeadline(label: string): string {
  const words = label
    .toUpperCase()
    .replace(/[^A-Z0-9\u00C0-\u024F\u0400-\u04FF\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "MIX";
  const first = words[0].slice(0, 10);
  if (words.length === 1) return first;
  const second = words[1].slice(0, 10);
  return `${first}\n${second}`;
}

export function buildCustomMixCard(
  rawQuery: string,
  seed: string = randomDiscoverSeed(),
): DiscoverPlaylistCardItem {
  const clean = rawQuery.trim().replace(/\s+/g, " ");
  const formatted = titleCaseQuery(clean);
  const title = /\bmix\b|\bplaylist\b/i.test(formatted)
    ? formatted
    : `${formatted} Mix`;
  const palette =
    CUSTOM_PALETTES[
      hashDiscoverString(clean.toLowerCase()) % CUSTOM_PALETTES.length
    ];
  return {
    id: buildDiscoverPlaylistId("custom", clean.toLowerCase(), seed),
    kind: "custom",
    slug: clean.toLowerCase(),
    title,
    subtitle: `Randomly generated mix for "${clean}"`,
    description: `A fresh randomized playlist generated around "${clean}". Click New mix anytime to roll another blend.`,
    cover: {
      kind: "custom",
      badge: "INSTANT MIX",
      headline: customHeadline(clean),
      sublabel: "GENERATED MIX",
      palette,
    },
    searchQueries: [
      `${clean} playlist`,
      `${clean} music`,
      `${clean} songs`,
      `${clean} vibes`,
    ],
    canRegenerate: true,
    seed,
  };
}

export function findChartByCode(code: string): CountryChartEntry | undefined {
  const upper = code.toUpperCase();
  return COUNTRY_CHARTS.find((entry) => entry.code === upper);
}

export function resolveDiscoverCardById(
  id: string,
): DiscoverPlaylistCardItem | null {
  const parsed = parseDiscoverPlaylistId(id);
  if (!parsed) return null;
  if (parsed.kind === "chart") {
    const chart = findChartByCode(parsed.slug);
    if (chart) return chartToCard(chart);
    // graceful fallback for any arbitrary ISO country code
    const upper = parsed.slug.toUpperCase();
    return chartToCard({
      code: upper,
      name: upper,
      shortName: upper,
      aliases: [upper.toLowerCase()],
      palette:
        CUSTOM_PALETTES[hashDiscoverString(upper) % CUSTOM_PALETTES.length],
    });
  }
  if (parsed.kind === "mood") {
    const spec = MOOD_MIXES.find((item) => item.slug === parsed.slug);
    return spec
      ? curatedToCard("mood", spec, parsed.seed)
      : buildCustomMixCard(parsed.slug.replace(/-/g, " "), parsed.seed);
  }
  if (parsed.kind === "genre") {
    const spec = GENRE_MIXES.find((item) => item.slug === parsed.slug);
    return spec
      ? curatedToCard("genre", spec, parsed.seed)
      : buildCustomMixCard(parsed.slug.replace(/-/g, " "), parsed.seed);
  }
  return buildCustomMixCard(parsed.slug, parsed.seed);
}

const LOCALE_TO_COUNTRY: Record<string, string> = {
  pl: "PL",
  en: "US",
  de: "DE",
  fr: "FR",
  es: "ES",
  it: "IT",
  uk: "UA",
  pt: "BR",
  tr: "TR",
  id: "ID",
  ru: "RU",
};

export function getFeaturedChartCards(
  locale?: string,
): DiscoverPlaylistCardItem[] {
  const featured = COUNTRY_CHARTS.filter((entry) => entry.featured);
  const localeCountry = locale ? LOCALE_TO_COUNTRY[locale] : undefined;
  const priorityCodes = [
    "ZZ",
    ...(localeCountry && localeCountry !== "ZZ" ? [localeCountry] : []),
    "PL",
    "US",
    "GB",
  ];
  const ordered: CountryChartEntry[] = [];
  const seen = new Set<string>();
  for (const code of priorityCodes) {
    const found = COUNTRY_CHARTS.find((entry) => entry.code === code);
    if (found && !seen.has(found.code)) {
      seen.add(found.code);
      ordered.push(found);
    }
  }
  for (const entry of featured) {
    if (!seen.has(entry.code)) {
      seen.add(entry.code);
      ordered.push(entry);
    }
  }
  return ordered.map(chartToCard);
}

export function getFeaturedMoodCards(): DiscoverPlaylistCardItem[] {
  return MOOD_MIXES.map((spec) => curatedToCard("mood", spec));
}

export function getFeaturedGenreCards(): DiscoverPlaylistCardItem[] {
  return GENRE_MIXES.map((spec) => curatedToCard("genre", spec));
}

export function nextSeedIdForDiscover(id: string): string | null {
  const parsed = parseDiscoverPlaylistId(id);
  if (!parsed || parsed.kind === "chart") return null;
  return buildDiscoverPlaylistId(
    parsed.kind,
    parsed.slug,
    randomDiscoverSeed(),
  );
}
