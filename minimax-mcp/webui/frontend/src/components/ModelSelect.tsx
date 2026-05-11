import type { ModelOption } from "@/lib/pricingModels";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ModelOption[];
  className?: string;
};

const baseSelect =
  "w-full rounded-md border border-[var(--color-border)] bg-[var(--color-panel-2)] px-3 py-2 text-sm";

export function ModelSelect({ label, value, onChange, options, className }: Props) {
  return (
    <div className={className}>
      <label className="block text-sm font-medium mb-2">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={baseSelect}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
