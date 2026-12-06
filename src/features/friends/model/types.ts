export interface FriendPerson {
  id: string;
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
}

export interface FriendEntry {
  user: FriendPerson;
  since: string;
  online?: boolean;
}

export interface RequestEntry {
  user: FriendPerson;
  createdAt: string;
}

export type FriendsTab = "friends" | "requests";

export type FriendRelation = "none" | "sent" | "received" | "friends" | "self";

export interface VisitorFriendEntry extends FriendEntry {
  friendship: FriendRelation | null;
}
