"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import DetailPanel from "@/src/components/DetailPanel";
import type { ApiFailure } from "@/src/lib/apiFailure";
import {
  walkInActions,
  type RentalAttachment,
  type RentalPerson,
  type WalkInDetail,
} from "@/src/services/rentals";
import type { RentalActionTarget } from "../types";
import { isPreviewableImage, personDocuments, unassignedAttachments, type PersonDocuments } from "../utils";
import PhotoVerificationBadge from "./PhotoVerificationBadge";
import StatusBadge from "./StatusBadge";

type Common = {
  /** The selected request's id, shown while it loads. */
  requestId: number;
  detail: WalkInDetail | null;
  loading: boolean;
  failure: ApiFailure | null;
  onRetry: () => void;
  onClose: () => void;
};

/** Rental Requests approves and rejects open requests. */
type RequestActions = {
  mode: "requests";
  /** True while an approval or rejection is being sent. */
  pending: boolean;
  /** Why the last approval failed (a rejection's failure shows in its dialog). */
  actionFailure: ApiFailure | null;
  onApprove: (target: RentalActionTarget) => void;
  onReject: (target: RentalActionTarget) => void;
};

/**
 * The Face ID review queue approves or rejects each person's photos in their own card
 * (`POST /rentals/walk-in-requests/:id/photo-verification`).
 */
export type PhotoVerification = {
  /** True while a verification is being sent. */
  pending: boolean;
  /** Why the last verification failed; it shows in that person's card. */
  failure: ApiFailure | null;
  /** The verification being sent, or the last one sent. */
  lastAction: { personId: number; verified: boolean } | null;
  onVerify: (person: RentalPerson, verified: boolean) => void;
};

type FaceReviewActions = { mode: "faceReview"; verification: PhotoVerification };

type Props = Common & (RequestActions | FaceReviewActions);

export default function RentalRequestReview(props: Props) {
  const t = useTranslations("RentalsScreen.review");
  const { detail, requestId } = props;
  const open = detail ? walkInActions(detail.statusId).accept : false;
  const titleKey = props.mode === "faceReview" ? "titleFaceReview" : open ? "titleReview" : "title";
  const title = `${t(titleKey)} · ${requestId}`;

  return (
    <DetailPanel title={title} onClose={props.onClose} width="w-[760px] max-w-full" closeLabel={t("close")}>
      <div className="flex flex-col gap-5 p-5">
        {props.failure && <ApiFailureNotice failure={props.failure} onRetry={props.onRetry} />}
        {!detail && props.loading && <p className="text-[12px] text-gray-400">{t("loading")}</p>}
        {detail && <ReviewBody {...props} detail={detail} open={open} />}
      </div>
    </DetailPanel>
  );
}

function ReviewBody(props: Props & { detail: WalkInDetail; open: boolean }) {
  const { detail, open } = props;
  const t = useTranslations("RentalsScreen.review");
  const people = [detail.tenant, ...detail.relatives];
  const documents = people.map((person) => personDocuments(person, detail.attachments));
  const unassigned = unassignedAttachments(people, detail.attachments);
  const target: RentalActionTarget = {
    id: detail.id,
    projectId: detail.projectId,
    tenantName: detail.tenant.name,
    unitNumber: detail.unitNumber,
  };
  const period =
    detail.startDate || detail.endDate ? `${detail.startDate ?? "—"} – ${detail.endDate ?? "—"}` : null;

  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-gray-900">{t("requestDetails")}</h3>
          <StatusBadge statusId={detail.statusId} statusName={detail.statusName} />
        </div>
        <DetailGrid
          details={[
            { label: t("unit"), value: [detail.projectName, detail.unitNumber].filter(Boolean).join(" – ") || null },
            { label: t("dates"), value: period },
            { label: t("source"), value: detail.sourceName },
            {
              label: t("delegate"),
              value: detail.delegate
                ? [detail.delegate.name, detail.delegate.phoneNumber].filter(Boolean).join(" · ") || null
                : null,
              hideEmpty: true,
            },
            { label: t("rentalCompany"), value: detail.rentalCompanyName, hideEmpty: true },
            { label: t("rejectReason"), value: detail.rejectReason, hideEmpty: true },
            { label: t("notes"), value: detail.notes, hideEmpty: true },
          ]}
        />
      </section>

      <TenantsSection
        key={detail.id}
        people={people}
        documents={documents}
        verification={props.mode === "faceReview" ? props.verification : null}
      />

      <VehiclesSection people={people} documents={documents} />

      {unassigned.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-[13px] font-semibold text-gray-900">{t("otherAttachments")}</h3>
          <AttachmentList attachments={unassigned} />
        </section>
      )}

      {props.mode === "requests" && open && (
        <div className="flex flex-col gap-3 border-t border-gray-100 pt-4">
          {props.actionFailure && <ApiFailureNotice failure={props.actionFailure} />}
          <ReviewActions
            pending={props.pending}
            reject={{ onClick: () => props.onReject(target) }}
            approve={{ onClick: () => props.onApprove(target), sending: props.pending }}
          />
        </div>
      )}
    </>
  );
}

type ActionButton = {
  onClick: () => void;
  /** Why it is disabled, shown as its title; none when it can be used. */
  disabledReason?: string | null;
  /** A fuller name for screen readers, e.g. whose photos it approves. */
  ariaLabel?: string;
  /** Shows "Sending…" while this action is the one in flight. */
  sending?: boolean;
};

/** Reject and Approve; both wait while something is being sent. */
function ReviewActions({ pending, reject, approve }: { pending: boolean; reject: ActionButton; approve: ActionButton }) {
  const t = useTranslations("RentalsScreen.review");
  const button = (action: ActionButton, label: string, colours: string) => (
    <button
      type="button"
      disabled={pending || Boolean(action.disabledReason)}
      title={action.disabledReason ?? undefined}
      aria-label={action.ariaLabel}
      onClick={action.onClick}
      className={`rounded-lg px-4 py-2 text-[12px] font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${colours}`}
    >
      {action.sending ? t("sending") : label}
    </button>
  );
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {button(reject, t("reject"), "bg-red-500 hover:bg-red-600 disabled:hover:bg-red-500")}
      {button(approve, t("approve"), "bg-blue-600 hover:bg-blue-700 disabled:hover:bg-blue-600")}
    </div>
  );
}

type Detail = { label: string; value: string | null; hideEmpty?: boolean };

function DetailGrid({ details }: { details: Detail[] }) {
  const t = useTranslations("RentalsScreen.review");
  const shown = details.filter((detail) => detail.value || !detail.hideEmpty);
  return (
    <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {shown.map(({ label, value }) => (
        <div key={label} className="min-w-0 rounded-lg bg-gray-50 p-3">
          <dt className="text-[11px] text-gray-500">{label}</dt>
          <dd dir="auto" className="mt-1 break-words text-[12px] font-medium text-gray-900">
            {value || t("notProvided")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The files a person sent, counted as the tenant selector shows them. */
function fileCount(documents: PersonDocuments): number {
  return (
    documents.identity.filter((slot) => slot.file).length +
    (documents.face ? 1 : 0) +
    documents.vehicles.reduce((sum, files) => sum + files.length, 0) +
    documents.other.length
  );
}

function TenantsSection({
  people,
  documents,
  verification,
}: {
  people: RentalPerson[];
  documents: PersonDocuments[];
  verification: PhotoVerification | null;
}) {
  const t = useTranslations("RentalsScreen.review");
  const [chosen, setActive] = useState(0);
  // A reload can bring fewer people back.
  const active = Math.min(chosen, people.length - 1);
  const multiple = people.length > 1;
  const role = (index: number) => t(index === 0 ? "primaryTenant" : "additionalTenant");

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[13px] font-semibold text-gray-900">{t("tenants", { count: people.length })}</h3>
        {multiple && <p className="text-[11px] text-gray-500">{t("selectTenantHint")}</p>}
      </div>
      <div className={multiple ? "grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]" : ""}>
        {multiple && (
          <div
            role="group"
            aria-label={t("selectTenant")}
            className="grid min-w-0 gap-1 rounded-xl border border-gray-200 bg-gray-50 p-2 sm:grid-cols-2 md:grid-cols-1"
          >
            {people.map((person, index) => (
              <button
                key={person.id}
                type="button"
                aria-pressed={index === active}
                aria-controls="rental-request-tenant"
                onClick={() => setActive(index)}
                className={`flex min-w-0 items-start gap-2 rounded-lg border p-2 text-start transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  index === active
                    ? "border-blue-300 bg-blue-50 text-blue-900"
                    : "border-transparent text-gray-800 hover:border-gray-300 hover:bg-white"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${
                    index === active ? "bg-blue-700 text-white" : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 text-[11px]">
                  <span className="block break-words font-semibold" dir="auto">
                    {person.name}
                  </span>
                  <span className="block">{role(index)}</span>
                  <span className="block text-gray-500">{t("attachmentCount", { count: fileCount(documents[index]) })}</span>
                  {verification && (
                    <span className="mt-1 block">
                      <PhotoVerificationBadge verified={person.photoVerified} />
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
        <div id="rental-request-tenant" className="min-w-0">
          <TenantCard
            person={people[active]}
            index={active}
            role={role(active)}
            documents={documents[active]}
            verification={verification}
          />
        </div>
      </div>
    </section>
  );
}

function TenantCard({
  person,
  index,
  role,
  documents,
  verification,
}: {
  person: RentalPerson;
  index: number;
  role: string;
  documents: PersonDocuments;
  verification: PhotoVerification | null;
}) {
  const t = useTranslations("RentalsScreen.review");
  const details: Detail[] = [
    { label: person.idType?.name ?? t("idNumber"), value: person.idNumber },
    { label: t("mobile"), value: person.mobileNumber },
    ...(index > 0 ? [{ label: t("relationship"), value: person.relation }] : []),
    { label: t("email"), value: person.email, hideEmpty: true },
  ];
  const identityCount = documents.identity.filter((slot) => slot.file).length;

  return (
    <article
      aria-label={t("tenantLabel", { number: index + 1, name: person.name })}
      className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white"
    >
      <header className="border-b border-gray-200 bg-gray-50 px-4 py-3">
        <p className="text-[11px] font-medium text-gray-500">{t("tenantHeading", { number: index + 1, role })}</p>
        <h4 className="break-words text-[14px] font-semibold text-gray-900" dir="auto">
          {person.name}
        </h4>
      </header>
      <div className="flex flex-col gap-4 p-4">
        <DetailGrid details={details} />

        <div className="flex flex-col gap-2">
          <h5 className="text-[12px] font-semibold text-gray-900">
            {t("identityDocuments", { count: identityCount })}
          </h5>
          <ul className="grid gap-2 sm:grid-cols-2">
            {documents.identity.map(({ slot, file }) =>
              file ? (
                <AttachmentCard key={slot} label={t(`slots.${slot}`)} attachment={file} />
              ) : (
                <li key={slot} className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3">
                  <p className="text-[11px] font-medium text-gray-900">{t(`slots.${slot}`)}</p>
                  <p className="mt-1 text-[11px] text-gray-500">{t("notProvided")}</p>
                </li>
              ),
            )}
          </ul>
        </div>

        {verification ? (
          <PhotoVerificationSection person={person} face={documents.face} verification={verification} />
        ) : (
          documents.face && (
            <div className="flex flex-col gap-2 border-t border-gray-200 pt-4">
              <h5 className="text-[12px] font-semibold text-gray-900">{t("faceId")}</h5>
              <ul className="grid gap-2 sm:grid-cols-2">
                <AttachmentCard label={t("capturedSelfie")} attachment={documents.face} />
              </ul>
            </div>
          )
        )}

        {documents.other.length > 0 && (
          <div className="flex flex-col gap-2">
            <h5 className="text-[12px] font-semibold text-gray-900">{t("supportingAttachments")}</h5>
            <AttachmentList attachments={documents.other} />
          </div>
        )}
      </div>
    </article>
  );
}

/**
 * One person's Face ID review: their face photo next to the ID photos above, whether staff have
 * verified them, and Approve (mark verified) or Reject (take the mark back). The API keeps only
 * "verified or not", so Approve waits for unverified photos and Reject for verified ones; a person
 * the API doesn't report on (an older API) can't be marked.
 */
function PhotoVerificationSection({
  person,
  face,
  verification,
}: {
  person: RentalPerson;
  face: RentalAttachment | null;
  verification: PhotoVerification;
}) {
  const t = useTranslations("RentalsScreen.review");
  const tScreen = useTranslations("RentalsScreen");
  const { lastAction } = verification;
  const mine = lastAction?.personId === person.id;
  const unknown = person.photoVerified === null ? tScreen("notAvailableYet") : null;

  return (
    <div className="flex flex-col gap-3 border-t border-gray-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-[12px] font-semibold text-gray-900">{t("faceId")}</h5>
        <PhotoVerificationBadge verified={person.photoVerified} verifiedAt={person.photoVerifiedAt} />
      </div>
      <p className="text-[11px] text-gray-500">{t("verifyHint")}</p>
      {face ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          <AttachmentCard label={t("capturedSelfie")} attachment={face} />
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-[11px] text-gray-500">
          {t("noFacePhoto")}
        </p>
      )}
      {mine && verification.failure && <ApiFailureNotice failure={verification.failure} />}
      <ReviewActions
        pending={verification.pending}
        reject={{
          onClick: () => verification.onVerify(person, false),
          disabledReason: unknown ?? (person.photoVerified ? null : t("notVerifiedYet")),
          ariaLabel: t("rejectPhotos", { name: person.name }),
          sending: verification.pending && mine && lastAction?.verified === false,
        }}
        approve={{
          onClick: () => verification.onVerify(person, true),
          disabledReason: unknown ?? (person.photoVerified ? t("alreadyVerified") : null),
          ariaLabel: t("approvePhotos", { name: person.name }),
          sending: verification.pending && mine && lastAction?.verified === true,
        }}
      />
    </div>
  );
}

function VehiclesSection({ people, documents }: { people: RentalPerson[]; documents: PersonDocuments[] }) {
  const t = useTranslations("RentalsScreen.review");
  const vehicles = people.flatMap((person, personIndex) =>
    person.vehicles.map((vehicle, vehicleIndex) => ({
      vehicle,
      owner: personIndex === 0 ? null : person.name,
      files: documents[personIndex].vehicles[vehicleIndex] ?? [],
      key: `${person.id}-${vehicleIndex}`,
    })),
  );

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-[13px] font-semibold text-gray-900">{t("vehicles")}</h3>
      {vehicles.length === 0 ? (
        <p className="text-[12px] text-gray-500">{t("noVehicles")}</p>
      ) : (
        vehicles.map(({ vehicle, owner, files, key }, index) => (
          <div key={key} className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4">
            <h4 className="text-[12px] font-semibold text-gray-900">
              {t("vehicleNumber", { number: index + 1 })}
              {owner && (
                <span className="ms-1 font-normal text-gray-500" dir="auto">
                  · {owner}
                </span>
              )}
            </h4>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ["brand", vehicle.make],
                  ["model", vehicle.model],
                  ["plateText", vehicle.plateText],
                  ["plateNumber", vehicle.plateNumber],
                ] as const
              ).map(([field, value]) => (
                <div key={field} className="min-w-0">
                  <dt className="text-[11px] text-gray-500">{t(`vehicle.${field}`)}</dt>
                  <dd dir="auto" className="break-words text-[12px] font-medium text-gray-900">
                    {value ?? "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-medium text-gray-500">{t("vehicleAttachments")}</p>
              {files.length === 0 ? (
                <p className="text-[11px] text-gray-500">{t("none")}</p>
              ) : (
                <AttachmentList attachments={files} />
              )}
            </div>
          </div>
        ))
      )}
    </section>
  );
}

function AttachmentList({ attachments }: { attachments: RentalAttachment[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {attachments.map((attachment) => (
        <AttachmentCard key={attachment.id} label={attachment.description} attachment={attachment} />
      ))}
    </ul>
  );
}

/**
 * A file as a card: an image shows inline, anything else as a link. The API's links are signed and
 * short-lived, so a file opens in a new tab, and an image whose link has expired says so.
 */
function AttachmentCard({ label, attachment }: { label: string | null; attachment: RentalAttachment }) {
  const t = useTranslations("RentalsScreen.review");
  const [failed, setFailed] = useState(false);
  const image = isPreviewableImage(attachment);
  const alt = [label, attachment.ownerName].filter(Boolean).join(" · ") || attachment.fileName;

  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5">
      {image &&
        (failed ? (
          <p className="rounded-md bg-gray-50 p-3 text-[11px] text-gray-500">{t("previewUnavailable")}</p>
        ) : (
          <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-gray-50">
            {/* Unoptimized: the signed link is shown as is, not through the image optimizer. */}
            <Image
              src={attachment.url}
              alt={alt}
              fill
              unoptimized
              sizes="(max-width: 640px) 100vw, 340px"
              className="object-contain"
              onError={() => setFailed(true)}
            />
          </div>
        ))}
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          {label && <p className="truncate text-[11px] font-semibold text-gray-900">{label}</p>}
          <p className="truncate text-[11px] text-gray-500" dir="auto">
            {attachment.fileName}
          </p>
        </div>
        <a
          href={attachment.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("openFile", { name: attachment.fileName })}
          className="shrink-0 rounded-md border border-gray-200 px-3 py-1.5 text-[11px] font-medium text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          {t("open")}
        </a>
      </div>
    </li>
  );
}
