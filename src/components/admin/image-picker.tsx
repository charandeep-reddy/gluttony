"use client";

import { useRef, useState } from "react";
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
            className="aspect-[16/10] w-full max-w-sm border border-border object-cover"
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="stamp hover:bg-primary hover:text-primary-foreground"
          >
            {preview ? "Change file" : "Choose file"}
          </button>
          {preview && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="meta hover:text-foreground"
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
