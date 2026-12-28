"use client";

import { useCallback, useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import {
  FACE_ID_REVIEW_STATUS,
  fetchWalkInRequest,
  fetchWalkInRequests,
  setPhotoVerification,
  type RentalPerson,
  type WalkInFilter,
  type WalkInListItem,
} from "@/src/services/rentals";
import { RENTAL_REQUESTS_PAGE_SIZE } from "../../hooks/useRentalRequestsPage";

type Options = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
};

/** The request under review, with its own project, which its detail is read in. */
type Selected = { id: number; projectId: number };

/** The verification being sent, or the last one sent: whose card shows its progress and failure. */
export type PhotoVerificationAction = { personId: number; verified: boolean };

/**
 * The Face ID review queue: the Rental Requests list (`GET /rentals/walk-in-requests`) of the top
 * bar's project, or every project, with `rental_status=2` (`FACE_ID_REVIEW_STATUS`), a page at a
 * time; the selected request's review with its photos
 * (`GET /rentals/walk-in-requests/:id?project_id=<its project>`); and marking each person's photos
 * verified or taking the mark back (`POST /rentals/walk-in-requests/:id/photo-verification`).
 */
export function useFaceIdReviewPage({ apiBaseUrl, portalBaseUrl }: Options) {
  const projectId = useScopeProjectId();
  const [page, setPage] = useState(1);

  const filter: WalkInFilter = {
    searchField: "customer_name",
    search: "",
    projectId,
    statusId: FACE_ID_REVIEW_STATUS,
    sourceId: null,
  };

  const requests = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: JSON.stringify({ filter, page }),
    load: ({ apiBaseUrl: base, locale }) =>
      fetchWalkInRequests(base, filter, page, RENTAL_REQUESTS_PAGE_SIZE, locale),
  });

  const [selected, setSelected] = useState<Selected | null>(null);

  const detail = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    enabled: selected !== null,
    key: `face-id-review-${selected?.id ?? ""}-${selected?.projectId ?? ""}`,
    load: ({ apiBaseUrl: base, locale }) =>
      selected !== null
        ? fetchWalkInRequest(base, selected.id, selected.projectId, locale)
        : Promise.reject(new Error("Nothing selected")),
  });

  // The query keeps its last answer while another request loads: only the selected one shows.
  const selectedDetail = detail.data && selected && detail.data.id === selected.id ? detail.data : null;

  // ---- Photo verification ----

  const action = useApiMutation({ apiBaseUrl, portalBaseUrl });
  const [lastAction, setLastAction] = useState<PhotoVerificationAction | null>(null);

  /**
   * Verifies one person's photos, or takes the mark back, in the request's own project; then the
   * list and the review load again. Resolves true when the API accepted it.
   */
  const verify = useCallback(
    async (person: RentalPerson, verified: boolean): Promise<boolean> => {
      if (!selectedDetail || action.pending) return false;
      const projectId = selectedDetail.projectId;
      setLastAction({ personId: person.id, verified });
      const done = await action.run(async ({ apiBaseUrl: base, locale }) => {
        await setPhotoVerification(base, person.id, projectId, verified, locale);
        return true;
      });
      if (!done) return false;
      requests.reload();
      detail.reload();
      return true;
    },
    [selectedDetail, action, requests, detail],
  );

  /** Opens a request's review, or closes it with null; an earlier verification's failure is cleared. */
  const select = useCallback(
    (request: WalkInListItem | null) => {
      setSelected(request ? { id: request.id, projectId: request.projectId } : null);
      setLastAction(null);
      action.reset();
    },
    [action],
  );

  return {
    page,
    setPage,
    requests,
    selectedId: selected?.id ?? null,
    select,
    detail,
    selectedDetail,
    verify,
    verifyPending: action.pending,
    verifyFailure: action.failure,
    lastAction,
  };
}
