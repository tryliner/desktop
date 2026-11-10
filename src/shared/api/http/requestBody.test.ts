import { describe, expect, it } from "vitest";
import { requestBody } from "./executeRequest";

describe("requestBody", () => {
  it("gives a write without a payload an empty json object", () => {
    for (const method of ["POST", "PUT", "PATCH", "post"]) {
      expect(requestBody(method, undefined)).toBe("{}");
    }
  });

  it("keeps a payload and leaves reads and deletes without a body", () => {
    expect(requestBody("POST", '{"a":1}')).toBe('{"a":1}');
    expect(requestBody("GET", undefined)).toBeUndefined();
    expect(requestBody("DELETE", undefined)).toBeUndefined();
  });
});
