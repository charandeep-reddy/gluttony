import {
  cloneElement,
  isValidElement,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/50 focus:ring-2 focus:ring-primary/20 disabled:opacity-50 aria-invalid:border-destructive/50 aria-invalid:ring-2 aria-invalid:ring-destructive/20";

const selectClass =
  "w-full appearance-none rounded-xl border border-border bg-card py-2.5 pl-3.5 pr-11 text-base outline-none transition-colors focus:border-primary/50 focus:ring-2 focus:ring-primary/20 disabled:opacity-50 aria-invalid:border-destructive/50 aria-invalid:ring-2 aria-invalid:ring-destructive/20";

const areaClass =
  "w-full resize-y rounded-xl border border-border bg-card px-3.5 py-2.5 text-base leading-7 outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/50 focus:ring-2 focus:ring-primary/20 disabled:opacity-50 aria-invalid:border-destructive/50 aria-invalid:ring-2 aria-invalid:ring-destructive/20";

function errorIdFor(label: string) {
  return `field-error-${label.replace(/\W+/g, "-").toLowerCase()}`;
}

export function Field({
  label,
  children,
  className,
  error,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  error?: string;
}) {
  const errorId = error ? errorIdFor(label) : undefined;

  const control = isValidElement(children)
    ? cloneElement(
        children as ReactElement<{
          "aria-invalid"?: boolean;
          "aria-describedby"?: string;
        }>,
        {
          "aria-invalid": error ? true : undefined,
          "aria-describedby": errorId,
        },
      )
    : children;

  return (
    <label className={cn("block space-y-2", className)}>
      <span className="meta">{label}</span>
      {control}
      {error ? <FormError message={error} id={errorId} /> : null}
    </label>
  );
}

export function FieldInput(props: ComponentProps<"input">) {
  return <input {...props} className={cn(fieldClass, props.className)} />;
}

export function FieldSelect(props: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select {...props} className={cn(selectClass, props.className)} />
      <ChevronDown
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
    </span>
  );
}

export function FieldTextarea(props: ComponentProps<"textarea">) {
  return <textarea {...props} className={cn(areaClass, props.className)} />;
}

export function RatingSelect({
  name,
  defaultValue = 0,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: {
  name: string;
  defaultValue?: number;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  return (
    <FieldSelect
      name={name}
      id={id}
      defaultValue={defaultValue}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
    >
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <option key={n} value={n}>
          {n === 0 ? "No rating" : `${n} / 5`}
        </option>
      ))}
    </FieldSelect>
  );
}

export function FormError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      tabIndex={-1}
      className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive outline-none"
    >
      {message}
    </p>
  );
}

export { fieldClass };
