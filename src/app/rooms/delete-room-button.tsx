"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteRoom } from "@/app/rooms/actions";

export function DeleteRoomButton({
  code,
  title,
  size = "sm",
}: {
  code: string;
  title?: string;
  size?: "xs" | "sm";
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size={size}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        Delete
      </Button>

      <dialog
        ref={dialogRef}
        className="m-auto w-[min(100%,22rem)] border-2 border-foreground bg-background p-0 text-foreground shadow-[6px_6px_0_0_var(--foreground)] backdrop:bg-foreground/40"
        onClose={() => setOpen(false)}
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-5 p-5">
          <div>
            <p className="meta mb-2">Delete room</p>
            <h2 className="text-xl sm:text-2xl">Delete this room?</h2>
            <p className="lede mt-3">
              {title ? (
                <>
                  “{title}” and its votes will be removed. This can’t be undone.
                </>
              ) : (
                <>This room and its votes will be removed. This can’t be undone.</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <form action={deleteRoom}>
              <input type="hidden" name="code" value={code} />
              <Button type="submit" variant="destructive" size="sm">
                Delete room
              </Button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}
