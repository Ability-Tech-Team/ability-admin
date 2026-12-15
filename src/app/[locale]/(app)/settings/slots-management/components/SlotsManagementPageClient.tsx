"use client";

import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import SelectWrapper from "@/src/components/SelectWrapper";
import { useSlotsManagementPage } from "../hooks/useSlotsManagementPage";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  labels: {
    slotConfig: string;
    slotConfigDesc: string;
    department: string;
    assignedService: string;
    duration: string;
    slotInterval: string;
    requiredManpower: string;
    availableEmployees: string;
    shiftStart: string;
    shiftEnd: string;
    breakStart: string;
    breakEnd: string;
    buffer: string;
    maxBookings: string;
    saveConfig: string;
    availabilityCalendar: string;
    chooseDepartment: string;
    chooseService: string;
    loading: string;
    noServices: string;
    noSlots: string;
    calendarUnavailable: string;
    notAvailableYet: string;
  };
};

/**
 * Settings → Slots Management: a service's booking slots as Ability CRM keeps them (its slot
 * window, slot length and bookings per slot), shown read-only. The fields this screen has but the
 * API doesn't keep, the save and the calendar stay disabled until the API offers them.
 */
export default function SlotsManagementPageClient({ apiBaseUrl, portalBaseUrl, labels }: Props) {
  const page = useSlotsManagementPage({ apiBaseUrl, portalBaseUrl });
  const { lookups, departments, department, services, service } = page;
  const slots = service?.slots ?? null;

  const departmentPlaceholder = departments ? labels.chooseDepartment : labels.loading;
  let servicePlaceholder = labels.chooseService;
  if (!department) servicePlaceholder = labels.chooseDepartment;
  else if (!services.data) servicePlaceholder = labels.loading;
  else if (services.data.length === 0) servicePlaceholder = labels.noServices;

  const shown = (value: number | string | null | undefined) => (value === null || value === undefined ? "" : String(value));

  return (
    <div className="mx-5 flex gap-5 pb-8">
      {/* Left: Slot Configuration */}
      <div className="w-[420px] shrink-0 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="text-[14px] font-bold text-gray-900">{labels.slotConfig}</h2>
        <p className="mb-4 text-[11px] text-gray-400">{labels.slotConfigDesc}</p>

        <div className="flex flex-col gap-3">
          {lookups.failure && <ApiFailureNotice failure={lookups.failure} onRetry={lookups.reload} />}
          {services.failure && <ApiFailureNotice failure={services.failure} onRetry={services.reload} />}

          <Field label={labels.department}>
            <SelectWrapper>
              <select
                value={department?.id ?? ""}
                onChange={(e) => page.chooseDepartment(e.target.value ? Number(e.target.value) : null)}
                disabled={!departments}
                className={selectClass}
              >
                <option value="">{departmentPlaceholder}</option>
                {departments?.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </SelectWrapper>
          </Field>

          <Field label={labels.assignedService}>
            <SelectWrapper>
              <select
                value={service?.id ?? ""}
                onChange={(e) => page.chooseService(e.target.value ? Number(e.target.value) : null)}
                disabled={!services.data || services.data.length === 0}
                className={selectClass}
              >
                <option value="">{servicePlaceholder}</option>
                {services.data?.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </SelectWrapper>
          </Field>

          {service && !slots && (
            <p className="text-[11px] text-amber-700" role="status">
              {labels.noSlots}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label={labels.duration}>
              <ReadOnly value={shown(slots?.minutes)} title={labels.notAvailableYet} />
            </Field>
            <Field label={labels.slotInterval}>
              <ReadOnly value="" title={labels.notAvailableYet} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={labels.requiredManpower}>
              <ReadOnly value="" title={labels.notAvailableYet} />
            </Field>
            <Field label={labels.availableEmployees}>
              <ReadOnly value="" title={labels.notAvailableYet} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={labels.shiftStart}>
              <ReadOnly value={shown(slots?.from)} title={labels.notAvailableYet} clock />
            </Field>
            <Field label={labels.shiftEnd}>
              <ReadOnly value={shown(slots?.to)} title={labels.notAvailableYet} clock />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={labels.breakStart}>
              <ReadOnly value="" title={labels.notAvailableYet} clock />
            </Field>
            <Field label={labels.breakEnd}>
              <ReadOnly value="" title={labels.notAvailableYet} clock />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={labels.buffer}>
              <ReadOnly value="" title={labels.notAvailableYet} />
            </Field>
            <Field label={labels.maxBookings}>
              <ReadOnly value={shown(slots?.concurrent)} title={labels.notAvailableYet} />
            </Field>
          </div>

          <button
            type="button"
            disabled
            title={labels.notAvailableYet}
            className="mt-2 w-full rounded-lg bg-blue-600 py-2.5 text-[12px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
          >
            {labels.saveConfig}
          </button>
        </div>
      </div>

      {/* Right: Availability Calendar */}
      <div className="min-w-0 flex-1 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-1 flex items-start justify-between">
          <div>
            <h2 className="text-[14px] font-bold text-gray-900">{labels.availabilityCalendar}</h2>
            {service && department && (
              <p className="text-[11px] text-gray-400">
                {service.name} · {department.name}
              </p>
            )}
          </div>
          <input
            type="date"
            disabled
            title={labels.notAvailableYet}
            aria-label={labels.availabilityCalendar}
            className="h-9 rounded-lg border border-gray-200 bg-gray-50 px-3 text-[12px] text-gray-500 outline-none disabled:cursor-not-allowed"
          />
        </div>
        <p className="mt-6 rounded-lg border border-dashed border-gray-200 px-4 py-10 text-center text-[12px] text-gray-500">
          {labels.calendarUnavailable}
        </p>
      </div>
    </div>
  );
}

const inputClass =
  "h-9 w-full rounded-lg border border-gray-200 bg-white px-3 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:bg-gray-50 disabled:text-gray-600 disabled:cursor-not-allowed transition-colors";

const selectClass =
  "h-9 w-full appearance-none rounded-lg border border-gray-200 bg-white ps-3 pe-10 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:bg-gray-50 disabled:text-gray-500 transition-colors";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-gray-500">{label}</span>
      {children}
    </label>
  );
}

/** A value the API keeps but this app can't change yet, or a field the API doesn't keep. */
function ReadOnly({ value, title, clock = false }: { value: string; title: string; clock?: boolean }) {
  return (
    <div className="relative">
      <input type="text" value={value} readOnly disabled title={title} className={inputClass + (clock ? " pe-8" : "")} />
      {clock && (
        <svg
          className="pointer-events-none absolute end-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
        </svg>
      )}
    </div>
  );
}
