import { KeyStatusCard } from "@/components/dashboard/key-status-card";
import { UsageCard } from "@/components/dashboard/usage-card";
import { RecentGenerations } from "@/components/dashboard/recent-generations";
import { RecentErrors } from "@/components/dashboard/recent-errors";
import { FeaturesCard } from "@/components/dashboard/features-card";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Estado de la consola, uso y resultados recientes.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <KeyStatusCard />
        <UsageCard />
      </section>

      <section>
        <FeaturesCard />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentGenerations />
        </div>
        <RecentErrors />
      </section>
    </div>
  );
}
