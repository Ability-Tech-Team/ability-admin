import ToggleSwitch from "@/src/components/ToggleSwitch";

type Props = {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
};

export default function LabelledSwitch({ checked, onChange, label }: Props) {
  return (
    <span className="flex items-center gap-2">
      <ToggleSwitch checked={checked} onChange={onChange} label={label} />
      <span aria-hidden="true" className="text-[12px] text-gray-600">
        {label}
      </span>
    </span>
  );
}
