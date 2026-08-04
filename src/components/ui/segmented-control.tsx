import { cn } from "@/lib/utils";

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  disabled,
  ariaLabel,
  role = "group",
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  disabled?: boolean;
  ariaLabel: string;
  role?: "group" | "tablist";
}) {
  return (
    <div
      className="flex rounded-full bg-secondary p-1"
      role={role}
      aria-label={ariaLabel}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role={role === "tablist" ? "tab" : undefined}
          aria-selected={role === "tablist" ? value === opt.value : undefined}
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
          disabled={disabled}
          className={cn(
            "flex-1 rounded-full py-2 text-sm font-semibold transition-colors disabled:opacity-70",
            value === opt.value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
