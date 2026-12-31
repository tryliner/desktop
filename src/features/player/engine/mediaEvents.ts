export function waitForMediaEvent(
  el: HTMLAudioElement,
  type: string,
  ms: number,
) {
  return new Promise<boolean>((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      el.removeEventListener(type, onEvent);
      el.removeEventListener("error", onError);
      resolve(ok);
    };
    const onEvent = () => done(true);
    const onError = () => done(false);
    const timer = setTimeout(() => done(false), ms);
    el.addEventListener(type, onEvent, { once: true });
    el.addEventListener("error", onError, { once: true });
  });
}
