if (!["https://liner.localhost/", "liner://app/"].includes(location.href))
  throw Error(location.href);
const send = (request) => window.liner.send(JSON.stringify(request));
const control = (type, options = {}) =>
  send({ type: "window", action: { type, ...options } });
let stage = 0;
window.liner.receive = ({ type, state }) => {
  if (
    type === "state" &&
    stage === 0 &&
    state.ack === 41 &&
    state.speed === 1.25
  ) {
    send({
      type: "command",
      id: 42,
      action: {
        type: "setEqualizer",
        gains: [-16, 15, 0, -0.25, 1.25, 0, 0, 0, 0, 0],
      },
    });
    return;
  }
  if (
    type === "state" &&
    stage === 0 &&
    state.ack === 42 &&
    state.eqGains.join(",") === "-12,12,0,0,1.5,0,0,0,0,0" &&
    state.speed === 1.25
  ) {
    stage++;
    control("toggleMaximize");
    return;
  }
  if (type !== "window") return;
  if (stage === 1 && state.maximized) {
    stage++;
    control("toggleMaximize");
  } else if (stage === 2 && !state.maximized) {
    stage++;
    control("setAlwaysOnTop", { enabled: true });
  } else if (stage === 3 && state.alwaysOnTop) {
    stage++;
    control("toggleFullscreen");
  } else if (stage === 4 && state.fullscreen) {
    stage++;
    control("toggleFullscreen");
  } else if (stage === 5 && !state.fullscreen) {
    stage++;
    control("close");
  }
};
send({ type: "subscribe" });
send({ type: "command", id: 41, action: { type: "setSpeed", speed: 1.25 } });
