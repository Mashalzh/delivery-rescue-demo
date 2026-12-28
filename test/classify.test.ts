import { expect, test, vi } from "vitest";
import { classifyReply, type AskModel } from "../src/classify.js";

const answers = (...list: string[]) => {
  let i = 0;
  return vi.fn<AskModel>(async () => list[i++] ?? "");
};
const person = { intent: "needs_person", detail: null };

test("returns a valid answer first time", async () => {
  const ask = answers('{"intent":"new_time","detail":"kal shaam 6 baje"}');
  expect(await classifyReply("Kal shaam 6 baje bhej dein", ask)).toEqual({
    intent: "new_time",
    detail: "kal shaam 6 baje",
  });
  expect(ask).toHaveBeenCalledTimes(1);
});

test("sends the reason back when the answer is not JSON", async () => {
  const ask = answers("Sure! They want to cancel.", '{"intent":"cancel","detail":null}');
  expect(await classifyReply("Nahi chahiye", ask)).toEqual({ intent: "cancel", detail: null });
  expect(ask.mock.calls[1]?.[1].at(-1)?.content).toContain("not valid JSON");
});

test("rejects an address change with no address", async () => {
  const bad = '{"intent":"new_address","detail":null}';
  expect(await classifyReply("Address change karna hai", answers(bad, bad, bad))).toEqual(person);
});

test("gives up after the attempt limit and hands over to a person", async () => {
  const ask = answers("a", "b", "c", "d");
  expect(await classifyReply("???", ask)).toEqual(person);
  expect(ask).toHaveBeenCalledTimes(3);
});

test("hands over to a person when the model is down", async () => {
  const ask: AskModel = async () => {
    throw new Error("overloaded");
  };
  expect(await classifyReply("Hello?", ask)).toEqual(person);
});
