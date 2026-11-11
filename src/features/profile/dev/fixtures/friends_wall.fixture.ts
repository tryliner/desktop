import { figmaImage, PLACED, type LabFixture } from "./figma";

const AUTHORS = [
  { avatar: "e919f59416", emoji: "🙌" },
  { avatar: "9f607f39e6", emoji: "🙌" },
  ...Array.from({ length: 7 }, () => ({ avatar: "5883b6b191", emoji: null })),
];

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "friends_wall",
    type: "friends_wall",
    state: "ready",
    data: {
      ownerName: "bystrak",
      total: 9,
      stickers: AUTHORS.map((author, index) => ({
        id: `figma-sticker-${index}`,
        author: { name: "friend", avatarUrl: figmaImage(author.avatar) },
        text: "Лучший вкус",
        emoji: author.emoji,
      })),
    },
  },
};
