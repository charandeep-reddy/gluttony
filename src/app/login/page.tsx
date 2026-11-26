import { BrandMark } from "@/components/brand-mark";
import { LoginForm } from "./form";

type PageProps = { searchParams: Promise<{ next?: string }> };

export const metadata = {
  title: "Login — Gluttony",
  description: "Sign in to Gluttony — make plans, invite friends, open the desk.",
};

export default async function LoginPage({ searchParams }: PageProps) {
  const { next } = await searchParams;
  const dest = next?.startsWith("/") && !next.startsWith("//") ? next : "/rooms";

  return (
    <main className="shell-narrow flex flex-1 flex-col justify-center py-12">
      <div className="tile mx-auto w-full max-w-md space-y-8 p-6 sm:p-8">
        <div className="text-center">
          <BrandMark className="justify-center" href="/" />
          <h1 className="mt-6 text-2xl font-bold tracking-tight sm:text-3xl">Sign in</h1>
          <p className="lede mt-2">
            Host rooms, invite friends, open the desk.
          </p>
        </div>
        <LoginForm next={dest} />
      </div>
    </main>
  );
}
