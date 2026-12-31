import type { Placement } from "./types";

/**
 * The order the mobile app shows things in, for each of its tabs: the categories with places in
 * that tab, and each category's places in it. The API lists them in their saved order; what the
 * user arranges is kept here per list until it is saved (`PUT .../order`) or cancelled.
 */

/** Which order a list is: a tab's categories, or a category's places in a tab. */
export type ArrangedList = { kind: "categories"; tab: Placement } | { kind: "places"; tab: Placement; categoryId: number };

/** One arranged list: the ids as last loaded or saved (`base`), and as arranged now. */
export type OrderEdit = { list: ArrangedList; base: readonly number[]; ids: readonly number[] };

export type OrderEdits = Readonly<Record<string, OrderEdit>>;

export function orderKey(list: ArrangedList): string {
  return list.kind === "categories" ? `categories:${list.tab}` : `places:${list.tab}:${list.categoryId}`;
}

/** Moves one item; the ones between shift by one. Positions outside the list change nothing. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const moved = [...items];
  if (from === to || !(from in items) || !(to in items)) return moved;
  moved.splice(to, 0, ...moved.splice(from, 1));
  return moved;
}

/** Puts the items in the order of `ids`; items it doesn't name (added since) go last, in their order. */
export function sortByIds<T extends { id: number }>(items: readonly T[], ids: readonly number[] | undefined): T[] {
  if (!ids) return [...items];
  const position = new Map(ids.map((id, index) => [id, index]));
  return [...items].sort((a, b) => (position.get(a.id) ?? ids.length) - (position.get(b.id) ?? ids.length));
}

/** The loaded list as the user has arranged it. */
export function arranged<T extends { id: number }>(items: readonly T[], edits: OrderEdits, list: ArrangedList): T[] {
  return sortByIds(items, edits[orderKey(list)]?.ids);
}

const sameIds = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((id, index) => id === b[index]);

/** Moves an item of the loaded `items`, as arranged; the first move remembers their loaded order. */
export function withMove(
  edits: OrderEdits,
  list: ArrangedList,
  items: readonly { id: number }[],
  from: number,
  to: number,
): OrderEdits {
  const key = orderKey(list);
  const base = edits[key]?.base ?? items.map(({ id }) => id);
  const ids = moveItem(arranged(items, edits, list).map(({ id }) => id), from, to);
  return { ...edits, [key]: { list, base, ids } };
}

/** The lists whose order differs from the saved one; moving an item back undoes the change. */
export function changedLists(edits: OrderEdits): OrderEdit[] {
  return Object.values(edits).filter(({ base, ids }) => !sameIds(base, ids));
}

/** After saving `saved`, their order is the saved one. */
export function markSaved(edits: OrderEdits, saved: readonly OrderEdit[]): OrderEdits {
  const next = { ...edits };
  for (const edit of saved) next[orderKey(edit.list)] = { ...edit, base: edit.ids };
  return next;
}

/** Back to the saved order, in both app tabs. */
export function cancelEdits(edits: OrderEdits): OrderEdits {
  return Object.fromEntries(Object.entries(edits).map(([key, edit]) => [key, { ...edit, ids: edit.base }]));
}
