import { isMac } from "./platform";

/** What each shortcut is until someone sets their own. */
export const DEFAULT_SHORTCUTS = {
  newNote: "n",
  search: "mod+k",
  toggleSidebar: "mod+\\",
  closeNote: "escape",
  pinNote: "alt+shift+p",
  archiveNote: "alt+shift+a",
  trashNote: "alt+shift+d",
  moveNoteUp: "alt+arrowup",
  moveNoteDown: "alt+arrowdown",
} as const;

export type ShortcutId = keyof typeof DEFAULT_SHORTCUTS;

/** Shortcuts someone changed. null turns one off. */
export type ShortcutOverrides = Partial<Record<ShortcutId, string | null>>;

export const SHORTCUT_IDS = Object.keys(DEFAULT_SHORTCUTS) as ShortcutId[];

type KeyEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
> & { getModifierState?: (key: string) => boolean };

const NOT_A_SHORTCUT = new Set([
  "Alt",
  "AltGraph",
  "CapsLock",
  "Control",
  "Dead",
  "Fn",
  "Meta",
  "NumLock",
  "Process",
  "Shift",
  "Unidentified",
]);

/**
 * The keys held in an event, such as "mod+shift+k", or null while only
 * modifiers are down. "mod" is Cmd on a Mac and Ctrl elsewhere.
 */
export function combinationOf(e: KeyEvent): string | null {
  let key = e.key;
  // Alt types another character on some layouts; the key itself is meant.
  const letter = /^Key([A-Z])$/.exec(e.code)?.[1];
  if (e.altKey && letter && !/^[a-z]$/i.test(key)) key = letter;
  if (!key || NOT_A_SHORTCUT.has(key)) return null;
  // AltGr reaches characters such as \, so it is part of the key.
  const hasAlt = e.altKey && !e.getModifierState?.("AltGraph");
  const mac = isMac();
  return [
    (mac ? e.metaKey : e.ctrlKey) && "mod",
    (mac ? e.ctrlKey : e.metaKey) && (mac ? "ctrl" : "meta"),
    hasAlt && "alt",
    e.shiftKey && "shift",
    key === " " ? "space" : key.toLowerCase(),
  ]
    .filter(Boolean)
    .join("+");
}

/** The parts of a combination. A plus sign can be the key itself. */
function partsOf(combination: string) {
  const isPlus = combination === "+" || combination.endsWith("++");
  const parts = (isPlus ? combination.slice(0, -1) : combination)
    .split("+")
    .filter(Boolean);
  return isPlus ? [...parts, "+"] : parts;
}

/** Whether the keys would also type something, so they rest while typing. */
export function typesText(combination: string): boolean {
  const parts = partsOf(combination);
  const key = parts[parts.length - 1];
  return (
    !parts.slice(0, -1).some((part) => part !== "shift") &&
    (key.length === 1 || key === "space")
  );
}

const EDITOR_KEYS = ["a", "b", "c", "i", "u", "v", "x", "y", "z", "enter"];
const RESERVED = new Set([
  ...EDITOR_KEYS.map((key) => `mod+${key}`),
  "mod+shift+z",
  "mod+shift+h",
]);
const PAGE_KEYS = new Set([
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowup",
  "backspace",
  "delete",
  "end",
  "enter",
  "home",
  "pagedown",
  "pageup",
  "space",
  "tab",
]);

/** Keys the editor or the page can't do without. */
export function isReserved(combination: string): boolean {
  const key = combination.replace(/^shift\+/, "");
  return PAGE_KEYS.has(key) || RESERVED.has(combination);
}

export function shortcutOf(
  id: ShortcutId,
  overrides: ShortcutOverrides,
): string | null {
  const own = overrides[id];
  return own === undefined ? DEFAULT_SHORTCUTS[id] : own;
}

/** Another shortcut that already has these keys. */
export function shortcutUsing(
  combination: string,
  except: ShortcutId,
  overrides: ShortcutOverrides,
): ShortcutId | undefined {
  return SHORTCUT_IDS.find(
    (id) => id !== except && shortcutOf(id, overrides) === combination,
  );
}

export interface KeyNames {
  ctrl: string;
  shift: string;
}

const KEY_SYMBOLS: Record<string, string> = {
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  arrowup: "↑",
  escape: "Esc",
};

/** The keys as people read them: ["Ctrl", "K"], or ["⌘", "K"] on a Mac. */
export function keyLabels(combination: string, names: KeyNames): string[] {
  const mac = isMac();
  const modifiers: Record<string, string> = mac
    ? { mod: "⌘", ctrl: "⌃", alt: "⌥", shift: "⇧" }
    : { mod: names.ctrl, meta: "Meta", alt: "Alt", shift: names.shift };
  return partsOf(combination).map((part, index, parts) =>
    index < parts.length - 1
      ? (modifiers[part] ?? part)
      : (KEY_SYMBOLS[part] ??
        (part.length === 1
          ? part.toUpperCase()
          : part[0].toUpperCase() + part.slice(1))),
  );
}

export const joinKeyLabels = (labels: string[]) =>
  labels.join(isMac() ? "" : "+");

const ARIA_KEYS: Record<string, string> = {
  arrowdown: "ArrowDown",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight",
  arrowup: "ArrowUp",
  pagedown: "PageDown",
  pageup: "PageUp",
};

/** The value for aria-keyshortcuts. */
export function ariaKeys(combination: string | null): string | undefined {
  if (!combination) return undefined;
  const names: Record<string, string> = {
    mod: isMac() ? "Meta" : "Control",
    ctrl: "Control",
    meta: "Meta",
    alt: "Alt",
    shift: "Shift",
    ...ARIA_KEYS,
  };
  return partsOf(combination)
    .map(
      (part) =>
        names[part] ??
        (part === "+" ? "Plus" : part[0].toUpperCase() + part.slice(1)),
    )
    .join("+");
}
