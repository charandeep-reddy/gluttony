import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/better-auth/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|serwist/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
