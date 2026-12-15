"use client";

type Props = {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
  /** For a switch the API can't change yet; `title` says why. */
  disabled?: boolean;
  title?: string;
};

export default function ToggleSwitch({ checked, onChange, label, disabled, title }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label ?? (checked ? "Enabled" : "Disabled")}
      disabled={disabled}
      title={title}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-blue-600" : "bg-gray-200"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow ring-0 transition-transform ${
          checked
            ? "ltr:translate-x-[18px] rtl:-translate-x-[18px]"
            : "ltr:translate-x-[2px] rtl:-translate-x-[2px]"
        }`}
      />
    </button>
  );
}
