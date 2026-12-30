"use client";

import type { DraggableSyntheticListeners } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { Check, GripVertical, ImageOff, Paperclip, Users } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { Avatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tip } from "@/components/ui/tooltip";
import { isShortcut, useShortcutLabels } from "@/features/preferences";
import { MoreChip, TagChip } from "@/features/tags/components/tag-chip";
import { useTagOrder } from "@/features/tags/hooks";
import type { TagLabel } from "@/features/tags/types";
import { sortTags } from "@/features/tags/utils";
import type { Translate } from "@/i18n/translate";
import { daysAgo, formatShortDate } from "@/lib/dates";
import { useHighlightPaint } from "@/lib/highlight-paint";
import { useAwayHeight } from "@/lib/hooks/use-away-height";
import { useNearScreen } from "@/lib/hooks/use-near-screen";
import { rememberCard } from "@/lib/morph";
import { cn } from "@/lib/utils";
import { useAttachmentBlob } from "../hooks/use-attachment-blob";
import { deltaToBlocks, type NoteBlock } from "../note-blocks";
import { hasTitle } from "../title";
import type { Note } from "../types";
import { NoteBody } from "./note-body";
import { ReminderChip } from "./reminder-chip";

export type CardLayout = "masonry" | "grid" | "list";

/** How a card takes part in drag and drop on the board. */
export interface CardDrag {
  canDrag?: boolean;
  /** The card's place while it is being dragged. */
  isPlaceholder?: boolean;
  /** The copy that follows the pointer. */
  isLifted?: boolean;
  /** The move shortcuts take the focused card one place up or down. */
  onMoveByKey?: (noteId: string, step: -1 | 1) => void;
}

interface NoteCardProps {
  note: Note;
  tagMap: Map<string, TagLabel>;
  layout?: CardLayout;
  picking?: boolean;
  picked?: boolean;
  onPick?: (noteId: string, range: boolean) => void;
  onShare?: (note: Note) => void;
  renderActions?: (note: Note) => React.ReactNode;
  dateLabel?: string;
  drag?: CardDrag;
  /** Changes when the cards' width did, so their heights are taken again. */
  measureKey?: number;
}

const ROW_LIMIT: Record<CardLayout, number> = { list: 2, grid: 4, masonry: 6 };

/** “Today”, “Yesterday”, “Sep 22”, or “Sep 22, 2025” in another year. */
export function formatCardDate(
  iso: string,
  t: Translate,
  locale: string,
  now = new Date(),
): string {
  const date = new Date(iso);
  const days = daysAgo(date, now);
  if (days === 0) return t("notesDateToday");
  if (days === 1) return t("notesDateYesterday");
  return formatShortDate(date, locale, now);
}

const blocksByNote = new WeakMap<Note, NoteBlock[]>();

function cardBlocks(note: Note) {
  let blocks = blocksByNote.get(note);
  if (!blocks) {
    blocks = deltaToBlocks(note.content);
    blocksByNote.set(note, blocks);
  }
  return blocks;
}

export const NoteCard = React.memo(function NoteCard({
  note,
  tagMap,
  layout = "masonry",
  picking,
  picked,
  onPick,
  onShare,
  renderActions,
  dateLabel,
  drag,
  measureKey,
}: NoteCardProps) {
  const t = useTranslations();
  const locale = useLocale();
  const upKeys = useShortcutLabels("moveNoteUp").aria;
  const downKeys = useShortcutLabels("moveNoteDown").aria;
  const blocks = cardBlocks(note);
  const hasHighlights = blocks.some((block) =>
    block.runs.some((run) => run.highlight),
  );
  const cardRef = React.useRef<HTMLElement>(null);
  const dragListeners = React.useRef<DraggableSyntheticListeners>(undefined);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const away = useAwayHeight(cardRef, [
    note.title,
    note.content,
    note.tagIds?.join(),
    note.imagePreviewIds?.join(),
    note.attachmentCount,
    note.reminder,
    note.sharedBy?.id,
    note.shareIds?.length,
    tagMap,
    layout,
    measureKey,
  ]);
  // dnd-kit needs the dragged card's own place to stay.
  // The lifted copy hangs outside the scroll box, which the observer reports as away.
  const isAway =
    typeof away === "number" && !drag?.isPlaceholder && !drag?.isLifted;
  useHighlightPaint(
    cardRef,
    bodyRef,
    [note.content, layout, note.background, isAway],
    hasHighlights,
  );
  const title = hasTitle(note.title) ? note.title : "";
  const label = title || t("commonUntitled");
  const isList = layout === "list";
  const pictureIds = note.imagePreviewIds ?? [];
  const attachmentCount = note.attachmentCount ?? 0;
  const loadPictures = useNearScreen(cardRef, pictureIds.length > 0);
  const tagOrder = useTagOrder();
  const tags = sortTags(
    (note.tagIds ?? []).flatMap((id) => tagMap.get(id) ?? []),
    tagOrder,
  );
  const actions = renderActions?.(note);

  const tagRow = tags.length > 0 && (
    <div className="nc-tags">
      {tags.slice(0, 3).map((t) => (
        <TagChip key={t.id} name={t.name} color={t.color} size="sm" />
      ))}
      {tags.length > 3 && <MoreChip count={tags.length - 3} />}
    </div>
  );

  const shareCount =
    note.permission === "owner" ? (note.shareIds?.length ?? 0) : 0;
  const sharedWithLabel = t("shareSharedWithCount", { count: shareCount });
  const footer = (
    <div className="nc-foot">
      {note.reminder && (
        <ReminderChip noteId={note.id} reminder={note.reminder} size="sm" />
      )}
      {note.sharedBy && (
        <Tip
          label={t("shareSharedBy", {
            name: note.sharedBy.name.split(" ")[0],
          })}
        >
          <span className="relative z-5">
            <Avatar
              id={note.sharedBy.id}
              name={note.sharedBy.name}
              src={note.sharedBy.profileImage}
              size="xs"
              ring
            />
          </span>
        </Tip>
      )}
      {shareCount > 0 &&
        (onShare ? (
          <Tip label={sharedWithLabel}>
            <button
              type="button"
              className="nc-count relative z-5 -mx-1 min-h-6 min-w-6 cursor-pointer justify-center rounded-xs bg-transparent px-1 py-0 text-inherit hover:text-foreground"
              aria-label={t("shareSharedWithOpen", { count: shareCount })}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onShare(note);
              }}
            >
              <Users aria-hidden />
              {shareCount}
            </button>
          </Tip>
        ) : (
          <span className="nc-count" title={sharedWithLabel}>
            <Users aria-hidden />
            {shareCount}
          </span>
        ))}
      {attachmentCount > 0 && !pictureIds.length && (
        <span
          className="nc-count"
          title={t("notesAttachmentCount", { count: attachmentCount })}
        >
          <Paperclip aria-hidden />
          {attachmentCount}
        </span>
      )}
      <span className={cn("nc-date", dateLabel && "nc-status")}>
        {dateLabel ?? formatCardDate(note.updatedAt, t, locale)}
      </span>
    </div>
  );

  const shownPictures =
    !isList && pictureIds.length
      ? pictureIds.slice(0, layout === "grid" ? 1 : 4)
      : [];
  const hiddenCount = attachmentCount - shownPictures.length;

  return (
    <div className="nc-slot" data-slot-of={note.id}>
      <article
        ref={cardRef}
        data-note={note.background ?? ""}
        data-flip={drag?.isLifted ? undefined : note.id}
        aria-label={label}
        className={cn(
          "nc",
          picked && "picked",
          drag?.canDrag && "nc-draggable",
          drag?.isPlaceholder && "nc-placeholder",
          drag?.isLifted && "nc-lifted",
        )}
        style={isAway ? { height: away } : undefined}
        onMouseDown={(e) => dragListeners.current?.onMouseDown?.(e)}
        onTouchStart={(e) => dragListeners.current?.onTouchStart?.(e)}
      >
        {drag?.canDrag && (away === "near" || drag.isPlaceholder) && (
          <DragBinding
            noteId={note.id}
            cardRef={cardRef}
            listenersRef={dragListeners}
          />
        )}
        <Link
          href={`/notes/${note.id}`}
          aria-label={label}
          // Each prefetch is a request, and a long list looks like a crawler.
          prefetch={false}
          draggable={false}
          aria-keyshortcuts={
            (drag?.onMoveByKey &&
              [upKeys, downKeys].filter(Boolean).join(" ")) ||
            undefined
          }
          className="nc-link absolute inset-0 z-1 rounded-[inherit] outline-none"
          onClick={(e) => {
            if (picking || e.metaKey || e.ctrlKey || e.shiftKey) {
              e.preventDefault();
              window.getSelection()?.removeAllRanges();
              onPick?.(note.id, e.shiftKey);
              return;
            }
            sessionStorage.setItem(`note-${note.id}`, JSON.stringify(note));
            if (cardRef.current) rememberCard(note.id, cardRef.current);
          }}
          onKeyDown={(e) => {
            const isUp = isShortcut(e.nativeEvent, "moveNoteUp");
            if (
              drag?.onMoveByKey &&
              (isUp || isShortcut(e.nativeEvent, "moveNoteDown"))
            ) {
              e.preventDefault();
              drag.onMoveByKey(note.id, isUp ? -1 : 1);
              return;
            }
            if (e.key === " " && onPick) {
              e.preventDefault();
              onPick(note.id, e.shiftKey);
            }
          }}
        />
        {!isAway && onPick && (
          <button
            type="button"
            className="nc-pick"
            aria-label={t("notesSelectNote", { title: label })}
            aria-pressed={!!picked}
            onClick={(e) => {
              e.stopPropagation();
              onPick(note.id, e.shiftKey);
            }}
          >
            <Check aria-hidden />
          </button>
        )}
        {!isAway && shownPictures.length > 0 && (
          <div className={cn("nc-pics", `n${shownPictures.length}`)}>
            {shownPictures.map((id, i) => (
              <div key={id} className="ph">
                <CardPicture
                  noteId={note.id}
                  attachmentId={id}
                  isWanted={loadPictures}
                />
                {i === shownPictures.length - 1 && hiddenCount > 0 && (
                  <span className="more">
                    {t("notesMoreAttachments", { count: hiddenCount })}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        {!isAway && isList && drag?.canDrag && (
          <span className="nc-grip" aria-hidden>
            <GripVertical />
          </span>
        )}
        {!isAway && (
          <div className="nc-in">
            {title && <div className="nc-title">{title}</div>}
            <NoteBody
              ref={bodyRef}
              blocks={blocks}
              variant="card"
              maxRows={ROW_LIMIT[layout]}
            />
            {isList ? (
              <div className="nc-row">
                {tagRow}
                {footer}
              </div>
            ) : (
              <>
                {tagRow}
                {footer}
              </>
            )}
          </div>
        )}
        {!isAway && isList && pictureIds.length > 0 && (
          <div className="nc-thumb">
            <CardPicture
              noteId={note.id}
              attachmentId={pictureIds[0]}
              isWanted={loadPictures}
            />
            {attachmentCount > 1 && (
              <span className="more">
                {t("notesMoreAttachments", { count: attachmentCount - 1 })}
              </span>
            )}
          </div>
        )}
        {!isAway && actions && <div className="nc-acts">{actions}</div>}
      </article>
    </div>
  );
});

/**
 * Registers a card for drag and drop. It draws nothing, and only cards near
 * the screen have one: dnd-kit renders and measures every registered card on
 * each step of a drag.
 */
function DragBinding({
  noteId,
  cardRef,
  listenersRef,
}: {
  noteId: string;
  cardRef: React.RefObject<HTMLElement | null>;
  listenersRef: React.RefObject<DraggableSyntheticListeners>;
}) {
  const { setNodeRef, listeners } = useSortable({ id: noteId });
  // Not a layout effect: a child's runs before the card's own ref is set.
  React.useEffect(() => {
    setNodeRef(cardRef.current);
    return () => setNodeRef(null);
  }, [setNodeRef, cardRef]);
  React.useLayoutEffect(() => {
    listenersRef.current = listeners;
    return () => {
      listenersRef.current = undefined;
    };
  }, [listeners, listenersRef]);
  return null;
}

function CardPicture({
  noteId,
  attachmentId,
  isWanted,
}: {
  noteId: string;
  attachmentId: string;
  isWanted: boolean;
}) {
  const t = useTranslations();
  const { blobUrl, isLoading, error } = useAttachmentBlob(
    noteId,
    attachmentId,
    isWanted,
  );
  const [isArriving] = React.useState(!blobUrl);
  if (isLoading || (!blobUrl && !isWanted))
    return <Skeleton shape="block" className="size-full rounded-none" />;
  if (error || !blobUrl)
    return (
      <span
        className="grid size-full place-items-center text-note-muted"
        title={t("notesPictureLoadFailed")}
      >
        <ImageOff aria-hidden className="size-4.5" />
      </span>
    );
  return (
    <img
      src={blobUrl}
      alt=""
      className={isArriving ? "animate-fade-in" : undefined}
    />
  );
}
