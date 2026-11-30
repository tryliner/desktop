import { describe, expect, it } from "vitest";
import { createTranslatorSync } from "@/languages";
import { ApiError, resolveApiErrorMessage } from "./apiError";

const t = createTranslatorSync("en");

describe("resolveApiErrorMessage", () => {
  it("reports an expired session on 401/403 and falls back otherwise", () => {
    const forbidden = new ApiError(403, "Forbidden", "FORBIDDEN");
    expect(resolveApiErrorMessage(forbidden, t, "common.failed")).toBe(
      t("common.error_session_expired"),
    );
    expect(
      resolveApiErrorMessage(
        new Error("boom"),
        t,
        "common.failed_add_playlist",
      ),
    ).toBe(t("common.failed_add_playlist"));
  });
});
