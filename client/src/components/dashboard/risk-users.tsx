import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarContent, AvatarFallback } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Users } from "lucide-react";

// This would normally come from the API based on violation counts
const mockRiskUsers = [
  {
    id: "1",
    name: "John Doe",
    role: "Marketing Manager", 
    violations: 8,
    severity: "high"
  },
  {
    id: "2", 
    name: "Sarah Smith",
    role: "Developer",
    violations: 4,
    severity: "medium"
  },
  {
    id: "3",
    name: "Mike Johnson", 
    role: "Sales Director",
    violations: 3,
    severity: "low"
  }
];

export default function RiskUsers() {
  const getSeverityColor = (severity: string) => {
    switch (severity) {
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
      case "high":
        return "bg-red-50";
      case "medium":
        return "bg-amber-50";
      default:
        return "bg-blue-50";
    }
  };

  const getSeverityTextColor = (severity: string) => {
    switch (severity) {
      case "high":
        return "text-red-600";
      case "medium":
        return "text-amber-600";
      default:
        return "text-blue-600";
    }
  };

  return (
    <Card data-testid="risk-users">
      <CardHeader>
        <CardTitle className="text-lg">High-Risk Users</CardTitle>
      </CardHeader>
      <CardContent>
        {mockRiskUsers.length === 0 ? (
          <Alert>
            <Users className="h-4 w-4" />
            <AlertDescription>
              No high-risk users identified this week.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            {mockRiskUsers.map((user) => (
              <div
                key={user.id}
                className={`flex items-center justify-between p-3 rounded-lg ${getSeverityBg(user.severity)}`}
                data-testid={`risk-user-${user.id}`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 ${getSeverityColor(user.severity)} rounded-full flex items-center justify-center`}>
                    <span className="text-white text-sm font-medium">
                      {user.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-foreground" data-testid={`user-name-${user.id}`}>
                      {user.name}
                    </p>
                    <p className="text-sm text-muted-foreground" data-testid={`user-role-${user.id}`}>
                      {user.role}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-medium ${getSeverityTextColor(user.severity)}`} data-testid={`user-violations-${user.id}`}>
                    {user.violations} violations
                  </p>
                  <p className="text-xs text-muted-foreground">This week</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
