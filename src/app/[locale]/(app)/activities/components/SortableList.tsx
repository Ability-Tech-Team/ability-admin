"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

type Props = {
  /** Names the list for screen readers. */
  label: string;
  items: { key: string | number; name: string }[];
  /** Null shows the items in their order, without dragging or move buttons. */
  onMove: ((from: number, to: number) => void) | null;
  /** Items with text fields drag by the handle only, so their text can be selected. */
  dragBy: "row" | "handle";
  children: (index: number) => React.ReactNode;
};

const moveClass =
  "rounded-md px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-100 transition-colors aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";

/** A list to arrange by dragging, or with each item's move buttons (keyboard and touch). */
export default function SortableList({ label, items, onMove, dragBy, children }: Props) {
  const t = useTranslations("Activities.order");
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const sortable = onMove !== null;
  const byRow = sortable && dragBy === "row";

  function move(from: number, to: number) {
    if (!onMove || from === to || to < 0 || to >= items.length) return;
    onMove(from, to);
    setAnnouncement(t("moved", { name: items[from].name, position: to + 1, total: items.length }));
  }

  function startDrag(e: React.DragEvent, index: number) {
    e.dataTransfer.effectAllowed = "move";
    // Firefox starts a drag only when it carries data.
    e.dataTransfer.setData("text/plain", items[index].name);
    setDragged(index);
  }

  function endDrag() {
    setDragged(null);
    setOver(null);
  }

  return (
    <>
      <ol aria-label={label} className="flex flex-col gap-1.5">
        {items.map(({ key, name }, index) => (
          <li
            key={key}
            draggable={byRow}
            onDragStart={byRow ? (e) => startDrag(e, index) : undefined}
            onDragOver={(e) => {
              // Only this list's own items can be dropped here.
              if (!sortable || dragged === null) return;
              e.preventDefault();
              setOver(index);
            }}
            onDrop={(e) => {
              if (!sortable || dragged === null) return;
              e.preventDefault();
              move(dragged, index);
              endDrag();
            }}
            onDragEnd={endDrag}
            className={`rounded-lg border bg-white px-3 py-2 transition-colors ${byRow ? "cursor-grab" : ""} ${
              over === index && dragged !== null && dragged !== index ? "border-blue-400 bg-blue-50" : "border-gray-200"
            } ${dragged === index ? "opacity-50" : ""}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                draggable={sortable && !byRow}
                onDragStart={
                  !sortable || byRow
                    ? undefined
                    : (e) => {
                        const row = e.currentTarget.closest("li");
                        if (row) e.dataTransfer.setDragImage(row, 0, 0);
                        startDrag(e, index);
                      }
                }
                className={`flex items-center gap-1.5 py-1 pe-2 text-[11px] text-gray-700 ${sortable ? "cursor-grab" : ""}`}
              >
                {sortable && (
                  <svg aria-hidden="true" className="h-3 w-3 text-gray-500" viewBox="0 0 12 12" fill="currentColor">
                    <path d="M3 1h2v2H3zM7 1h2v2H7zM3 5h2v2H3zM7 5h2v2H7zM3 9h2v2H3zM7 9h2v2H7z" />
                  </svg>
                )}
                {index + 1}
              </span>
              <span className={sortable ? "flex gap-1" : "hidden"}>
                {/* aria-disabled, so a button keeps the focus when its item reaches the end. */}
                <button
                  type="button"
                  aria-disabled={index === 0}
                  aria-label={t("moveUpItem", { name })}
                  onClick={() => move(index, index - 1)}
                  className={moveClass}
                >
                  {t("moveUp")}
                </button>
                <button
                  type="button"
                  aria-disabled={index === items.length - 1}
                  aria-label={t("moveDownItem", { name })}
                  onClick={() => move(index, index + 1)}
                  className={moveClass}
                >
                  {t("moveDown")}
                </button>
              </span>
            </div>
            {children(index)}
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
