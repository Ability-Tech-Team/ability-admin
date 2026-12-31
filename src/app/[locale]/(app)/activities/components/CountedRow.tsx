type Props = {
  label: string;
  count: number;
  max: number;
  action: string;
  onAction?: () => void;
  disabled: boolean;
  title?: string;
};

/** "Photos · 3/20" with its add button. */
export default function CountedRow({ label, count, max, action, onAction, disabled, title }: Props) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12px] font-medium text-gray-700">
        {label} · <bdi dir="ltr">{`${count}/${max}`}</bdi>
      </span>
      <button
        type="button"
        onClick={onAction}
        disabled={disabled}
        title={title}
        className="h-9 rounded-lg border border-blue-500 px-3 text-[12px] font-medium text-blue-600 hover:bg-blue-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
      >
        {action}
      </button>
    </div>
  );
}
