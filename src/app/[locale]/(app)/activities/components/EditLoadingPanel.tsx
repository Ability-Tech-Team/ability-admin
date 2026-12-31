"use client";

import { useTranslations } from "next-intl";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import DetailPanel from "@/src/components/DetailPanel";
import type { ApiFailure } from "@/src/lib/apiFailure";

type Props = {
  title: string;
  /** The edit panel's own Tailwind width. */
  width: string;
  /** Why the record couldn't be loaded; null while it loads. */
  failure: ApiFailure | null;
  onRetry: () => void;
  onClose: () => void;
};

/** A category's or place's edit panel until its details have loaded. */
export default function EditLoadingPanel({ title, width, failure, onRetry, onClose }: Props) {
  const t = useTranslations("Activities");

  return (
    <DetailPanel title={title} onClose={onClose} closeLabel={t("form.close")} width={width}>
      <div className="px-5 py-4">
        {failure ? (
          <ApiFailureNotice failure={failure} onRetry={onRetry} />
        ) : (
          <p role="status" className="py-10 text-center text-[12px] text-gray-400">
            {t("loading")}
          </p>
        )}
      </div>
    </DetailPanel>
  );
}
