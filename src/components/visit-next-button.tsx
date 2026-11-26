"use client";

import { Bookmark } from "lucide-react";
import { savePlace, unsavePlace } from "@/app/places/actions";
import { SaveVisibilityButton } from "@/components/save-visibility-button";
import type { VisitVisibility } from "@/lib/visibility";

export function VisitNextButton({
  placeId,
  initiallySaved,
  initialVisibility = "public",
  loginNext,
  signedOut,
}: {
  placeId: number;
  initiallySaved: boolean;
  initialVisibility?: VisitVisibility;
  loginNext: string;
  signedOut: boolean;
}) {
  return (
    <SaveVisibilityButton
      label="Save for later"
      savedLabel="Saved"
      dialogTitle="Who can see this?"
      icon={Bookmark}
      savedIcon={Bookmark}
      initiallySaved={initiallySaved}
      initialVisibility={initialVisibility}
      loginNext={loginNext}
      signedOut={signedOut}
      onSave={async (visibility) => {
        const fd = new FormData();
        fd.set("placeId", String(placeId));
        fd.set("visibility", visibility);
        return savePlace({}, fd);
      }}
      onUnsave={async () => {
        const fd = new FormData();
        fd.set("placeId", String(placeId));
        return unsavePlace({}, fd);
      }}
    />
  );
}
