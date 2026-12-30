"use client";

import { useShortcut } from "@/features/preferences";
import type { Note } from "../types";
import type { NoteList } from "./use-note-list";

/** The notes an action on one card means: all picked ones if it is among them. */
export const notesMeantBy = (list: NoteList, noteId: string): Note[] =>
  list.picking && list.picked.has(noteId)
    ? list.chosen
    : list.shown.filter((note) => note.id === noteId);

/** Pin, archive and delete by key, for the picked notes or the focused card. */
export function useCardShortcuts(
  list: NoteList,
  {
    onPin,
    onArchive,
    onTrash,
  }: Partial<
    Record<"onPin" | "onArchive" | "onTrash", (notes: Note[]) => void>
  >,
) {
  const run = (action?: (notes: Note[]) => void) => () => {
    const card = document.activeElement?.closest<HTMLElement>("[data-slot-of]");
    const notes = list.picking
      ? list.chosen
      : notesMeantBy(list, card?.dataset.slotOf ?? "");
    if (!action || !notes.length) return false;
    action(notes);
  };
  useShortcut("pinNote", run(onPin), { isEnabled: !!onPin });
  useShortcut("archiveNote", run(onArchive), { isEnabled: !!onArchive });
  useShortcut("trashNote", run(onTrash), { isEnabled: !!onTrash });
}
