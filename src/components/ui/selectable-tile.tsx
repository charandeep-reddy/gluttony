import { cn } from "@/lib/utils";

export function SelectableTile({
  selected,
  onToggle,
  disabled,
  title,
  meta,
  selectedLabel = "In",
  unselectedLabel = "Add",
}: {
  selected: boolean;
  onToggle: () => void;
  disabled?: boolean;
  title: string;
  meta?: string;
  selectedLabel?: string;
  unselectedLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        "tile flex w-full items-center justify-between gap-3 p-4 text-left transition-all disabled:opacity-70",
        selected && "ring-2 ring-primary/70",
      )}
    >
      <div className="min-w-0">
        <p className="font-heading font-semibold">{title}</p>
        {meta ? <p className="meta mt-1">{meta}</p> : null}
      </div>
      <span className={selected ? "chip-accent" : "chip"}>
        {selected ? selectedLabel : unselectedLabel}
      </span>
    </button>
  );
}
