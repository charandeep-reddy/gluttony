import { NextResponse } from "next/server";
import { loadProfilePage } from "@/db/profile-page";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const { username } = await params;
  const data = await loadProfilePage(username.toLowerCase());
  if (!data) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  return NextResponse.json(data);
}
