import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Autostart } from "./autostart.js";
import { startByDefault, startItem, type Once } from "./start-item.js";

const nothing = () => {};

/** An autostart setting kept in memory, which can be told to fail. */
function fakeAutostart(available: boolean, failing = false): Autostart {
  let on = false;
  return {
    available,
    enabled: () => on,
    set: (value) => {
      if (failing) throw new Error("no autostart folder");
      on = value;
    },
  };
}

/** Clicks the item as the tray would; gives the label of the rebuilt menu, how often it was rebuilt, and the errors shown. */
function click(start: Autostart) {
  let rebuilt = 0;
  const errors: unknown[] = [];
  (startItem(start, () => rebuilt++, (error) => errors.push(error)).click as () => void)();
  return { label: startItem(start, nothing, nothing).label, rebuilt, errors };
}

describe("the tray's \"Start when the computer starts\"", () => {
  it("says whether it's on, and switches with each click", () => {
    const start = fakeAutostart(true);
    assert.equal(startItem(start, nothing, nothing).label, "☐ Start when the computer starts");
    assert.deepEqual(click(start), { label: "☑ Start when the computer starts", rebuilt: 1, errors: [] });
    assert.equal(click(start).label, "☐ Start when the computer starts");
  });

  it("shows the error, and stays ☐, when switching fails", () => {
    const result = click(fakeAutostart(true, true));
    assert.equal(result.errors.length, 1);
    assert.equal(result.label, "☐ Start when the computer starts");
  });

  it("is greyed out, and shows ☐, where the app can't start with the computer", () => {
    const item = startItem(fakeAutostart(false), nothing, nothing);
    assert.equal(item.enabled, false);
    assert.equal(item.label, "☐ Start when the computer starts");
  });
});

/** A marker kept in memory, as the marker file keeps it between runs. */
function fakeOnce(): Once & { marked: boolean } {
  const once = { marked: false, done: () => once.marked, mark: () => void (once.marked = true) };
  return once;
}

describe("starting with the computer by default", () => {
  it("is turned on at the app's first start", () => {
    const start = fakeAutostart(true);
    const once = fakeOnce();
    startByDefault(start, once, nothing);
    assert.equal(start.enabled(), true);
    assert.equal(once.marked, true);
  });

  it("stays off at later starts once the person has turned it off", () => {
    const start = fakeAutostart(true);
    const once = fakeOnce();
    startByDefault(start, once, nothing);
    start.set(false);
    startByDefault(start, once, nothing);
    assert.equal(start.enabled(), false);
  });

  it("shows why it failed, and tries again at the next start", () => {
    const once = fakeOnce();
    const errors: unknown[] = [];
    startByDefault(fakeAutostart(true, true), once, (error) => errors.push(error));
    assert.equal(errors.length, 1);
    assert.equal(once.marked, false);
  });

  it("does nothing where the app can't start with the computer", () => {
    const once = fakeOnce();
    startByDefault(fakeAutostart(false), once, nothing);
    assert.equal(once.marked, false);
  });
});
