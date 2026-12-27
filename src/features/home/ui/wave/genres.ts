import { drift, noise } from "./scatter";

const NAMES =
  "hip-hop electronic trap pop rock alternative-rock house latin cloud-rap pop-rap dance-pop contemporary-rnb indie-rock rnb-soul reggaeton gangsta-rap indie-pop synth-pop soundtrack k-pop j-pop ambient drill nu-metal metal phonk video-game folk-country boom-bap bachata drum-and-bass punk post-punk emo reggae hardstyle shoegaze metalcore emo-rap disco psychedelic-rock hyperpop pop-punk grunge rage jazz-blues brazilian-funk synthwave witch-house neo-soul alternative-rnb breakcore dubstep techno latin-pop lo-fi trance dream-pop underground-rap teen-pop deathcore art-pop black-metal plugg classical bedroom-pop djent thrash-metal future-bass memphis-rap russian-rock anime jersey-club";

const ALIASES: Record<string, string> = {
  "hip-hop": "rap,рэп,реп,хип хоп",
  electronic: "edm,электроника,электронная",
  trap: "трэп,треп",
  pop: "поп",
  rock: "рок",
  "alternative-rock": "альтернатива,альтернативный рок",
  house: "хаус",
  latin: "латино",
  "cloud-rap": "клауд рэп",
  "pop-rap": "поп рэп",
  "dance-pop": "танцевальная,дэнс поп",
  "contemporary-rnb": "r&b,рнб",
  "indie-rock": "инди рок",
  "rnb-soul": "r&b,рнб,соул",
  reggaeton: "реггетон",
  "indie-pop": "инди поп",
  soundtrack: "саундтрек,ost",
  "k-pop": "кпоп,корейская",
  "j-pop": "джейпоп,японская",
  ambient: "эмбиент",
  drill: "дрилл",
  metal: "метал,металл",
  "nu-metal": "ню метал",
  phonk: "фонк",
  "video-game": "игры,игровая",
  "folk-country": "кантри,фолк,народная",
  "boom-bap": "бум бэп",
  "drum-and-bass": "dnb,drum & bass,днб,драм энд бейс,драм н бейс",
  punk: "панк",
  "post-punk": "пост панк",
  emo: "эмо",
  reggae: "регги",
  hardstyle: "хардстайл",
  shoegaze: "шугейз",
  disco: "диско",
  hyperpop: "гиперпоп,хайперпоп",
  grunge: "гранж",
  rage: "рейдж",
  "jazz-blues": "джаз,блюз",
  "brazilian-funk": "бразильский фанк,funk",
  synthwave: "синтвейв",
  "witch-house": "витч хаус",
  dubstep: "дабстеп",
  techno: "техно",
  "lo-fi": "лоуфай,лофай",
  trance: "транс",
  "underground-rap": "андеграунд рэп",
  classical: "классика,классическая",
  "memphis-rap": "мемфис рэп",
  "russian-rock": "русский рок",
  anime: "аниме",
};

export const WAVE_GENRES: readonly string[] = NAMES.split(" ");

export const isWaveGenre = (id: string | null): id is string =>
  id !== null && WAVE_GENRES.includes(id);

export const isOutsideTaste = (
  id: string | null,
  own: readonly { id: string }[],
): boolean => isWaveGenre(id) && !own.some((item) => item.id === id);

const plain = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export function findGenres(query: string): string[] {
  const wanted = plain(query);
  if (!wanted) return [];
  const rank = (id: string) => {
    const names = [id, ...(ALIASES[id]?.split(",") ?? [])].map(plain);
    if (names.includes(wanted)) return 0;
    if (names.some((name) => name.startsWith(wanted))) return 1;
    return names.some((name) => name.includes(wanted)) ? 2 : 3;
  };
  return WAVE_GENRES.map((id) => ({ id, rank: rank(id) }))
    .filter((found) => found.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map((found) => found.id);
}

export interface PlateBox {
  width: number;
  rows: number;
  pitch: number;
  letter: number;
  padding: number;
}

export interface Plate {
  id: string;
  x: number;
  y: number;
  driftX: number;
  driftY: number;
  period: number;
  phase: number;
}

const GAP = 14;
const MIN_LIFT = 5;
const PLATE = 36;
const MAX_IN_ROW = 3;

export function dealGenres(
  seed: number,
  from: number,
  picked: string | null,
): string[] {
  const deck = [...WAVE_GENRES].sort(
    (a, b) => noise(`${seed}:deck:${a}`) - noise(`${seed}:deck:${b}`),
  );
  const start = from % deck.length;
  const turned = [...deck.slice(start), ...deck.slice(0, start)];
  return isWaveGenre(picked)
    ? [picked, ...turned.filter((id) => id !== picked)]
    : turned;
}

export function layPlates(
  ids: readonly string[],
  seed: number,
  box: PlateBox,
): Plate[] {
  const left = [...ids];
  const lines: { id: string; width: number }[][] = [];
  while (left.length && lines.length < box.rows) {
    const line: { id: string; width: number }[] = [];
    let room = box.width - GAP;
    for (let i = 0; i < left.length && line.length < MAX_IN_ROW;) {
      const width = left[i]!.length * box.letter + box.padding;
      if (width + GAP > room && line.length) {
        i += 1;
        continue;
      }
      room -= width + GAP;
      line.push({ id: left.splice(i, 1)[0]!, width });
    }
    lines.push(line);
  }
  const lift = Math.max(MIN_LIFT, (box.pitch - PLATE - GAP) * 0.4);
  const top = ((box.rows - lines.length) * box.pitch) / 2;
  return lines
    .sort(
      (a, b) =>
        noise(`${seed}:line:${a[0]!.id}`) - noise(`${seed}:line:${b[0]!.id}`),
    )
    .flatMap((line, row) => {
      const slack = Math.max(
        0,
        box.width - line.reduce((sum, plate) => sum + plate.width + GAP, GAP),
      );
      const shares = [
        ...line.map((plate) => 0.35 + noise(`${seed}:gap:${plate.id}`)),
        0.35 + noise(`${seed}:end:${row}`),
      ];
      const whole = shares.reduce((sum, share) => sum + share, 0);
      let edge = 0;
      return line
        .sort(
          (a, b) =>
            noise(`${seed}:order:${a.id}`) - noise(`${seed}:order:${b.id}`),
        )
        .map(({ id, width }, i) => {
          edge += GAP + (slack * shares[i]!) / whole;
          const x = edge + width / 2;
          edge += width;
          const key = `${seed}:${id}`;
          const period = 3.4 + noise(`${key}:period`) * 2.6;
          return {
            id,
            x: Math.round(x),
            y: Math.round(
              top +
                (row + 0.5) * box.pitch +
                (noise(`${key}:y`) * 2 - 1) * lift,
            ),
            driftX: drift(`${key}:driftX`),
            driftY: drift(`${key}:driftY`),
            period,
            phase: -noise(`${key}:phase`) * period,
          };
        });
    });
}
