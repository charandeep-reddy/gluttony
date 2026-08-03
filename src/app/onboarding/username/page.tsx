import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { getUser, getProfile, setProfileReadyCookie } from "@/lib/auth";
import { UsernameForm } from "./form";

export const metadata = { title: "Choose username — Gluttony" };

export default async function UsernameOnboardingPage() {
  const user = await getUser();
  if (!user) redirect("/login");

  const profile = await getProfile(user.id);
  if (profile) {
    await setProfileReadyCookie();
    redirect("/rooms");
  }

  return (
    <main className="shell-narrow flex flex-1 flex-col justify-center py-12">
      <div className="tile mx-auto w-full max-w-md space-y-8 p-6 sm:p-8">
        <div className="text-center">
          <BrandMark className="justify-center" href="/" />
          <h1 className="mt-6 text-2xl font-bold tracking-tight sm:text-3xl">Pick a username</h1>
          <p className="lede mt-2">
            Friends invite you by this name. Lowercase letters, numbers, underscores.
          </p>
        </div>
        <UsernameForm />
      </div>
    </main>
  );
}
