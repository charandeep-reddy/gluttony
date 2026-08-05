import { NextResponse } from "next/server";
import { requireApiUser, apiErrorResponse, ApiError } from "@/lib/api";
import { getPlacesDirectory } from "@/db/queries";
import { createPlaceCore } from "@/lib/create-place";

/** Cached directory read — see getPlacesDirectory's own 300s/tags cache. */
export async function GET() {
  const places = await getPlacesDirectory();
  return NextResponse.json({ places });
}

export async function POST(req: Request) {
  try {
    await requireApiUser();
    // multipart/form-data so mobile clients can attach a photo, same as the web form.
    const formData = await req.formData().catch(() => {
      throw new ApiError(400, "Expected multipart/form-data body.");
    });

    const cityId = Number(formData.get("cityId"));
    if (!Number.isInteger(cityId) || cityId <= 0) {
      return NextResponse.json({ error: "Pick a city." }, { status: 400 });
    }

    const imageFile = formData.get("image");
    const image = imageFile instanceof File && imageFile.size > 0 ? imageFile : null;

    const result = await createPlaceCore({
      cityId,
      name: String(formData.get("name") ?? ""),
      address: String(formData.get("address") ?? ""),
      mapsUrlRaw: String(formData.get("mapsUrl") ?? ""),
      image,
    });

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json(
      {
        place: {
          id: result.place.id,
          name: result.place.name,
          cityId: result.place.cityId,
          cityName: result.cityName,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
