"use client";

import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import FormField from "@/src/components/FormField";
import SelectWrapper from "@/src/components/SelectWrapper";
import type { SystemConfig, SystemConfigProblem } from "@/src/services/systemConfigs";
import { useSlaRulesPage } from "../hooks/useSlaRulesPage";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  labels: {
    title: string;
    subtitle: string;
    save: string;
    saving: string;
    saved: string;
    loading: string;
    empty: string;
    chooseProject: string;
    problems: Record<SystemConfigProblem, string>;
  };
};

const inputClass =
  "h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:border-red-400";
const selectClass =
  "h-9 w-full appearance-none rounded-lg border border-gray-200 bg-white ps-3 pe-10 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:border-red-400";

/** Keys a whole-number field never takes. */
const NOT_DIGITS = new Set(["-", "+", "e", "E", ".", ","]);

/** Settings → SLA Rules: the project's system settings, edited in one form like the CRM's. */
export default function SlaRulesPageClient({ apiBaseUrl, portalBaseUrl, labels }: Props) {
  const page = useSlaRulesPage({ apiBaseUrl, portalBaseUrl });
  const { data, loading, failure, reload } = page.settings;
  const saving = page.save.pending;

  async function handleSave() {
    if (await page.submit()) toast.success(labels.saved);
  }

  function field(config: SystemConfig) {
    const value = page.valueOf(config);
    const problem = page.problems[config.id];
    const problemId = `setting-${config.id}-problem`;
    const common = {
      id: `setting-${config.id}`,
      disabled: saving,
      "aria-invalid": problem ? true : undefined,
      "aria-describedby": problem ? problemId : undefined,
    };
    const numeric = config.kind === "integer" || config.kind === "count";

    let control: React.ReactNode;
    if (config.kind === "list") {
      control = (
        <SelectWrapper>
          <select {...common} value={value} onChange={(e) => page.change(config, e.target.value)} className={selectClass}>
            {!config.choices.includes(value) && <option value={value}>{value}</option>}
            {config.choices.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </SelectWrapper>
      );
    } else {
      control = (
        <input
          {...common}
          type={config.kind === "time" ? "time" : numeric ? "number" : "text"}
          inputMode={numeric ? "numeric" : undefined}
          min={numeric ? (config.kind === "count" ? 0 : 1) : undefined}
          step={numeric ? 1 : undefined}
          value={value}
          onKeyDown={numeric ? (e) => NOT_DIGITS.has(e.key) && e.preventDefault() : undefined}
          onChange={(e) => {
            if (numeric && e.target.value !== "" && !/^\d+$/.test(e.target.value)) return;
            page.change(config, e.target.value);
          }}
          className={inputClass}
        />
      );
    }

    return (
      <FormField key={config.id} label={config.name}>
        {control}
        {problem && (
          <p id={problemId} className="mt-0.5 text-[10px] text-red-600">
            {labels.problems[problem]}
          </p>
        )}
      </FormField>
    );
  }

  let body: React.ReactNode;
  if (page.projectId === null) {
    body = <p className="py-8 text-center text-[12px] text-gray-500">{labels.chooseProject}</p>;
  } else if (!data) {
    body = loading ? <p className="py-8 text-center text-[12px] text-gray-400" aria-live="polite">{labels.loading}</p> : null;
  } else if (data.length === 0) {
    body = <p className="py-8 text-center text-[12px] text-gray-400">{labels.empty}</p>;
  } else {
    body = <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{data.map(field)}</div>;
  }

  return (
    <div className="mx-5 pb-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
        aria-busy={loading || saving || undefined}
        className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm"
      >
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-[14px] font-bold text-gray-900">{labels.title}</h2>
          <p className="mt-0.5 text-[11px] text-gray-500">{labels.subtitle}</p>
        </div>

        <div className="flex flex-col gap-4 px-6 py-5">
          {failure && <ApiFailureNotice failure={failure} onRetry={reload} />}
          {page.save.failure && <ApiFailureNotice failure={page.save.failure} />}
          {body}
        </div>

        {data && data.length > 0 && (
          <div className="flex justify-end border-t border-gray-100 px-6 py-4">
            <button
              type="submit"
              disabled={saving || !page.dirty}
              className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
            >
              {saving ? labels.saving : labels.save}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
