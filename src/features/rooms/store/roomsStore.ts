import { create } from "zustand";
import type {
  ClientPayload,
  ControlMode,
  MemberControl,
  PendingRoomInvite,
  RoomEndReason,
  RoomInvitee,
  RoomPerson,
  RoomView,
} from "@/shared/realtime/protocol";
import {
  RealtimeError,
  type RealtimeClient,
} from "@/shared/realtime/realtimeClient";

export interface RoomInvite {
  roomId: string;
  host: RoomPerson;
  expiresAt: number;
}

export interface RoomEnded {
  roomId: string;
  reason: RoomEndReason;
}

export interface RoomsState {
  room: RoomView | null;
  invites: RoomInvite[];
  ended: RoomEnded | null;
  enteredHere: string | null;
  create: (start?: ClientPayload<"room.create">) => Promise<void>;
  leave: () => Promise<void>;
  end: () => Promise<void>;
  invite: (userId: string) => Promise<void>;
  cancelInvite: (userId: string) => Promise<void>;
  busyAmong: (userIds: string[]) => Promise<string[]>;
  kick: (userId: string) => Promise<void>;
  setControlMode: (controlMode: ControlMode) => Promise<void>;
  setMemberControl: (userId: string, control: MemberControl) => Promise<void>;
  setMuted: (userId: string, muted: boolean) => Promise<void>;
  acceptInvite: (roomId: string) => Promise<void>;
  joinByLink: (roomId: string) => Promise<void>;
  declineInvite: (roomId: string) => Promise<void>;
  dismissEnded: () => void;
  reset: () => void;
}

const EMPTY = {
  room: null as RoomView | null,
  invites: [] as RoomInvite[],
  ended: null as RoomEnded | null,
  enteredHere: null as string | null,
};

const CONNECT_WAIT_MS = 10_000;
const SAME_INVITE_MS = 5000;
const BUSY_BATCH = 100;
const RETRYABLE = new Set(["closed", "timeout", "room_full"]);

export function createRoomsStore(client: RealtimeClient) {
  const expiries = new Map<string, ReturnType<typeof setTimeout>>();

  let sweepTimer: ReturnType<typeof setTimeout> | undefined;

  const store = create<RoomsState>()((set, get) => {
    const localize = (invites: RoomInvitee[] = []): RoomInvitee[] =>
      invites.map((invitee) => ({
        ...invitee,
        expiresAt: client.localTime(invitee.expiresAt),
      }));

    const sweep = () => {
      clearTimeout(sweepTimer);
      sweepTimer = undefined;
      const current = get().room;
      if (!current || current.invites.length === 0) return;
      const now = Date.now();
      const alive = current.invites.filter(
        (invitee) => invitee.expiresAt > now,
      );
      if (alive.length !== current.invites.length) {
        set({ room: { ...current, invites: alive } });
      }
      if (alive.length === 0) return;
      const next = Math.min(...alive.map((invitee) => invitee.expiresAt));
      sweepTimer = setTimeout(sweep, Math.max(50, next - now));
    };

    const adopt = (room: RoomView | null) => {
      set({
        room: room
          ? { ...room, queueComplete: true, invites: localize(room.invites) }
          : null,
      });
      sweep();
    };

    const enter = (room: RoomView) => {
      set({ enteredHere: room.id });
      adopt(room);
    };

    let entering = false;
    const entry = async <T>(run: () => Promise<T>): Promise<T> => {
      entering = true;
      try {
        return await run();
      } finally {
        entering = false;
      }
    };

    const dropInvite = (roomId: string) => {
      const timer = expiries.get(roomId);
      if (timer) clearTimeout(timer);
      expiries.delete(roomId);
      set((state) => ({
        invites: state.invites.filter((invite) => invite.roomId !== roomId),
      }));
    };

    const receiveInvite = (incoming: PendingRoomInvite) => {
      const expiresAt = client.localTime(incoming.expiresAt);
      const known = get().invites.find(
        (invite) => invite.roomId === incoming.roomId,
      );
      if (known && Math.abs(known.expiresAt - expiresAt) < SAME_INVITE_MS)
        return;
      const timer = expiries.get(incoming.roomId);
      if (timer) clearTimeout(timer);
      expiries.set(
        incoming.roomId,
        setTimeout(
          () => dropInvite(incoming.roomId),
          Math.max(0, expiresAt - Date.now()),
        ),
      );
      set((state) => ({
        invites: [
          ...state.invites.filter(
            (invite) => invite.roomId !== incoming.roomId,
          ),
          { roomId: incoming.roomId, host: incoming.host, expiresAt },
        ],
      }));
    };

    const catchUpInvites = async () => {
      const before = get().invites.map((invite) => invite.roomId);
      try {
        const { invites = [] } = await client.request("room.invite.list", {});
        const waiting = new Set(invites.map((invite) => invite.roomId));
        for (const roomId of before) {
          if (!waiting.has(roomId)) dropInvite(roomId);
        }
        invites.forEach(receiveInvite);
      } catch (error) {
        if (!(error instanceof RealtimeError)) throw error;
      }
    };

    const connected = () =>
      new Promise<void>((resolve, reject) => {
        if (client.state === "open") return resolve();
        const off = client.onOpen(() => {
          clearTimeout(timer);
          off();
          resolve();
        });
        const timer = setTimeout(() => {
          off();
          reject(new RealtimeError("closed", "socket did not open"));
        }, CONNECT_WAIT_MS);
      });

    const refresh = async () => {
      try {
        const { room } = await client.request("room.snapshot", {});
        adopt(room);
      } catch (error) {
        if (error instanceof RealtimeError && error.code === "not_in_room") {
          set({ room: null });
        }
      }
    };

    const follow = (
      roomId: string,
      version: number,
      patch: Partial<RoomView>,
    ) => {
      const current = get().room;
      if (!current || current.id !== roomId || version < current.version)
        return;
      if (version > current.version + 1) {
        void refresh();
        return;
      }
      set({ room: { ...current, ...patch, version } });
      sweep();
    };

    client.on("room.playback", (event) =>
      follow(event.roomId, event.version, {
        current: event.current,
        playback: event.playback,
        ...(event.sound ? { sound: event.sound } : {}),
      }),
    );
    client.on("room.queue", (event) =>
      follow(event.roomId, event.version, {
        queue: event.queue,
        queueComplete: !!event.complete,
      }),
    );
    client.on("room.members", (event) =>
      follow(event.roomId, event.version, {
        hostId: event.hostId,
        hostOnline: event.hostOnline,
        members: event.members,
        invites: localize(event.invites),
      }),
    );
    client.on("room.settings", (event) =>
      follow(event.roomId, event.version, { settings: event.settings }),
    );
    client.on("room.joined", ({ room }) => {
      dropInvite(room.id);
      const current = get().room;
      if (current?.id === room.id && current.version >= room.version) return;
      if (entering) enter(room);
      else adopt(room);
    });
    client.on("room.left", ({ roomId }) => {
      if (get().room?.id === roomId) set({ room: null, enteredHere: null });
    });
    client.on("room.ended", (event) => {
      const current = get().room;
      if (!current || current.id !== event.roomId) return;
      if (entering) return set({ room: null, enteredHere: null });
      set({
        room: null,
        enteredHere: null,
        ended: { roomId: event.roomId, reason: event.reason },
      });
    });
    client.on("room.invited", receiveInvite);
    client.on("room.invite.revoked", (event) => {
      const held = get().invites.some(
        (invite) => invite.roomId === event.roomId,
      );
      dropInvite(event.roomId);
      if (held && event.reason === "ended")
        set({ ended: { roomId: event.roomId, reason: "host_left" } });
    });
    client.onOpen((hello) => {
      // The handshake already carries the full room after a restart or reconnect.
      if (hello?.room !== undefined) adopt(hello.room);
      else void refresh();
      void catchUpInvites();
    });

    return {
      ...EMPTY,

      create: async (start = {}) => {
        try {
          const { room } = await entry(() =>
            client.request("room.create", start),
          );
          enter(room);
        } catch (error) {
          if (
            !(error instanceof RealtimeError) ||
            error.code !== "already_in_room"
          )
            throw error;
          await refresh();
          if (!get().room) throw error;
        }
      },

      leave: async () => {
        await client.request("room.leave", {});
        set({ room: null, enteredHere: null });
      },

      end: async () => {
        await client.request("room.end", {});
        set({ room: null, enteredHere: null });
      },

      invite: async (userId) => {
        await client.request("room.invite", { userId });
      },

      cancelInvite: async (userId) => {
        await client.request("room.invite.cancel", { userId });
      },

      busyAmong: async (userIds) => {
        const busy: string[] = [];
        try {
          for (let from = 0; from < userIds.length; from += BUSY_BATCH) {
            const answer = await client.request("room.invite.busy", {
              userIds: userIds.slice(from, from + BUSY_BATCH),
            });
            busy.push(...(answer.busy ?? []));
          }
        } catch (error) {
          if (!(error instanceof RealtimeError)) throw error;
        }
        return busy;
      },

      kick: async (userId) => {
        await client.request("room.kick", { userId });
      },

      setControlMode: async (controlMode) => {
        await client.request("room.settings", { controlMode });
      },

      setMemberControl: async (userId, control) => {
        await client.request("room.member.control", { userId, control });
      },

      setMuted: async (userId, muted) => {
        const { room } = get();
        if (!room) return;
        set({
          room: {
            ...room,
            members: room.members.map((member) =>
              member.userId === userId ? { ...member, muted } : member,
            ),
          },
        });
        try {
          await client.request("room.mute", { muted });
        } catch (error) {
          if (client.state === "open") await refresh();
          throw error;
        }
      },

      joinByLink: async (roomId) => {
        await connected();
        const { room } = await entry(() =>
          client.request("room.join", { roomId, switch: true }),
        );
        dropInvite(roomId);
        enter(room);
      },

      acceptInvite: async (roomId) => {
        try {
          const { room } = await entry(() =>
            client.request("room.invite.accept", { roomId, switch: true }),
          );
          dropInvite(roomId);
          enter(room);
        } catch (error) {
          if (!(error instanceof RealtimeError) || !RETRYABLE.has(error.code))
            dropInvite(roomId);
          throw error;
        }
      },

      declineInvite: async (roomId) => {
        dropInvite(roomId);
        await client.request("room.invite.decline", { roomId });
      },

      dismissEnded: () => set({ ended: null }),

      reset: () => {
        for (const timer of expiries.values()) clearTimeout(timer);
        expiries.clear();
        clearTimeout(sweepTimer);
        sweepTimer = undefined;
        set({ ...EMPTY });
      },
    };
  });

  return store;
}

export type RoomsStore = ReturnType<typeof createRoomsStore>;
