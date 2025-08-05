import { useQuery } from "@tanstack/react-query";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Eye, AlertTriangle, Info, TriangleAlert } from "lucide-react";
import { format } from "date-fns";

interface AlertData {
  id: string;
  title: string;
  description: string;
  severity: string;
  violationType: string;
  aiTool?: string;
  isResolved: boolean;
  createdAt: string;
}

export default function ShadowAI() {
  const { data: alerts, isLoading } = useQuery<AlertData[]>({
    queryKey: ["/api/alerts"],
  });

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
      case "high":
        return <TriangleAlert className="h-4 w-4 text-red-500" />;
      case "medium":
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      default:
        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-500";
      case "high":
        return "bg-red-400";
      case "medium":
        return "bg-amber-500";
      default:
        return "bg-blue-500";
    }
  };

  if (isLoading) {
    return (
      <MainLayout title="Shadow AI Detection" subtitle="Monitor unauthorized AI tool usage">
        <div className="space-y-4" data-testid="shadow-ai-loading">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-muted rounded w-1/4"></div>
                  <div className="h-3 bg-muted rounded w-3/4"></div>
                  <div className="flex space-x-2">
                    <div className="h-6 bg-muted rounded w-16"></div>
                    <div className="h-6 bg-muted rounded w-20"></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout 
      title="Shadow AI Detection" 
      subtitle="Monitor unauthorized AI tool usage and policy violations"
    >
      <div className="space-y-6" data-testid="shadow-ai-content">
        {!alerts || alerts.length === 0 ? (
          <Alert>
            <Eye className="h-4 w-4" />
            <AlertDescription>
              No shadow AI alerts detected. Your organization's AI usage appears to be in compliance.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert: any) => (
              <Card key={alert.id} className="border-l-4" style={{ borderLeftColor: getSeverityColor(alert.severity) }}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${getSeverityColor(alert.severity)}`}>
                        {getSeverityIcon(alert.severity)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg" data-testid={`alert-title-${alert.id}`}>
                            {alert.title}
                          </CardTitle>
                          <span className="text-sm text-muted-foreground" data-testid={`alert-time-${alert.id}`}>
                            {format(new Date(alert.createdAt), "MMM d, h:mm a")}
                          </span>
                        </div>
                        <p className="text-muted-foreground mt-1" data-testid={`alert-description-${alert.id}`}>
                          {alert.description}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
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
                      {alert.aiTool && (
                        <Badge variant="outline" data-testid={`alert-tool-${alert.id}`}>
                          {alert.aiTool}
                        </Badge>
                      )}
                    </div>
                    {!alert.isResolved && (
                      <Button 
                        size="sm" 
                        variant="outline"
                        data-testid={`button-resolve-${alert.id}`}
                      >
                        Resolve
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
