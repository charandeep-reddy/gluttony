"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "./fields";

export function ImagePicker({
  name,
  label = "Image",
}: {
  name: string;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <Field label={label}>
      <div className="space-y-3">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt=""
            className="aspect-[16/10] w-full max-w-sm rounded-2xl object-cover shadow-[var(--shadow-tile)]"
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            {preview ? "Change file" : "Choose file"}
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
