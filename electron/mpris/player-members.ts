import type {
  MprisDbusInterfaceConstructor,
  MprisDbusModule,
} from "./types.js";

export function configurePlayerMembers(
  dbus: MprisDbusModule,
  ctor: MprisDbusInterfaceConstructor,
): void {
  const { ACCESS_READ, ACCESS_READWRITE } = dbus.interface;
  ctor.configureMembers({
    properties: {
      PlaybackStatus: { signature: "s", access: ACCESS_READ },
      LoopStatus: { signature: "s", access: ACCESS_READWRITE },
      Rate: { signature: "d", access: ACCESS_READWRITE },
      Shuffle: { signature: "b", access: ACCESS_READWRITE },
      Metadata: { signature: "a{sv}", access: ACCESS_READ },
      Volume: { signature: "d", access: ACCESS_READWRITE },
      Position: { signature: "x", access: ACCESS_READ },
      MinimumRate: { signature: "d", access: ACCESS_READ },
      MaximumRate: { signature: "d", access: ACCESS_READ },
      CanGoNext: { signature: "b", access: ACCESS_READ },
      CanGoPrevious: { signature: "b", access: ACCESS_READ },
      CanPlay: { signature: "b", access: ACCESS_READ },
      CanPause: { signature: "b", access: ACCESS_READ },
      CanSeek: { signature: "b", access: ACCESS_READ },
      CanControl: { signature: "b", access: ACCESS_READ },
    },
    methods: {
      Next: { inSignature: "", outSignature: "" },
      Previous: { inSignature: "", outSignature: "" },
      Pause: { inSignature: "", outSignature: "" },
      PlayPause: { inSignature: "", outSignature: "" },
      Stop: { inSignature: "", outSignature: "" },
      Play: { inSignature: "", outSignature: "" },
      Seek: { inSignature: "x", outSignature: "" },
      SetPosition: { inSignature: "ox", outSignature: "" },
    },
    signals: {
      Seeked: { signature: "x" },
    },
  });
}
