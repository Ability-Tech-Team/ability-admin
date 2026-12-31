"use client";

import { useLocale } from "next-intl";
import { nameIn } from "../utils";
import { StatusBadge } from "./RowParts";
import SortableList from "./SortableList";

type Props = {
  /** Names the list for screen readers. */
  label: string;
  items: { id: number; nameEn: string; nameAr: string; active: boolean }[];
  onMove: (from: number, to: number) => void;
};

/** Categories or places to arrange, each with its name and status. */
export default function OrderList({ label, items, onMove }: Props) {
  const locale = useLocale();
  const named = items.map((item) => ({ key: item.id, name: nameIn(item, locale) }));

  return (
    <SortableList label={label} items={named} onMove={onMove} dragBy="row">
      {(index) => (
        <div className="mt-1 flex items-center justify-between gap-2">
          <bdi className="min-w-0 truncate text-[12px] font-medium text-gray-900">{named[index].name}</bdi>
          <StatusBadge active={items[index].active} />
        </div>
      )}
    </SortableList>
  );
}
