import type { ServiceItem } from "@/src/services/serviceCatalog";

export type ServiceStatus = "active" | "inactive";

export type ServiceFilter = {
  search: string;
  /** Match the whole service or department name instead of part of it. */
  exact: boolean;
  /** Department ids, as the filter's values; empty for every department. */
  departmentIds: ReadonlySet<string>;
  /** Empty for every status. */
  statuses: ReadonlySet<string>;
};

/**
 * The services the filters keep. The search matches part of the name, department or description,
 * or with `exact` the whole name or department, ignoring case. A service without a known status
 * is left out once a status is picked.
 */
export function filterServices(services: ServiceItem[], filter: ServiceFilter): ServiceItem[] {
  const query = filter.search.trim().toLowerCase();
  return services.filter((service) => {
    if (filter.departmentIds.size > 0 && !filter.departmentIds.has(String(service.departmentId))) return false;
    if (filter.statuses.size > 0) {
      if (service.active === null) return false;
      if (!filter.statuses.has(service.active ? "active" : "inactive")) return false;
    }
    if (!query) return true;
    const name = service.name.toLowerCase();
    const department = (service.department ?? "").toLowerCase();
    if (filter.exact) return name === query || department === query;
    return name.includes(query) || department.includes(query) || (service.description ?? "").toLowerCase().includes(query);
  });
}

/** The departments the loaded services belong to, by name, for the Departments filter. */
export function serviceDepartmentOptions(services: ServiceItem[]): { value: string; label: string }[] {
  const departments = new Map<number, string>();
  for (const service of services) {
    if (service.departmentId !== null && !departments.has(service.departmentId)) {
      departments.set(service.departmentId, service.department ?? String(service.departmentId));
    }
  }
  return [...departments]
    .map(([id, name]) => ({ value: String(id), label: name }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

const amountFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Prices as plain numbers (`1,250.5`): the API sends no currency. */
export function formatPrice(value: number): string {
  return amountFormat.format(value);
}
