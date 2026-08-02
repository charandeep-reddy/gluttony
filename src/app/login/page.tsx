import { LoginForm } from "./form";

type PageProps = { searchParams: Promise<{ next?: string }> };

export const metadata = { title: "Login — Gluttony" };

export default async function LoginPage({ searchParams }: PageProps) {
  const { next } = await searchParams;

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6 pt-2">
        <p className="meta mb-3">Staff only</p>
        <h1 className="text-4xl sm:text-5xl">Sign in</h1>
        <p className="lede mt-4 max-w-sm">Use your Supabase account to open the journal desk.</p>
      </header>

      <div className="pt-8">
        <LoginForm next={next?.startsWith("/") ? next : "/admin"} />
      </div>
    </main>
  );
}
