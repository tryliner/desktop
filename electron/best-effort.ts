export function bestEffort(run: () => unknown): void {
  try {
    run();
  } catch {
    return;
  }
}

export async function bestEffortAsync(
  run: () => Promise<unknown>,
): Promise<void> {
  try {
    await run();
  } catch {
    return;
  }
}
