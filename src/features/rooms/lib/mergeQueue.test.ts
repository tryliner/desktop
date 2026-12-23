import { expect, it } from "vitest";
import { keyed, mergeQueues } from "./mergeQueue";

it("tells repeats of one track apart", () => {
  expect(keyed(["a", "b", "a"])).toEqual(["a#0", "b#0", "a#1"]);
});

it("keeps removals and additions of both sides", () => {
  expect(
    mergeQueues(["a", "b", "c"], ["a", "x", "c"], ["y", "b", "a", "c"]),
  ).toEqual(["y", "a", "x", "c"]);
});

it("puts an addition first when nothing before it is left", () => {
  expect(mergeQueues(["a"], ["x", "a"], ["b"])).toEqual(["x", "b"]);
});
