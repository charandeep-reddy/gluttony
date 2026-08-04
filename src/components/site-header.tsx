import { BrandMark } from "@/components/brand-mark";
import { DesktopNav } from "@/components/site-nav";
import { ProfileNavMenu } from "@/components/profile-nav-menu";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { getProfile, getUser } from "@/lib/auth";

const togglerClass =
  "inline-flex size-11 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:size-10 [&_svg]:size-4";

export async function SiteHeader() {
  const user = await getUser();
  const profile = user ? await getProfile(user.id) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/92 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="shell flex h-14 items-center justify-between gap-2 py-0 sm:h-16 sm:gap-4">
        <BrandMark className="min-w-0" />
        <div className="flex shrink-0 items-center gap-1">
          <DesktopNav />
          <AnimatedThemeToggler className={togglerClass} duration={450} />
          <ProfileNavMenu
            username={profile?.username}
            displayName={profile?.displayName}
            className={togglerClass}
          />
        </div>
      </div>
    </header>
  );
}
