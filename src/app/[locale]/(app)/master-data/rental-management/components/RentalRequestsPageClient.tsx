"use client";

import { useCallback } from "react";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import Pagination from "@/src/components/Pagination";
import type { WalkInListItem } from "@/src/services/rentals";
import RentalTabs from "../_shared/components/RentalTabs";
import { useRentalRequestsPage } from "../hooks/useRentalRequestsPage";
import AddRentalModal from "./AddRentalModal";
import RejectRequestDialog from "./RejectRequestDialog";
import RentalRequestReview from "./RentalRequestReview";
import RentalRequestsTable from "./RentalRequestsTable";
import RentalToolbar, { REQUESTS_PANEL_ID, requestsTabId } from "./RentalToolbar";

type Props = {
  /** Where the browser calls the API, or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
};

export default function RentalRequestsPageClient({ apiBaseUrl, portalBaseUrl }: Props) {
  const screen = useRentalRequestsPage({ apiBaseUrl, portalBaseUrl });
  const { requests, selectedId, rejecting, select, setAddOpen } = screen;
  const projectsUnavailable = screen.projects.failure !== null;

  const review = useCallback((request: WalkInListItem) => select(request.id), [select]);
  // Escape on the reject dialog closes the dialog, not the drawer under it.
  const closeReview = useCallback(() => {
    if (!rejecting) select(null);
  }, [rejecting, select]);
  const closeAdd = useCallback(() => setAddOpen(false), [setAddOpen]);

  return (
    <>
      <RentalTabs />
      <RentalToolbar
        view={screen.view}
        onViewChange={screen.setView}
        searchField={screen.searchField}
        onSearchFieldChange={screen.setSearchField}
        search={screen.search}
        onSearch={screen.setSearch}
        projectId={screen.projectId}
        onProjectChange={screen.setProjectId}
        projectFilterEnabled={screen.projectFilterEnabled}
        projects={screen.projects.data}
        projectsUnavailable={projectsUnavailable}
        statusId={screen.statusId}
        statusFilterEnabled={screen.statusFilterEnabled}
        onStatusChange={screen.setStatusId}
        sourceId={screen.sourceId}
        onSourceChange={screen.setSourceId}
        onRefresh={screen.refresh}
        refreshing={requests.loading}
        onAdd={() => setAddOpen(true)}
      />
      <div
        id={REQUESTS_PANEL_ID}
        role="tabpanel"
        aria-labelledby={requestsTabId(screen.view)}
        className="flex flex-col gap-3 px-5"
      >
        {requests.failure && <ApiFailureNotice failure={requests.failure} onRetry={requests.reload} />}
        <div aria-busy={requests.loading}>
          <RentalRequestsTable items={requests.data?.items ?? []} loading={requests.loading} onReview={review} />
        </div>
        {requests.data && (
          <Pagination
            page={screen.page}
            totalPages={requests.data.totalPages}
            totalCount={requests.data.totalCount}
            onPageChange={screen.setPage}
            disabled={requests.loading}
          />
        )}
      </div>

      {selectedId !== null && (
        <RentalRequestReview
          mode="requests"
          requestId={selectedId}
          detail={screen.selectedDetail}
          loading={screen.detail.loading}
          failure={screen.detail.failure}
          onRetry={screen.detail.reload}
          pending={screen.actionPending}
          actionFailure={rejecting ? null : screen.actionFailure}
          onApprove={(target) => void screen.approve(target)}
          onReject={screen.openReject}
          onClose={closeReview}
        />
      )}

      {rejecting && (
        <RejectRequestDialog
          key={rejecting.id}
          target={rejecting}
          problem={screen.rejectProblem}
          pending={screen.actionPending}
          failure={screen.actionFailure}
          onSubmit={(reason) => void screen.submitReject(reason)}
          onClose={screen.closeReject}
        />
      )}

      {screen.addOpen && (
        <AddRentalModal
          apiBaseUrl={apiBaseUrl}
          portalBaseUrl={portalBaseUrl}
          projects={screen.projects.data}
          projectsUnavailable={projectsUnavailable}
          initialProjectId={screen.projectId}
          onClose={closeAdd}
        />
      )}
    </>
  );
}
