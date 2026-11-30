import { describe, expect, it } from "vitest";
import { evalPlayerScript } from "./player-eval";

// shaped like youtubei.js's output: extracted player code, then its process(n, sp, s)
const script = `
var n = "shadowed";
var exportedVars = { nsigFunction: (url, sp, s) => ({ url, sp, s }) };
function process(n = "", sp = "", s = "") {
  return { n: n.split("").reverse().join(""), sig: s ? s + "!" : undefined, count: 3 };
}`;

describe("evalPlayerScript", () => {
  it("passes the arguments through even when the player declares the same names", () => {
    expect(
      evalPlayerScript(script, { n: "abc", sp: "sig", sig: "xyz" }),
    ).toEqual({ n: "cba", sig: "xyz!" });
  });

  it("only hands back string fields", () => {
    expect(evalPlayerScript(script, { n: "", sp: "", sig: "" })).toEqual({
      n: "",
    });
  });
});
