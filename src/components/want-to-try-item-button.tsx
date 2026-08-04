"use client";

import { Utensils, UtensilsCrossed } from "lucide-react";
import { saveItem, unsaveItem } from "@/app/items/actions";
import { SaveVisibilityButton } from "@/components/save-visibility-button";
import type { VisitVisibility } from "@/lib/visibility";

export function WantToTryItemButton({
  itemId,
  initiallySaved,
  initialVisibility = "public",
  loginNext,
  signedOut,
}: {
  itemId: number;
  initiallySaved: boolean;
  initialVisibility?: VisitVisibility;
  loginNext: string;
  signedOut: boolean;
}) {
  return (
    <SaveVisibilityButton
      label="Want to try"
      dialogTitle="Who can see this?"
      icon={Utensils}
      savedIcon={UtensilsCrossed}
      initiallySaved={initiallySaved}
      initialVisibility={initialVisibility}
      loginNext={loginNext}
      signedOut={signedOut}
      onSave={async (visibility) => {
        const fd = new FormData();
        fd.set("itemId", String(itemId));
        fd.set("visibility", visibility);
        return saveItem({}, fd);
      }}
      onUnsave={async () => {
        const fd = new FormData();
        fd.set("itemId", String(itemId));
        return unsaveItem({}, fd);
      }}
    />
  );
}
