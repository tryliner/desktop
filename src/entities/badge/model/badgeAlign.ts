/**
 * What the middle of a fitted badge strip lines up with next to a name: the capitals (`cap`) when
 * the name has anything that tall, else the lowercase letters (`x`). Centred on the capitals, a strip
 * beside an all-lowercase name like "veyonn" looks lifted above it.
 */
export type BadgeAlign = "cap" | "x";

// lowercase letters that rise to about the height of the capitals
const TALL_LOWERCASE = /[bdfhkltб]/;

export function badgeAlignOf(text: string | null | undefined): BadgeAlign {
  if (!text) return "cap";
  for (const ch of text) {
    // capitals, digits, emoji
    if (/[\p{Lu}\p{Lt}\p{N}\p{Extended_Pictographic}]/u.test(ch)) return "cap";
    if (TALL_LOWERCASE.test(ch)) return "cap";
    // a script without case (CJK, arabic…): its letters stand as tall as capitals
    if (/\p{L}/u.test(ch) && !/\p{Ll}/u.test(ch)) return "cap";
  }
  return "x";
}
