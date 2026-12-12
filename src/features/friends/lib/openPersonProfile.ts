import { getAuthSession } from "@/shared/api/auth-session";
import {
  requestOpenOwnProfile,
  requestOpenProfile,
} from "@/shared/utils/openProfile";
import type { FriendPerson } from "../model/types";

export function openPersonProfile(person: FriendPerson): void {
  if (person.id === getAuthSession()?.user.id) requestOpenOwnProfile();
  else requestOpenProfile(person.username || person.id);
}
