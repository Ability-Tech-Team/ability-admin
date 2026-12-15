"use client";

import { useCallback, useState } from "react";
import { useScopeProjectId } from "@/src/components/ProjectScope";
import { useApiDownload } from "@/src/hooks/useApiDownload";
import { useApiMutation } from "@/src/hooks/useApiMutation";
import { useApiQuery } from "@/src/hooks/useApiQuery";
import { useProjectOptions } from "@/src/hooks/useProjectOptions";
import { useDebouncedValue } from "@/src/hooks/useDebouncedValue";
import {
  createCustomer,
  customerProjectId,
  customersSheetRequest,
  deleteCustomer,
  fetchCustomer,
  fetchCustomers,
  updateCustomer,
  uploadCustomerAttachment,
} from "@/src/services/customers";
import type { Customer, CustomerFilters, CustomerFormValues, CustomerSearchField } from "../types";
import { buildCreateCustomerBody, buildUpdateCustomerBody, singleChoice } from "../utils";

type Options = {
  /** Where the browser calls the API (`browserApiBaseUrl`), or null when the sign-in names none this app trusts. */
  apiBaseUrl: string | null;
  /** Ability Portal, for signing in again when the session has ended. */
  portalBaseUrl: string | null;
};

const toId = (value: string | null) => (value === null ? null : Number(value));

/**
 * The projects the customer screens filter and save with. `forbidden` is true when the user may
 * not list projects and the sign-in names none, and the screens leave the choice out.
 */
export function useCustomerProjects({ apiBaseUrl, portalBaseUrl }: Options) {
  const query = useProjectOptions({ apiBaseUrl, portalBaseUrl, activeOnly: true });
  return {
    options: query.data,
    ownProject: query.ownProject,
    loading: query.loading,
    forbidden: query.failure?.reason === "forbidden",
    failure: query.failure,
    reload: query.reload,
  };
}

/** One customer with their projects and files, while `customerId` is set. */
export function useCustomerDetail({ apiBaseUrl, portalBaseUrl }: Options, customerId: number | null) {
  return useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `customer|${customerId}`,
    enabled: customerId !== null,
    load: ({ apiBaseUrl, locale }) => fetchCustomer(apiBaseUrl, customerId as number, locale),
  });
}

/**
 * The customers list: the search and filters (applied by the API, the search box debounced),
 * the page, and the saves (status switch, add, edit, delete), each of which reloads the list.
 */
export function useCustomersPage(options: Options) {
  const { apiBaseUrl, portalBaseUrl } = options;
  const exporting = useApiDownload({ apiBaseUrl, portalBaseUrl });
  const scopeProjectId = useScopeProjectId();
  const [search, setSearchValue] = useState("");
  const [searchField, setSearchFieldValue] = useState<CustomerSearchField>("name");
  const [projectChoice, setProjectChoice] = useState<ReadonlySet<string>>(new Set());
  const [ownershipChoice, setOwnershipChoice] = useState<ReadonlySet<string>>(new Set());
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search);
  const filters: CustomerFilters = {
    search: debouncedSearch,
    searchField,
    projectId: scopeProjectId ?? toId(singleChoice(projectChoice)),
    ownershipId: toId(singleChoice(ownershipChoice)),
  };
  const filtersKey = JSON.stringify(filters);

  const list = useApiQuery({
    apiBaseUrl,
    portalBaseUrl,
    key: `customers|${filtersKey}|${page}`,
    load: ({ apiBaseUrl, locale }) => fetchCustomers(apiBaseUrl, filters, page, locale),
  });

  const projects = useCustomerProjects(options);

  // A new filter starts again from the first page.
  const setSearch = useCallback((value: string) => {
    setSearchValue(value);
    setPage(1);
  }, []);
  const setSearchField = useCallback((value: CustomerSearchField) => {
    setSearchFieldValue(value);
    setPage(1);
  }, []);
  const setProjects = useCallback((value: ReadonlySet<string>) => {
    setProjectChoice(value);
    setPage(1);
  }, []);
  const setOwnerships = useCallback((value: ReadonlySet<string>) => {
    setOwnershipChoice(value);
    setPage(1);
  }, []);

  const rowAction = useApiMutation(options);
  const formAction = useApiMutation(options);
  // The form's file goes up after the customer is saved, so its failure is kept apart: saving
  // again must not create the customer twice.
  const attachmentAction = useApiMutation(options);
  const deleteAction = useApiMutation(options);
  const { reload } = list;
  const { run: runRow } = rowAction;
  const { run: runForm } = formAction;
  const { run: runAttachment, reset: resetAttachment } = attachmentAction;
  const { run: runDelete } = deleteAction;

  /** Resolves true once the file is up. */
  const attach = useCallback(
    async (customerId: number, projectId: number, values: CustomerFormValues, file: File) => {
      const uploaded = await runAttachment(({ apiBaseUrl, locale }) =>
        uploadCustomerAttachment(
          apiBaseUrl,
          { customerId, projectId, customerName: values.name.trim(), idNumber: values.idNumber.trim(), file },
          locale,
        ),
      );
      return uploaded !== undefined;
    },
    [runAttachment],
  );

  // An edit names one of the customer's projects: the list's, or else their first.
  const listProjectId = filters.projectId;

  /** The row's status switch. */
  const setActive = useCallback(
    async (customer: Customer, active: boolean) => {
      const done = await runRow(async ({ apiBaseUrl, locale }) => {
        const projectId = await customerProjectId(apiBaseUrl, customer.id, listProjectId, locale);
        await updateCustomer(apiBaseUrl, customer.id, projectId, { is_active: active ? 1 : 0 }, locale);
        return true;
      });
      if (done) reload();
    },
    [runRow, reload, listProjectId],
  );

  /**
   * Saves the new customer, then uploads the chosen file to them. Resolves true once the customer
   * is saved, even when the file then fails (`attachmentAction.failure`): the form must not save
   * them again. It stays open with `formAction.failure` when the customer isn't saved.
   */
  const create = useCallback(
    async (values: CustomerFormValues, attachment: File | null) => {
      resetAttachment();
      const customerId = await runForm(({ apiBaseUrl, locale }) =>
        createCustomer(apiBaseUrl, buildCreateCustomerBody(values), locale),
      );
      if (customerId === undefined) return false;
      if (attachment) await attach(customerId, Number(values.projectId), values, attachment);
      reload();
      return true;
    },
    [runForm, resetAttachment, attach, reload],
  );

  /**
   * Saves the changes, then uploads the chosen file. Resolves true once both are done; saving
   * again after a failed upload sends the same changes and retries the file.
   */
  const update = useCallback(
    async (customer: Customer, values: CustomerFormValues, attachment: File | null) => {
      const body = buildUpdateCustomerBody(customer, values);
      const changed = Object.keys(body).length > 0;
      if (!changed && !attachment) return true;
      resetAttachment();
      const projectId = await runForm(async ({ apiBaseUrl, locale }) => {
        const own = await customerProjectId(apiBaseUrl, customer.id, listProjectId, locale);
        if (changed) await updateCustomer(apiBaseUrl, customer.id, own, body, locale);
        return own;
      });
      if (projectId === undefined) return false;
      const attached = attachment ? await attach(customer.id, projectId, values, attachment) : true;
      reload();
      return attached;
    },
    [runForm, resetAttachment, attach, reload, listProjectId],
  );

  /**
   * Removes the customer from one project. Resolves with whether the customer itself was
   * deleted (their last project), or undefined when the API refused.
   */
  const remove = useCallback(
    async (customerId: number, projectId: number) => {
      const deleted = await runDelete(({ apiBaseUrl, locale }) =>
        deleteCustomer(apiBaseUrl, customerId, projectId, locale),
      );
      if (deleted !== undefined) reload();
      return deleted;
    },
    [runDelete, reload],
  );

  return {
    search,
    setSearch,
    searchField,
    setSearchField,
    setProjects,
    setOwnerships,
    /** A filter with several ticked is ignored: the API takes one value. */
    severalTicked: projectChoice.size > 1 || ownershipChoice.size > 1,
    page,
    setPage,
    list,
    projects,
    exportSheet: () => exporting.download(customersSheetRequest(filters)),
    exporting,
    setActive,
    rowAction,
    create,
    update,
    formAction,
    attachmentAction,
    remove,
    deleteAction,
  };
}
