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

export function buildUserContext(
  authorization: string | null,
): Record<string, unknown> {
  return userContext(authorization ? getYoutubePageId() : null);
}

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
