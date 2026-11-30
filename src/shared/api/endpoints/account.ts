import { call } from "../call";
import type { ApiBody, ApiResponse, AuthUser } from "@/shared/contracts";

export type AccountSessionsAnswer = ApiResponse<"GET /v1/me/sessions">;
export type AccountSession = AccountSessionsAnswer["items"][number];
export type AccountPasswordChange = ApiBody<"PUT /v1/me/password">;
export type AccountEmailChange = ApiBody<"PUT /v1/me/email">;
export type AccountDeletion = ApiBody<"DELETE /v1/me">;
export type ConnectionsAnswer = ApiResponse<"GET /v1/me/connections">;
export type AccountConnection = ConnectionsAnswer["items"][number];
export type ConnectionProvider = AccountConnection["provider"];
export type ProviderSignInStart = ApiResponse<"POST /v1/auth/oauth/:provider">;
export type ProviderSignInAttempt =
  ApiResponse<"POST /v1/auth/oauth/attempts/:attemptId">;

export const accountApi = {
  fetchAccountSessions(): Promise<AccountSessionsAnswer> {
    return call("GET /v1/me/sessions");
  },
  endAccountSession(sessionId: string): Promise<void> {
    return call("DELETE /v1/me/sessions/:sessionId", {
      params: { sessionId },
    }).then(() => undefined);
  },
  endOtherAccountSessions(): Promise<void> {
    return call("DELETE /v1/me/sessions").then(() => undefined);
  },
  changeAccountPassword(body: AccountPasswordChange): Promise<void> {
    return call("PUT /v1/me/password", { body }).then(() => undefined);
  },
  changeAccountEmail(body: AccountEmailChange): Promise<AuthUser> {
    return call("PUT /v1/me/email", { body });
  },
  changeUsername(username: string): Promise<AuthUser> {
    return call("PUT /v1/me/username", { body: { username } });
  },
  deleteAccount(body: AccountDeletion): Promise<void> {
    return call("DELETE /v1/me", { body }).then(() => undefined);
  },
  fetchConnections(): Promise<ConnectionsAnswer> {
    return call("GET /v1/me/connections");
  },
  connectAccount(
    provider: ConnectionProvider,
  ): Promise<ApiResponse<"POST /v1/me/connections/:provider">> {
    return call("POST /v1/me/connections/:provider", { params: { provider } });
  },
  disconnectAccount(provider: ConnectionProvider): Promise<void> {
    return call("DELETE /v1/me/connections/:provider", {
      params: { provider },
    }).then(() => undefined);
  },
  startProviderSignIn(
    provider: ConnectionProvider,
    secretHash: string,
  ): Promise<ProviderSignInStart> {
    return call(
      "POST /v1/auth/oauth/:provider",
      { params: { provider }, body: { secretHash } },
      { allowRefresh: false },
    );
  },
  finishProviderSignUp(
    attemptId: string,
    body: ApiBody<"POST /v1/auth/oauth/attempts/:attemptId/account">,
  ): Promise<ApiResponse<"POST /v1/auth/oauth/attempts/:attemptId/account">> {
    return call(
      "POST /v1/auth/oauth/attempts/:attemptId/account",
      { params: { attemptId }, body },
      { allowRefresh: false },
    );
  },
  connectProviderSignIn(
    attemptId: string,
    body: ApiBody<"POST /v1/auth/oauth/attempts/:attemptId/connection">,
  ): Promise<
    ApiResponse<"POST /v1/auth/oauth/attempts/:attemptId/connection">
  > {
    return call(
      "POST /v1/auth/oauth/attempts/:attemptId/connection",
      { params: { attemptId }, body },
      { allowRefresh: false },
    );
  },
  claimProviderSignIn(
    attemptId: string,
    secret: string,
  ): Promise<ProviderSignInAttempt> {
    return call(
      "POST /v1/auth/oauth/attempts/:attemptId",
      { params: { attemptId }, body: { secret } },
      { allowRefresh: false },
    );
  },
};
