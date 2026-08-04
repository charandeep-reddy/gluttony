import { AdminNav } from "@/components/admin-nav";
import { requireUser } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser();

  return (
    <div>
      <div className="border-b border-border/60 bg-card/50">
        <div className="shell flex flex-wrap items-center gap-3 py-3">
          <AdminNav />
        </div>
      </div>
      {children}
    </div>
  );
}
