"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "@/components/ui/toast";
import { newId } from "@/lib/id";
import { copyNote, permanentDeleteNote } from "../api";
import { useRefreshNotes } from "./use-refresh-notes";

/** Copies a note from a list and stays there. */
export function useCopyNote() {
  const t = useTranslations();
  const refresh = useRefreshNotes();
  const { mutate } = useMutation({
    mutationFn: ({ noteId, copyId }: { noteId: string; copyId: string }) =>
      copyNote(noteId, copyId),
    onSuccess: (copy) => {
      refresh();
      toast.success(t("noteCopyMade"), {
        undo: () =>
          permanentDeleteNote(copy.id).then(refresh, () =>
            toast.error(t("notesUndoFailed")),
          ),
      });
    },
    onError: (_error, variables) =>
      toast.error(t("noteCopyFailed"), { retry: () => mutate(variables) }),
  });
  return (noteId: string) => mutate({ noteId, copyId: newId() });
}
