import { expect, it } from "vitest";
import {
  defaultFraming,
  useMainMenuAppearanceStore as appearance,
} from "./customizationStore";

it("keeps existing background settings when loading preferences saved before framing existed", async () => {
  localStorage.setItem(
    "liner_main_menu_appearance",
    JSON.stringify({ version: 0, state: { blur: 16, dim: 0.5 } }),
  );
  await appearance.persist.rehydrate();
  expect(appearance.getState()).toMatchObject({
    ...defaultFraming,
    blur: 16,
    dim: 0.5,
  });
  appearance.getState().setFraming("focusX", 500);
  appearance.getState().setFraming("zoom", 80);
  expect(appearance.getState()).toMatchObject({ focusX: 100, zoom: 100 });
  expect(
    JSON.parse(localStorage.getItem("liner_main_menu_appearance")!).state,
  ).toMatchObject({ focusX: 100, zoom: 100, blur: 16 });
  appearance.getState().resetFraming();
  expect(appearance.getState()).toMatchObject({
    ...defaultFraming,
    blur: 16,
    dim: 0.5,
  });
});
