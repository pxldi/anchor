import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ariaKeys,
  combinationOf,
  DEFAULT_SHORTCUTS,
  isReserved,
  keyLabels,
  SHORTCUT_IDS,
  shortcutOf,
  shortcutUsing,
  typesText,
} from "./shortcuts";

const press = (key: string, held: string[] = [], code = "") =>
  combinationOf({
    key,
    code,
    ctrlKey: held.includes("ctrl"),
    metaKey: held.includes("meta"),
    altKey: held.includes("alt"),
    shiftKey: held.includes("shift"),
    getModifierState: (name) => name === "AltGraph" && held.includes("altgr"),
  });
const onMac = () => vi.stubGlobal("navigator", { userAgent: "Macintosh" });
const names = { ctrl: "Ctrl", shift: "Shift" };

afterEach(() => vi.unstubAllGlobals());

describe("combinationOf", () => {
  it("names the keys in one order", () => {
    vi.stubGlobal("navigator", { userAgent: "Linux" });
    expect(press("n")).toBe("n");
    expect(press("K", ["shift", "ctrl"])).toBe("mod+shift+k");
    expect(press("ArrowUp", ["alt"])).toBe("alt+arrowup");
    expect(press(" ")).toBe("space");
    expect(press("k", ["meta"])).toBe("meta+k");
  });

  it("reads Cmd as the main key on a Mac", () => {
    onMac();
    expect(press("k", ["meta"])).toBe("mod+k");
    expect(press("k", ["ctrl"])).toBe("ctrl+k");
  });

  it("finds the letter when Alt types another character", () => {
    onMac();
    expect(press("Å", ["alt", "shift"], "KeyA")).toBe("alt+shift+a");
  });

  it("reaches a character that needs AltGr", () => {
    vi.stubGlobal("navigator", { userAgent: "Linux" });
    expect(press("\\", ["ctrl", "alt", "altgr"], "Minus")).toBe("mod+\\");
  });

  it("waits while only modifiers are down", () => {
    expect(press("Shift", ["shift"])).toBeNull();
    expect(press("Dead")).toBeNull();
  });
});

describe("typesText", () => {
  it("is true for keys that write", () => {
    expect(typesText("n")).toBe(true);
    expect(typesText("shift+n")).toBe(true);
    expect(typesText("+")).toBe(true);
    expect(typesText("escape")).toBe(false);
    expect(typesText("mod+k")).toBe(false);
    expect(typesText("alt+shift+a")).toBe(false);
  });
});

describe("isReserved", () => {
  it("keeps the keys of the editor and the page", () => {
    for (const keys of ["mod+c", "enter", "shift+tab", "mod+shift+z", "space"])
      expect(isReserved(keys)).toBe(true);
    for (const keys of ["mod+e", "alt+arrowup", "escape", "f2"])
      expect(isReserved(keys)).toBe(false);
  });

  it("allows every default, and no two are the same", () => {
    const defaults = Object.values(DEFAULT_SHORTCUTS);
    expect(defaults.filter(isReserved)).toEqual([]);
    expect(new Set(defaults).size).toBe(SHORTCUT_IDS.length);
  });
});

describe("overrides", () => {
  it("replace a default, and null turns it off", () => {
    expect(shortcutOf("newNote", {})).toBe("n");
    expect(shortcutOf("newNote", { newNote: "c" })).toBe("c");
    expect(shortcutOf("newNote", { newNote: null })).toBeNull();
    expect(shortcutOf("newNote", { newNote: undefined })).toBe("n");
  });

  it("find the shortcut that has the keys", () => {
    expect(shortcutUsing("n", "search", {})).toBe("newNote");
    expect(shortcutUsing("n", "newNote", {})).toBeUndefined();
    expect(shortcutUsing("n", "search", { newNote: "c" })).toBeUndefined();
  });
});

describe("labels", () => {
  it("read like the keyboard", () => {
    vi.stubGlobal("navigator", { userAgent: "Linux" });
    expect(keyLabels("mod+shift+k", names)).toEqual(["Ctrl", "Shift", "K"]);
    expect(keyLabels("mod++", names)).toEqual(["Ctrl", "+"]);
    expect(keyLabels("escape", names)).toEqual(["Esc"]);
    expect(ariaKeys("mod+\\")).toBe("Control+\\");
    expect(ariaKeys("alt+arrowup")).toBe("Alt+ArrowUp");
    expect(ariaKeys(null)).toBeUndefined();
  });

  it("use the symbols on a Mac", () => {
    onMac();
    expect(keyLabels("mod+k", names)).toEqual(["⌘", "K"]);
  });
});
