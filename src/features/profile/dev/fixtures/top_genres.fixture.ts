import { PLACED, type LabFixture } from "./figma";

export const fixture: LabFixture = {
  module: {
    ...PLACED,
    id: "top_genres",
    type: "top_genres",
    state: "ready",
    data: {
      range: "month",
      items: [
        { name: "Инди", plays: 50 },
        { name: "Рэп", plays: 40 },
        { name: "Поп-рок", plays: 30 },
        { name: "Рок", plays: 20 },
        { name: "Гиперпоп", plays: 10 },
      ],
    },
  },
};
