"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import {
  ariaKeys,
  combinationOf,
  joinKeyLabels,
  keyLabels,
  type ShortcutId,
  shortcutOf,
  typesText,
} from "@/lib/shortcuts";
import { usePreferencesStore } from "./store";

const currentKeys = (id: ShortcutId) =>
  shortcutOf(id, usePreferencesStore.getState().shortcuts);

/** For a key handler of its own; most places want useShortcut. */
export function isShortcut(
  e: Parameters<typeof combinationOf>[0],
  id: ShortcutId,
) {
  const keys = currentKeys(id);
  return keys !== null && combinationOf(e) === keys;
}

// Read-only note text (.ql-editor) takes focus too.
const TEXT_FIELDS =
  "input, textarea, select, [contenteditable='true'], .ql-editor";
const OPEN_LAYERS = "[role=dialog], [role=alertdialog], [role=menu]";

/**
 * Runs `action` when the shortcut is pressed anywhere on the page. Something
 * that already handled the key, such as an open menu on Esc, keeps it.
 * Return false from `action` to leave the key alone.
 */
export function useShortcut(
  id: ShortcutId,
  action: () => unknown,
  {
    isEnabled = true,
    inDialogs = false,
  }: { isEnabled?: boolean; inDialogs?: boolean } = {},
) {
  const latest = React.useRef(action);
  React.useLayoutEffect(() => {
    latest.current = action;
  });
  React.useEffect(() => {
    if (!isEnabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.repeat) return;
      if (!isShortcut(e, id)) return;
      const target = e.target as Element | null;
      if (
        typesText(currentKeys(id) as string) &&
        target?.closest?.(TEXT_FIELDS)
      )
        return;
      if (!inDialogs && document.querySelector(OPEN_LAYERS)) return;
      if (latest.current() !== false) e.preventDefault();
    };
    // On the window, after every handler inside the page had its turn.
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id, isEnabled, inDialogs]);
}

/** A shortcut's keys to show next to its button. Empty when it is off. */
export function useShortcutLabels(id: ShortcutId) {
  const t = useTranslations();
  const keys = usePreferencesStore((s) => shortcutOf(id, s.shortcuts));
  const labels = keys
    ? keyLabels(keys, { ctrl: t("uiCtrlKey"), shift: t("uiShiftKey") })
    : [];
  return { labels, text: joinKeyLabels(labels), aria: ariaKeys(keys) };
}
