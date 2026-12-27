import type { MprisServiceAccess } from "./service-access.js";
import type { MprisDbusInterfaceInstance, MprisDbusModule } from "./types.js";

export function createRootInterface(
  dbus: MprisDbusModule,
  access: MprisServiceAccess,
): MprisDbusInterfaceInstance {
  const { ACCESS_READ } = dbus.interface;

  class MediaPlayer2Interface extends dbus.interface.Interface {
    constructor() {
      super("org.mpris.MediaPlayer2");
    }

    get Identity(): string {
      return access.identity;
    }

    get DesktopEntry(): string {
      return access.desktopEntry;
    }

    get CanQuit(): boolean {
      return true;
    }

    get CanRaise(): boolean {
      return true;
    }

    get HasTrackList(): boolean {
      return false;
    }

    get SupportedUriSchemes(): string[] {
      return [];
    }

    get SupportedMimeTypes(): string[] {
      return [];
    }

    Raise(): void {
      access.raiseMainWindow();
    }

    Quit(): void {
      access.quitApplication();
    }
  }

  MediaPlayer2Interface.configureMembers({
    properties: {
      Identity: { signature: "s", access: ACCESS_READ },
      DesktopEntry: { signature: "s", access: ACCESS_READ },
      CanQuit: { signature: "b", access: ACCESS_READ },
      CanRaise: { signature: "b", access: ACCESS_READ },
      HasTrackList: { signature: "b", access: ACCESS_READ },
      SupportedUriSchemes: { signature: "as", access: ACCESS_READ },
      SupportedMimeTypes: { signature: "as", access: ACCESS_READ },
    },
    methods: {
      Raise: { inSignature: "", outSignature: "" },
      Quit: { inSignature: "", outSignature: "" },
    },
  });

  return new MediaPlayer2Interface();
}
