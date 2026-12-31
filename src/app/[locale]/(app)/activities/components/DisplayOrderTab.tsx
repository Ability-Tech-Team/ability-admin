"use client";

import { useId } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import ApiFailureNotice from "@/src/components/ApiFailureNotice";
import SelectWrapper from "@/src/components/SelectWrapper";
import { useDisplayOrderTab } from "../hooks/useDisplayOrderTab";
import { nameIn } from "../utils";
import MobilePreview, { choiceClass } from "./MobilePreview";
import OrderList from "./OrderList";

const APP_TITLE = { en: "Activities", ar: "الأنشطة" } as const;

const emptyClass = "rounded-lg border border-dashed border-gray-200 px-4 py-8 text-center text-[12px] text-gray-400";

type Props = {
  apiBaseUrl: string | null;
  portalBaseUrl: string | null;
  /** The top bar's project; null (every project) has no one order to arrange. */
  projectId: number | null;
};

/** The order of the categories, and of each category's places, in the mobile app's two tabs. */
export default function DisplayOrderTab({ apiBaseUrl, portalBaseUrl, projectId }: Props) {
  const t = useTranslations("Activities");
  const locale = useLocale();
  const id = useId();
  const order = useDisplayOrderTab({ apiBaseUrl, portalBaseUrl, projectId });
  const { categories, places } = order;

  if (projectId === null) {
    return (
      <div className="px-5">
        <p className={emptyClass}>{t("order.chooseProject")}</p>
      </div>
    );
  }

  async function save() {
    if (await order.submit()) toast.success(t("order.saved"));
  }

  const listText = (items: unknown[] | null, loading: boolean, empty: string) =>
    items ? empty : loading ? t("loading") : "—";

  return (
    <div className="flex flex-col gap-4 px-5 md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5">
          {(["internal", "external"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={order.tab === tab}
              onClick={() => order.setTab(tab)}
              className={choiceClass(order.tab === tab)}
            >
              {t(`placements.${tab}`)}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-gray-500">{t("order.hint")}</p>

        <h2 className="text-[13px] font-semibold text-gray-900">{t("order.categories")}</h2>
        {order.categoriesFailure && <ApiFailureNotice failure={order.categoriesFailure} onRetry={order.reloadCategories} />}
        {categories?.length ? (
          <OrderList
            key={`categories-${order.tab}`}
            label={t("order.categories")}
            items={categories}
            onMove={order.moveCategory}
          />
        ) : (
          <p className={emptyClass}>{listText(categories, order.categoriesLoading, t("order.noCategories"))}</p>
        )}

        <div>
          <label htmlFor={`${id}-category`} className="mb-1 block text-[11px] font-medium text-gray-700">
            {t("order.placesIn")}
          </label>
          <SelectWrapper>
            <select
              id={`${id}-category`}
              value={order.categoryId ?? ""}
              onChange={(e) => order.chooseCategory(Number(e.target.value))}
              disabled={!categories?.length}
              className="h-9 w-full appearance-none rounded-lg border border-gray-200 bg-white ps-3 pe-10 text-[12px] text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {!categories?.length && <option value="">—</option>}
              {categories?.map((category) => (
                <option key={category.id} value={category.id}>
                  {nameIn(category, locale)}
                </option>
              ))}
            </select>
          </SelectWrapper>
        </div>
        {order.placesFailure && <ApiFailureNotice failure={order.placesFailure} onRetry={order.reloadPlaces} />}
        {places?.length ? (
          <OrderList
            key={`places-${order.tab}-${order.categoryId}`}
            label={t("order.placesIn")}
            items={places}
            onMove={order.movePlace}
          />
        ) : (
          <p className={emptyClass}>{listText(places, order.placesLoading, t("order.noPlaces"))}</p>
        )}

        {order.saveFailure && <ApiFailureNotice failure={order.saveFailure} onRetry={save} />}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={order.cancel}
            disabled={!order.changed || order.savePending}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[12px] font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white"
          >
            {t("form.cancel")}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!order.changed || order.savePending}
            className="rounded-lg bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {order.savePending ? t("form.saving") : t("order.save")}
          </button>
        </div>
      </div>

      <MobilePreview title={(language) => APP_TITLE[language]}>
        {(language, tab) => (
          <ul className="grid grid-cols-2 gap-1.5">
            {order.previewCategories(tab).map((category) => (
              <li key={category.id} className="min-w-0 rounded-lg bg-white p-1.5 text-center shadow-sm">
                <span aria-hidden="true" className="relative block aspect-square overflow-hidden rounded-md bg-gray-100">
                  {category.imageUrl && <Image src={category.imageUrl} alt="" fill unoptimized sizes="80px" className="object-cover" />}
                </span>
                <span className="mt-1 block truncate text-[10.5px] text-gray-900">{nameIn(category, language)}</span>
              </li>
            ))}
          </ul>
        )}
      </MobilePreview>
    </div>
  );
}
