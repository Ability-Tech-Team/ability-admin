import { describe, expect, it } from "vitest";
import {
  arranged,
  cancelEdits,
  changedLists,
  markSaved,
  moveItem,
  orderKey,
  sortByIds,
  withMove,
  type ArrangedList,
  type OrderEdits,
} from "./displayOrder";

const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
const internal: ArrangedList = { kind: "categories", tab: "internal" };
const places: ArrangedList = { kind: "places", tab: "external", categoryId: 7 };
const ids = (list: readonly { id: number }[]) => list.map(({ id }) => id);

describe("moveItem", () => {
  it("moves one item and shifts the ones between", () => {
    expect(moveItem([1, 2, 3, 4], 0, 2)).toEqual([2, 3, 1, 4]);
    expect(moveItem([1, 2, 3, 4], 3, 1)).toEqual([1, 4, 2, 3]);
  });

  it("changes nothing for positions outside the list", () => {
    expect(moveItem([1, 2], 0, 5)).toEqual([1, 2]);
    expect(moveItem([1, 2], -1, 0)).toEqual([1, 2]);
  });
});

describe("sortByIds", () => {
  it("follows the ids, and puts items added since last, in their order", () => {
    expect(ids(sortByIds([...items, { id: 4 }], [3, 1, 2]))).toEqual([3, 1, 2, 4]);
    expect(ids(sortByIds(items, undefined))).toEqual([1, 2, 3]);
  });
});

describe("arranging", () => {
  it("keeps each list's arrangement apart", () => {
    const edits = withMove({}, internal, items, 2, 0);
    expect(ids(arranged(items, edits, internal))).toEqual([3, 1, 2]);
    expect(ids(arranged(items, edits, { kind: "categories", tab: "external" }))).toEqual([1, 2, 3]);
    expect(orderKey(places)).toBe("places:external:7");
  });

  it("remembers the loaded order on the first move, and counts a list moved back as unchanged", () => {
    const once = withMove({}, internal, items, 0, 1);
    expect(changedLists(once)).toEqual([{ list: internal, base: [1, 2, 3], ids: [2, 1, 3] }]);
    const back = withMove(once, internal, items, 1, 0);
    expect(back[orderKey(internal)].base).toEqual([1, 2, 3]);
    expect(changedLists(back)).toEqual([]);
  });

  it("after saving, the arrangement is the saved order; cancelling goes back to it", () => {
    let edits: OrderEdits = withMove({}, internal, items, 0, 2);
    edits = withMove(edits, places, items, 1, 0);
    edits = markSaved(edits, changedLists(edits).filter(({ list }) => list.kind === "categories"));
    expect(changedLists(edits).map(({ list }) => list)).toEqual([places]);
    expect(ids(arranged(items, edits, internal))).toEqual([2, 3, 1]);

    const cancelled = cancelEdits(withMove(edits, internal, items, 0, 1));
    expect(changedLists(cancelled)).toEqual([]);
    expect(ids(arranged(items, cancelled, internal))).toEqual([2, 3, 1]);
    expect(ids(arranged(items, cancelled, places))).toEqual([1, 2, 3]);
  });
});
