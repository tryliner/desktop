import {
  createInnertubeRequest,
  userContext,
  type InnertubeRequestOptions,
} from "@liner/ytmusic";
import {
  getClientVisitorData,
  resetClientVisitorData,
} from "../session/visitorSession";
import {
  getYoutubeAuthorization,
  getYoutubePageId,
} from "../auth/youtubeAuthSession";
import { USER_AGENT_HEADER_OVERRIDE } from "./userAgentOverride";

export {
  InnertubeError,
  WEB_PROFILE,
  WEB_REMIX_PROFILE,
  type InnertubeProfile,
  type InnertubeRequestOptions,
} from "@liner/ytmusic";
export { USER_AGENT_HEADER_OVERRIDE };

export type InnertubeEndpoint =
  "search" | "browse" | "next" | "player" | "account/accounts_list";

/** The `user` context of a request that may act as the signed-in account's brand page. */
export function buildUserContext(
  authorization: string | null,
): Record<string, unknown> {
  return userContext(authorization ? getYoutubePageId() : null);
}

// every InnerTube request of the app (@liner/ytmusic): visitor data of this ip, the signed-in
// account's OAuth header for profiles that accept it, the user agent through electron's header
const request = createInnertubeRequest({
  visitorData: getClientVisitorData,
  onSessionRejected: resetClientVisitorData,
  authorization: getYoutubeAuthorization,
  onBehalfOfUser: getYoutubePageId,
  userAgentHeader: USER_AGENT_HEADER_OVERRIDE,
});

export function postInnertube(
  endpoint: InnertubeEndpoint,
  body: Record<string, unknown>,
  options: InnertubeRequestOptions = {},
): Promise<unknown> {
  return request(endpoint, body, options);
}
