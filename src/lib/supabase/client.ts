import { createBrowserClient } from "@supabase/ssr";

/** Singleton browser client — avoids multiple auth refreshers in one tab. */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      isSingleton: true,
    },
  );
}
