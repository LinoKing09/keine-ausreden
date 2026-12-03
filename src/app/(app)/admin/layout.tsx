import { requireAdmin } from "@/lib/auth";
import { AdminTabs } from "@/components/AdminTabs";
import { PageHeader } from "@/components/ui";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <PageHeader title="Admin-Panel" />
      <AdminTabs />
      {children}
    </div>
  );
}
