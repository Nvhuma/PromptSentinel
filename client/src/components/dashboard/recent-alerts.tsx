import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TriangleAlert, AlertTriangle, Info } from "lucide-react";
import { format } from "date-fns";

interface RecentAlertsProps {
  alerts?: any[];
}

export default function RecentAlerts({ alerts }: RecentAlertsProps) {
  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
      case "high":
        return <TriangleAlert className="h-4 w-4 text-white" />;
      case "medium":
        return <AlertTriangle className="h-4 w-4 text-white" />;
      default:
        return <Info className="h-4 w-4 text-white" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-600";
      case "high":
        return "bg-red-500";
      case "medium":
        return "bg-amber-500";
      default:
        return "bg-blue-500";
    }
  };

  const getSeverityBg = (severity: string) => {
    switch (severity) {
      case "critical":
      case "high":
        return "bg-red-50 border-red-200";
      case "medium":
        return "bg-amber-50 border-amber-200";
      default:
        return "bg-blue-50 border-blue-200";
    }
  };

  return (
    <Card data-testid="recent-alerts">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Recent Shadow AI Alerts</CardTitle>
          <Button variant="ghost" size="sm" data-testid="button-view-all-alerts">
            View All
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {!alerts || alerts.length === 0 ? (
          <div className="text-center text-muted-foreground py-8" data-testid="no-alerts">
            <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No recent alerts</p>
          </div>
        ) : (
          <div className="space-y-4">
            {alerts.slice(0, 3).map((alert) => (
              <div
                key={alert.id}
                className={`flex items-start space-x-4 p-4 rounded-lg border ${getSeverityBg(alert.severity)}`}
                data-testid={`alert-item-${alert.id}`}
              >
                <div className={`w-8 h-8 ${getSeverityColor(alert.severity)} rounded-full flex items-center justify-center flex-shrink-0`}>
                  {getSeverityIcon(alert.severity)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-foreground" data-testid={`alert-title-${alert.id}`}>
                      {alert.title}
                    </p>
                    <span className="text-xs text-muted-foreground" data-testid={`alert-time-${alert.id}`}>
                      {format(new Date(alert.createdAt), "MMM d, h:mm a")}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1" data-testid={`alert-description-${alert.id}`}>
                    {alert.description}
                  </p>
                  <div className="flex items-center space-x-4 mt-2">
                    <Badge 
                      variant={alert.severity === "high" || alert.severity === "critical" ? "destructive" : 
                              alert.severity === "medium" ? "default" : "secondary"}
                      data-testid={`alert-severity-${alert.id}`}
                    >
                      {alert.severity} Risk
                    </Badge>
                    <Badge variant="outline" data-testid={`alert-type-${alert.id}`}>
                      {alert.violationType.replace("_", " ")}
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
