import { LoginForm } from "./form";

type PageProps = { searchParams: Promise<{ next?: string }> };

export const metadata = { title: "Login — Gluttony" };

export default async function LoginPage({ searchParams }: PageProps) {
  const { next } = await searchParams;
  const dest = next?.startsWith("/") ? next : "/rooms";

  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6 pt-2">
        <p className="meta mb-3">Account</p>
        <h1 className="text-4xl sm:text-5xl">Sign in</h1>
        <p className="lede mt-4 max-w-sm">
          Host poll rooms, invite friends by username, or open the journal desk.
        </p>
      </header>

      <div className="pt-8">
        <LoginForm next={dest} />
      </div>
    </main>
  );
}
