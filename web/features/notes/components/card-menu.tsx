"use client";

import * as React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface CardMenuItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  tone?: "danger";
  /** Draws a line above the item. */
  startsGroup?: boolean;
  onSelect: () => void;
}

export const openInNewTab = (noteId: string) =>
  window.open(`/notes/${noteId}`, "_blank", "noopener");

/** A note's right-click menu, at the pointer. */
export function useCardMenu(
  itemsOf: ((noteId: string) => CardMenuItem[]) | undefined,
) {
  const [menu, setMenu] = React.useState<{
    noteId: string;
    x: number;
    y: number;
    opened: number;
  } | null>(null);
  const [isOpen, setIsOpen] = React.useState(false);
  const isTouch = React.useRef(false);
  const lastOpened = React.useRef(0);
  const items = menu && itemsOf ? itemsOf(menu.noteId) : [];

  const boardProps = {
    onPointerDownCapture: (e: React.PointerEvent) => {
      isTouch.current = e.pointerType === "touch";
    },
    onKeyDownCapture: () => {
      isTouch.current = false;
    },
    onContextMenu: (e: React.MouseEvent) => {
      // A long press picks the note up. Shift asks for the browser's own menu.
      if (!itemsOf || isTouch.current || e.shiftKey) return;
      const slot = (e.target as Element).closest<HTMLElement>("[data-slot-of]");
      const noteId = slot?.dataset.slotOf;
      if (!noteId) return;
      e.preventDefault();
      lastOpened.current += 1;
      setMenu({
        noteId,
        x: e.clientX,
        y: e.clientY,
        opened: lastOpened.current,
      });
      setIsOpen(true);
    },
  };

  const element = menu && (
    <DropdownMenu
      key={menu.opened}
      open={isOpen && items.length > 0}
      onOpenChange={setIsOpen}
    >
      <DropdownMenuTrigger asChild>
        <span
          aria-hidden
          tabIndex={-1}
          className="pointer-events-none fixed size-0"
          style={{ left: menu.x, top: menu.y }}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        sideOffset={2}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          // A menu that already opened on another card would close again.
          if (menu.opened !== lastOpened.current) return;
          document
            .querySelector<HTMLElement>(
              `[data-slot-of="${CSS.escape(menu.noteId)}"] .nc-link`,
            )
            ?.focus({ preventScroll: true });
        }}
      >
        {items.map((item) => (
          <React.Fragment key={item.key}>
            {item.startsGroup && <DropdownMenuSeparator />}
            <DropdownMenuItem tone={item.tone} onSelect={item.onSelect}>
              {item.icon}
              {item.label}
            </DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  return { boardProps, element };
}
