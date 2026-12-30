"use client";

import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { usePreferencesStore, useShortcutLabels } from "@/features/preferences";
import type { Messages } from "@/i18n/messages";
import {
  combinationOf,
  isReserved,
  SHORTCUT_IDS,
  type ShortcutId,
  shortcutUsing,
} from "@/lib/shortcuts";
import { Row, RowText, Section } from "./settings-blocks";

const NAMES = {
  newNote: "notesNew",
  search: "navSearch",
  toggleSidebar: "settingsShortcutSidebar",
  closeNote: "settingsShortcutClose",
  pinNote: "settingsShortcutPin",
  archiveNote: "settingsShortcutArchive",
  trashNote: "settingsShortcutDelete",
  moveNoteUp: "settingsShortcutMoveUp",
  moveNoteDown: "settingsShortcutMoveDown",
} satisfies Record<ShortcutId, keyof Messages>;

export function ShortcutsSection() {
  const t = useTranslations();
  return (
    <Section
      id="shortcuts"
      title={t("settingsShortcuts")}
      description={t("settingsShortcutsHelp")}
    >
      {SHORTCUT_IDS.map((id) => (
        <ShortcutRow key={id} id={id} />
      ))}
    </Section>
  );
}

function ShortcutRow({ id }: { id: ShortcutId }) {
  const t = useTranslations();
  const name = t(NAMES[id]);
  const { text } = useShortcutLabels(id);
  const isChanged = usePreferencesStore((s) => s.shortcuts[id] !== undefined);
  const setShortcut = usePreferencesStore((s) => s.setShortcut);
  const [isRecording, setIsRecording] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const stop = () => {
    setIsRecording(false);
    setProblem(null);
  };
  const record = (e: React.KeyboardEvent) => {
    if (!isRecording || e.key === "Tab") return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Backspace" || e.key === "Delete") {
      setShortcut(id, null);
      return stop();
    }
    // Esc is the usual key for closing, and leaves the other rows as they are.
    if (e.key === "Escape" && id !== "closeNote") return stop();
    const keys = combinationOf(e.nativeEvent);
    if (!keys) return;
    const other = shortcutUsing(
      keys,
      id,
      usePreferencesStore.getState().shortcuts,
    );
    if (other)
      return setProblem(
        t("settingsShortcutTaken", { action: t(NAMES[other]) }),
      );
    if (isReserved(keys)) return setProblem(t("settingsShortcutReserved"));
    setShortcut(id, keys);
    stop();
  };

  return (
    <Row className="py-2.5">
      <RowText title={name} />
      <span role="status" className="text-late text-meta">
        {problem}
      </span>
      <div className="flex items-center gap-1">
        {isChanged && (
          <Tip label={t("settingsShortcutReset")}>
            <IconButton
              size="sm"
              label={t("settingsShortcutResetName", { action: name })}
              onClick={() => {
                setShortcut(id, undefined);
                stop();
              }}
            >
              <RotateCcw />
            </IconButton>
          </Tip>
        )}
        <Button
          variant="secondary"
          className="min-w-28"
          aria-label={t("settingsShortcutChange", {
            action: name,
            shortcut: text || t("settingsShortcutOff"),
          })}
          aria-pressed={isRecording}
          onClick={() => setIsRecording(true)}
          onKeyDown={record}
          onBlur={stop}
        >
          {isRecording
            ? t("settingsShortcutPress")
            : text || t("settingsShortcutOff")}
        </Button>
      </div>
    </Row>
  );
}
