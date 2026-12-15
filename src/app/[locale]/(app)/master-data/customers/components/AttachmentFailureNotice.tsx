"use client";

import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import type { ApiFailure } from "@/src/lib/apiFailure";

type Props = {
  failure: ApiFailure;
  /** How to try again: from the Edit form, or by saving the open form again. */
  retry: "edit" | "save";
  className?: string;
};

/** A customer saved without the file chosen for them, and why the upload failed. */
export default function AttachmentFailureNotice({ failure, retry, className = "" }: Props) {
  const tc = useTranslations("CustomersScreen");

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <p className="text-[11px] text-amber-800">
        {tc("attachmentNotUploaded")} {retry === "edit" ? tc("attachmentRetryInEdit") : tc("attachmentRetrySave")}
      </p>
      <ApiFailureNotice failure={failure} />
    </div>
  );
}
