"use client";

import { DndContext, DragOverlay, useDroppable } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTagMap } from "@/features/tags/hooks";
import { useDelayedFlag } from "@/lib/hooks/use-delayed-flag";
import { useHoldRing } from "@/lib/use-hold-ring";
import { cn } from "@/lib/utils";
import { useCardColumns } from "../hooks/use-card-columns";
import type { Note } from "../types";
import { type BoardReorder, groupDropId, useBoardDrag } from "./board-drag";
import { type CardMenuItem, useCardMenu } from "./card-menu";
import { type CardDrag, type CardLayout, NoteCard } from "./note-card";

interface NotesBoardGroup {
  key: string;
  label?: string;
  icon?: React.ReactNode;
  notes: Note[];
  fold?: { isOpen: boolean; onToggle: () => void };
  fallback?: React.ReactNode;
  /** Shown only while a card is dragged, as a place to drop it. */
  isDropOnly?: boolean;
  dropHint?: string;
}

interface NotesBoardProps {
  groups: NotesBoardGroup[];
  layout: CardLayout;
  picking: boolean;
  picked: Set<string>;
  onPick: (noteId: string, range: boolean) => void;
  onShare?: (note: Note) => void;
  /** Keep it stable, or every card redraws. */
  renderActions?: (note: Note) => React.ReactNode;
  dateLabel?: (note: Note) => string;
  /** Lets cards be dragged into a new order. */
  reorder?: BoardReorder;
  onMoveByKey?: CardDrag["onMoveByKey"];
  /** What a right-click on a card offers. */
  menuItems?: (noteId: string) => CardMenuItem[];
}

// Sortable's own shifting is unused: cards change places in the list itself.
const noShift = () => null;
const LIFTED: CardDrag = { isLifted: true };

export const NotesBoard = React.forwardRef<HTMLDivElement, NotesBoardProps>(
  (
    {
      groups,
      layout,
      picking,
      picked,
      onPick,
      onShare,
      renderActions,
      dateLabel,
      reorder,
      onMoveByKey,
      menuItems,
    },
    ref,
  ) => {
    const isList = layout === "list";
    const tagMap = useTagMap();
    const boardRef = React.useRef<HTMLDivElement>(null);
    const rulerRef = React.useRef<HTMLDivElement>(null);
    const boardId = React.useId();
    React.useImperativeHandle(ref, () => boardRef.current as HTMLDivElement);
    useCardColumns(boardRef, rulerRef);
    const measureKey = useWidthChanges(rulerRef);
    const { drag, hasZones, activeNote, notesOf, contextProps, dropAnimation } =
      useBoardDrag(groups, reorder);
    const menu = useCardMenu(menuItems);
    useHoldRing(".nc-draggable", !!reorder);
    const moveByKey = React.useRef(onMoveByKey);
    moveByKey.current = onMoveByKey;
    // Kept stable, or every card redraws on each step of a drag.
    const [cardDrag, placeholderDrag] = React.useMemo(() => {
      const card: CardDrag = {
        canDrag: true,
        onMoveByKey: (noteId, step) => moveByKey.current?.(noteId, step),
      };
      return [card, { ...card, isPlaceholder: true }];
    }, []);
    const board = (
      <div
        ref={boardRef}
        {...menu.boardProps}
        data-hold-width
        className="relative grid min-w-0 gap-3.5"
      >
        <div
          ref={rulerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-0"
        />
        {groups.map((group) => {
          if (group.isDropOnly && !hasZones) return null;
          const notes = notesOf(group);
          const isSortable = !!reorder?.groups.includes(group.key);
          const heading = (
            <>
              {group.icon}
              {group.label}
              <span className="ml-0.5 font-medium tracking-normal tabular-nums">
                {notes.length}
              </span>
            </>
          );
          const cardsId = `${boardId}-${group.key}`;
          const isShown = !group.fold || group.fold.isOpen;
          return (
            <React.Fragment key={group.key}>
              {group.label && (
                <h2
                  data-flip={`grp:${group.key}`}
                  className={cn(
                    "m-0 mt-1.5 flex items-center gap-1.5 px-0.5 text-label text-muted-foreground uppercase [&+div]:-mt-1 [&_svg]:size-3.25",
                    isList && "w-full max-w-195 justify-self-center",
                  )}
                >
                  {group.fold ? (
                    <button
                      type="button"
                      aria-expanded={group.fold.isOpen}
                      aria-controls={group.fold.isOpen ? cardsId : undefined}
                      onClick={group.fold.onToggle}
                      className="-mx-0.5 -my-1.5 flex cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent px-0.5 py-1.5 text-inherit uppercase transition-colors duration-(--duration-hover) hover:text-foreground max-md:flex-1 pointer-coarse:-my-3.5 pointer-coarse:py-3.5"
                    >
                      {heading}
                      <ChevronRight
                        aria-hidden
                        className={cn(
                          "transition-transform duration-(--duration-move) ease-standard max-md:ml-auto",
                          group.fold.isOpen && "rotate-90",
                        )}
                      />
                    </button>
                  ) : (
                    heading
                  )}
                </h2>
              )}
              {isShown && group.fallback}
              {isShown && !group.fallback && (
                <SortableGroup
                  id={group.key}
                  ids={isSortable ? notes.map((note) => note.id) : NO_IDS}
                  disabled={!isSortable}
                >
                  <CardsBox
                    id={cardsId}
                    groupKey={isSortable ? group.key : null}
                    className={cn(
                      "cards",
                      layout,
                      picking && "picking",
                      drag && "dragging",
                      group.isDropOnly && "drop-only",
                    )}
                    isEmpty={!notes.length}
                    dropHint={notes.length ? undefined : group.dropHint}
                  >
                    {notes.map((note) => (
                      <NoteCard
                        key={note.id}
                        note={note}
                        tagMap={tagMap}
                        layout={layout}
                        picking={picking}
                        picked={picked.has(note.id)}
                        onPick={onPick}
                        onShare={onShare}
                        renderActions={renderActions}
                        dateLabel={dateLabel?.(note)}
                        measureKey={measureKey}
                        drag={
                          !isSortable || picking
                            ? undefined
                            : drag?.activeId === note.id
                              ? placeholderDrag
                              : cardDrag
                        }
                      />
                    ))}
                  </CardsBox>
                </SortableGroup>
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
    return (
      <DndContext id={boardId} {...contextProps}>
        {board}
        {menu.element}
        <DragOverlay dropAnimation={dropAnimation} zIndex={60}>
          {activeNote && (
            <div className={cn("cards drag-overlay", layout)}>
              <NoteCard
                note={activeNote}
                tagMap={tagMap}
                layout={layout}
                drag={LIFTED}
              />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    );
  },
);
NotesBoard.displayName = "NotesBoard";

const NO_IDS: string[] = [];

/** Sortable re-measures whenever its item list is a new array, even an equal one. */
function SortableGroup({
  id,
  ids,
  disabled,
  children,
}: {
  id: string;
  ids: string[];
  disabled: boolean;
  children: React.ReactNode;
}) {
  const stable = React.useRef(ids);
  if (
    stable.current.length !== ids.length ||
    stable.current.some((value, i) => value !== ids[i])
  )
    stable.current = ids;
  return (
    <SortableContext
      id={id}
      items={stable.current}
      strategy={noShift}
      disabled={disabled}
    >
      {children}
    </SortableContext>
  );
}

function CardsBox({
  groupKey,
  isEmpty,
  dropHint,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  groupKey: string | null;
  isEmpty: boolean;
  dropHint?: string;
}) {
  const { setNodeRef } = useDroppable({
    id: groupDropId(groupKey ?? ""),
    data: { isEmpty },
    disabled: !groupKey,
  });
  return (
    <div ref={groupKey ? setNodeRef : undefined} {...props}>
      {children}
      {dropHint && <p className="cards-drop-hint">{dropHint}</p>}
    </div>
  );
}

const WIDTH_SETTLES_MS = 200;

/** A number that goes up once the element's width has changed and settled. */
function useWidthChanges(ref: React.RefObject<HTMLElement | null>) {
  const [changes, setChanges] = React.useState(0);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let width = element.offsetWidth;
    let timer: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (element.offsetWidth === width) return;
        width = element.offsetWidth;
        setChanges((count) => count + 1);
      }, WIDTH_SETTLES_MS);
    });
    observer.observe(element);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [ref]);
  return changes;
}

export function NotesBoardSkeleton({ loading }: { loading: boolean }) {
  const t = useTranslations();
  const shown = useDelayedFlag(loading);
  const boardRef = React.useRef<HTMLDivElement>(null);
  const rulerRef = React.useRef<HTMLDivElement>(null);
  useCardColumns(boardRef, rulerRef);
  if (!shown) return null;
  return (
    <div
      ref={boardRef}
      role="status"
      aria-label={t("notesLoading")}
      className="relative"
    >
      <div
        ref={rulerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-0"
      />
      <div className="cards masonry">
        {[5, 3, 4, 2, 4, 3, 5, 2].map((lines, index) => (
          <div
            key={index}
            className="grid gap-2 rounded-card bg-card p-4 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--border)_60%,transparent)]"
          >
            <Skeleton className="h-3.5 w-[62%] bg-[linear-gradient(90deg,var(--muted)_30%,color-mix(in_srgb,var(--muted)_40%,var(--card))_50%,var(--muted)_70%)]" />
            {Array.from({ length: lines }, (_, i) => (
              <Skeleton
                key={i}
                className="bg-[linear-gradient(90deg,var(--muted)_30%,color-mix(in_srgb,var(--muted)_40%,var(--card))_50%,var(--muted)_70%)]"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
