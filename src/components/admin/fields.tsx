import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground disabled:opacity-50";

const selectClass =
  "w-full border-b-2 border-foreground bg-transparent py-2 text-base outline-none disabled:opacity-50";

const areaClass =
  "w-full resize-y border-2 border-border bg-transparent px-3 py-2 text-base leading-7 outline-none placeholder:text-muted-foreground focus:border-foreground";

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-2", className)}>
      <span className="meta">{label}</span>
      {children}
    </label>
  );
}

export function FieldInput(props: ComponentProps<"input">) {
  return <input {...props} className={cn(fieldClass, props.className)} />;
}

export function FieldSelect(props: ComponentProps<"select">) {
  return <select {...props} className={cn(selectClass, props.className)} />;
}

export function FieldTextarea(props: ComponentProps<"textarea">) {
  return <textarea {...props} className={cn(areaClass, props.className)} />;
}

export function RatingSelect({
  name,
  defaultValue = 0,
  id,
}: {
  name: string;
  defaultValue?: number;
  id?: string;
}) {
  return (
    <FieldSelect name={name} id={id} defaultValue={defaultValue}>
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <option key={n} value={n}>
          {n === 0 ? "No rating" : `${n} / 5`}
        </option>
      ))}
    </FieldSelect>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  );
}

export { fieldClass };
