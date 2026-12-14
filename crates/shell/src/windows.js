const send = (text) => window.ipc.postMessage(text);
window.liner = { send };

window.addEventListener(
  "keydown",
  (event) => {
    if (!event.isTrusted || event.repeat) return;
    if (event.key === "F11") event.preventDefault();
    if (event.key === "F11" || event.key === "Escape") send(event.key);
  },
  true,
);

// WebView2 blocks other top-level origins and all popup windows. Forward
// only user-activated web links from this document to the desktop browser.
function external(value) {
  const url = new URL(value, document.baseURI);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.origin === location.origin
  )
    return false;
  send("open:" + url.href);
  return true;
}
window.addEventListener("click", (event) => {
  if (!event.isTrusted || event.defaultPrevented) return;
  const link = event.target.closest?.("a[href]");
  if (link && external(link.href)) event.preventDefault();
});
window.open = (url) => {
  if (url && navigator.userActivation.isActive) external(url);
  return null;
};
