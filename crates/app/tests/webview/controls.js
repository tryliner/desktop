// Loaded only in a temporary copy of the production UI. Wait for React to
// paint each native state before using the next title bar button.
const buttons = () =>
  document.querySelectorAll("[data-window-controls] button");
async function waitFor(condition) {
  while (!condition()) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
await waitFor(() => buttons().length === 3 && !buttons()[1].disabled);
const maximized = () => document.body.dataset.edgeToEdge === "true";
const initial = maximized();
buttons()[1].click();
await waitFor(() => maximized() !== initial);
buttons()[1].click();
await waitFor(() => maximized() === initial);
buttons()[2].click();
