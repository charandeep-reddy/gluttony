"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/form/fields";

export function ImagePicker({
  name,
  label = "Image",
  currentUrl,
}: {
  name: string;
  label?: string;
  /** Existing image URL — shown until a new file is chosen. */
  currentUrl?: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? currentUrl ?? null;

  return (
    <Field label={label}>
      <div className="space-y-3">
        {shown && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shown}
            alt=""
            className="aspect-[16/10] w-full max-w-sm rounded-2xl object-cover shadow-[var(--shadow-tile)]"
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            {shown ? "Change file" : "Choose file"}
          </Button>
          {preview && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          name={name}
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) {
              setPreview(null);
              return;
            }
            setPreview(URL.createObjectURL(f));
          }}
        />
      </div>
    </Field>
  );
}
