import { useQuery } from "@tanstack/react-query";
import MainLayout from "@/components/layout/main-layout";
import StatsCards from "@/components/dashboard/stats-cards";
import RecentAlerts from "@/components/dashboard/recent-alerts";
import QuickActions from "@/components/dashboard/quick-actions";
import UsageChart from "@/components/dashboard/usage-chart";
import RiskUsers from "@/components/dashboard/risk-users";
import UsageAnalytics from "@/components/dashboard/usage-analytics";

interface DashboardStats {
  activeUsers: number;
  aiUsageCount: number;
  violationCount: number;
  trainingCompletion: number;
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: alerts } = useQuery<any[]>({
    queryKey: ["/api/alerts/unresolved"],
  });

  return (
    <MainLayout 
      title="AI Governance Dashboard" 
      subtitle="Monitor and manage GenAI usage across your organization"
    >
      <div className="space-y-8" data-testid="dashboard-content">
        <StatsCards stats={stats} isLoading={statsLoading} />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <RecentAlerts alerts={alerts} />
          </div>
          <QuickActions />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <UsageChart />
          <RiskUsers />
        </div>

        <UsageAnalytics />
      </div>
    </MainLayout>
  );
}
