import { expect, it } from "vitest";
import { rememberScroll } from "./review-scroll";

it("returns the scroll offset captured before Tinjau opens", () => {
  const restore = rememberScroll(() => 480);
  expect(restore()).toBe(480);
});