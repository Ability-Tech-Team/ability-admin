type Props = {
  columns: readonly { key: string; label: string }[];
  /** Shown instead of rows; null when there are rows. */
  emptyText: string | null;
  /** Dims the rows while newer ones load. */
  loading?: boolean;
  children: React.ReactNode;
};

/** The frame both tables share: the headings, and one line when there is nothing to list. */
export default function ActivitiesTable({ columns, emptyText, loading = false, children }: Props) {
  return (
    <div className="mx-5 overflow-x-auto rounded-xl border border-gray-100 bg-white shadow-sm">
      <table className="w-full min-w-[720px] text-start" aria-busy={loading}>
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/60">
            {columns.map(({ key, label }) => (
              <th
                key={key}
                scope="col"
                className="px-4 py-2.5 text-start text-[10px] font-semibold uppercase tracking-wider text-gray-400"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={loading && emptyText === null ? "opacity-60" : undefined}>
          {emptyText !== null && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-[12px] text-gray-400">
                {emptyText}
              </td>
            </tr>
          )}
          {children}
        </tbody>
      </table>
    </div>
  );
}

export const rowClass = "border-b border-gray-50 last:border-b-0 hover:bg-gray-50/40 transition-colors";
