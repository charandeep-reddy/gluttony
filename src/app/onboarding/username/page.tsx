import { UsernameForm } from "./form";

export const metadata = { title: "Choose username — Gluttony" };

export default function UsernameOnboardingPage() {
  return (
    <main className="shell">
      <header className="border-b-2 border-foreground pb-6 pt-2">
        <p className="meta mb-3">Profile</p>
        <h1 className="text-4xl sm:text-5xl">Pick a username</h1>
        <p className="lede mt-4 max-w-md">
          Friends invite you by this name. Use lowercase letters, numbers, underscores.
        </p>
      </header>
      <div className="pt-8">
        <UsernameForm />
      </div>
    </main>
  );
}
