"use client";

import { useCallback, useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { useDebouncedValue } from "@/src/hooks/useDebouncedValue";
import { useProjectOptions } from "@/src/hooks/useProjectOptions";
import { ALL_PROJECTS_ID } from "@/src/lib/projectQuery";
import {
  FACE_ID_REVIEW_STATUS,
  acceptWalkInRequest,
  fetchWalkInRequest,
  fetchWalkInRequests,
  rejectWalkInRequest,
  type SearchField,
  type WalkInFilter,
} from "@/src/services/rentals";
import { rejectReasonProblem, type RejectReasonProblem } from "../schema";
import type { RentalActionTarget, RequestsView } from "../types";

export const RENTAL_REQUESTS_PAGE_SIZE = 20;

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/**
 * Rental Requests: the community app's and brokers' rental requests (`GET /rentals/walk-in-requests`),
 * searched one field at a time and filtered by project, status and source, a page at a time; the
 * selected request's review; and approving or rejecting it. "Needs review" lists the Face ID review
 * queue's requests (`FACE_ID_REVIEW_STATUS`) and locks the status filter to it.
 */
export function useRentalRequestsPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const scopeProjectId = useScopeProjectId();
  const [searchField, setSearchFieldValue] = useState<SearchField>("customer_name");
  const [search, setSearchValue] = useState("");
  const [projectChoice, setProjectIdValue] = useState<number | null>(null);
  // The top bar's project wins; the filter only narrows "All projects".
  const projectId = scopeProjectId ?? projectChoice;
  const [view, setViewValue] = useState<RequestsView>("all");
  const [statusChoice, setStatusIdValue] = useState<number | null>(null);
  const statusId = view === "needsReview" ? FACE_ID_REVIEW_STATUS : statusChoice;
  const [sourceId, setSourceIdValue] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const filter: WalkInFilter = { searchField, search: debouncedSearch, projectId, statusId, sourceId };

  const requests = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: JSON.stringify({ filter, page }),
    load: ({ apiBaseUrl: base, locale }) =>
      fetchWalkInRequests(base, filter, page, RENTAL_REQUESTS_PAGE_SIZE, locale),
  });

  const projects = useProjectOptions({ apiBaseUrl, portalBaseUrl, activeOnly: false });

  const resetPage =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  // ---- Review ----

  const [selectedId, setSelectedId] = useState<number | null>(null);

  const detail = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    enabled: selectedId !== null,
    key: `rental-request-${selectedId ?? ""}`,
    load: ({ apiBaseUrl: base, locale }) =>
      selectedId !== null
        ? fetchWalkInRequest(base, selectedId, ALL_PROJECTS_ID, locale)
        : Promise.reject(new Error("Nothing selected")),
  });

  // The query keeps its last answer while another request loads: only the selected one shows.
  const selectedDetail = detail.data && detail.data.id === selectedId ? detail.data : null;

  // ---- Approve and reject ----

  /** The request being rejected: the reason dialog is open. */
  const [rejecting, setRejecting] = useState<RentalActionTarget | null>(null);
  const [rejectProblem, setRejectProblem] = useState<RejectReasonProblem | null>(null);
  const action = useApiMutation({ apiBaseUrl, portalBaseUrl });

  const afterAction = useCallback(
    (id: number) => {
      requests.reload();
      if (selectedId === id) detail.reload();
    },
    [requests, detail, selectedId],
  );

  /** Approving books the unit for the request's people, in the request's own project. */
  const approve = useCallback(
    async (target: RentalActionTarget) => {
      const done = await action.run(async ({ apiBaseUrl: base, locale }) => {
        await acceptWalkInRequest(base, target.id, target.projectId, locale);
        return true;
      });
      if (done) afterAction(target.id);
    },
    [action, afterAction],
  );

  const openReject = useCallback(
    (target: RentalActionTarget) => {
      setRejecting(target);
      setRejectProblem(null);
      action.reset();
    },
    [action],
  );

  const closeReject = useCallback(() => {
    if (action.pending) return;
    setRejecting(null);
  }, [action.pending]);

  const submitReject = useCallback(
    async (reason: string) => {
      if (!rejecting) return;
      const problem = rejectReasonProblem(reason);
      setRejectProblem(problem);
      if (problem) return;
      const target = rejecting;
      const done = await action.run(async ({ apiBaseUrl: base, locale }) => {
        await rejectWalkInRequest(base, target.id, target.projectId, reason, locale);
        return true;
      });
      if (!done) return;
      setRejecting(null);
      afterAction(target.id);
    },
    [rejecting, action, afterAction],
  );

  /** Opens a request's review, or closes it with null; an earlier action's failure is cleared. */
  const select = useCallback(
    (id: number | null) => {
      setSelectedId(id);
      action.reset();
    },
    [action],
  );

  const refresh = useCallback(() => {
    requests.reload();
    if (selectedId !== null) detail.reload();
  }, [requests, detail, selectedId]);

  // ---- Add Rent on Unit ----

  const [addOpen, setAddOpen] = useState(false);

  return {
    view,
    setView: resetPage(setViewValue),
    searchField,
    setSearchField: resetPage(setSearchFieldValue),
    search,
    setSearch: resetPage(setSearchValue),
    /** The project the list shows; the top bar's when one is chosen there. */
    projectId,
    /** False when the top bar has chosen the project. */
    projectFilterEnabled: scopeProjectId === null,
    setProjectId: resetPage(setProjectIdValue),
    /** The status the list shows: "Needs review"'s, or the filter's. */
    statusId,
    /** False while "Needs review" is shown. */
    statusFilterEnabled: view === "all",
    setStatusId: resetPage(setStatusIdValue),
    sourceId,
    setSourceId: resetPage(setSourceIdValue),
    page,
    setPage,
    requests,
    refresh,
    projects,
    selectedId,
    select,
    detail,
    selectedDetail,
    approve,
    rejecting,
    rejectProblem,
    openReject,
    closeReject,
    submitReject,
    actionPending: action.pending,
    actionFailure: action.failure,
    addOpen,
    setAddOpen,
  };
}
