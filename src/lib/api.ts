import { NextResponse } from "next/server";
import { getProfile, getUser, type AuthUser } from "@/lib/auth";

/**
 * Thrown by requireApiUser/requireApiProfile and any route handler that wants
 * a uniform JSON error response. Route handlers should catch with
 * `apiErrorResponse` rather than letting requireUser()/requireProfile()'s
 * redirect() run — a redirect() is the wrong shape for a JSON API client.
 */
export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function requireApiUser(): Promise<AuthUser> {
  const user = await getUser();
  if (!user) throw new ApiError(401, "Sign in required.", "unauthenticated");
  return user;
}

export async function requireApiProfile(): Promise<{
  user: AuthUser;
  profile: NonNullable<Awaited<ReturnType<typeof getProfile>>>;
}> {
  const user = await requireApiUser();
  const profile = await getProfile(user.id);
  if (!profile) {
    throw new ApiError(403, "Complete onboarding first.", "onboarding_required");
  }
  return { user, profile };
}

/** Parse a JSON request body, throwing a clean 400 ApiError instead of an unhandled exception. */
export async function parseJsonBody<T = unknown>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "Invalid JSON body.");
  }
}

export function apiErrorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  // Unexpected — log server-side, never leak internals to the client.
  console.error(err);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}
