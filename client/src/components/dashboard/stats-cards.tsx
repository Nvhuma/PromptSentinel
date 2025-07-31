import { Card, CardContent } from "@/components/ui/card";
import { Users, Bot, AlertTriangle, GraduationCap, TrendingUp } from "lucide-react";

interface StatsCardsProps {
  stats?: {
    activeUsers: number;
    aiUsageCount: number;
    violationCount: number;
    trainingCompletion: number;
  };
  isLoading: boolean;
}

export default function StatsCards({ stats, isLoading }: StatsCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-testid="stats-loading">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="animate-pulse space-y-4">
                <div className="h-4 bg-muted rounded w-1/2"></div>
                <div className="h-8 bg-muted rounded w-1/3"></div>
                <div className="h-3 bg-muted rounded w-1/4"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "Active Users",
      value: stats?.activeUsers || 0,
      change: "+12%",
      icon: Users,
      iconBg: "bg-teal-100",
      iconColor: "text-teal-600",
      testId: "stat-active-users"
    },
    {
      title: "AI Tool Usage",
      value: stats?.aiUsageCount || 0,
      change: "+23%",
      icon: Bot,
      iconBg: "bg-primary/10",
      iconColor: "text-primary",
      testId: "stat-ai-usage"
    },
    {
      title: "Policy Violations",
      value: stats?.violationCount || 0,
      change: "+3",
      icon: AlertTriangle,
      iconBg: "bg-red-100",
      iconColor: "text-red-600",
      changeColor: "text-red-600",
      testId: "stat-violations"
    },
    {
      title: "Training Completion",
      value: `${stats?.trainingCompletion || 0}%`,
      change: "+5%",
      icon: GraduationCap,
      iconBg: "bg-emerald-100",
      iconColor: "text-emerald-600",
      testId: "stat-training"
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-testid="stats-cards">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.testId}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {card.title}
                  </p>
                  <p className="text-3xl font-bold text-foreground mt-1" data-testid={`${card.testId}-value`}>
                    {card.value.toLocaleString()}
                  </p>
                  <p className={`text-sm mt-1 ${card.changeColor || "text-emerald-600"}`}>
                    <TrendingUp className="inline h-3 w-3 mr-1" />
                    <span data-testid={`${card.testId}-change`}>{card.change}</span>
                  </p>
                </div>
                <div className={`w-12 h-12 ${card.iconBg} rounded-lg flex items-center justify-center`}>
                  <Icon className={`${card.iconColor} text-lg h-6 w-6`} />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
