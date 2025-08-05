import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Users, UserPlus } from "lucide-react";
import { format } from "date-fns";
import { User } from "@shared/schema";

export default function UsersPage() {
  const { user } = useAuth();
  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
    enabled: Boolean(user && ['super_admin', 'security_admin', 'team_manager'].includes(user.role)),
  });

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "super_admin":
        return "destructive";
      case "security_admin":
        return "default";
      case "policy_manager":
        return "secondary";
      case "team_manager":
        return "outline";
      default:
        return "secondary";
    }
  };

  const getRoleDisplayName = (role: string) => {
    return role.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase());
  };

  if (!user || !['super_admin', 'security_admin', 'team_manager'].includes(user.role)) {
    return (
      <MainLayout title="User Management" subtitle="Access denied">
        <Alert>
          <Users className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access user management.
          </AlertDescription>
        </Alert>
      </MainLayout>
    );
  }

  if (isLoading) {
    return (
      <MainLayout title="User Management" subtitle="Manage team members and roles">
        <div className="space-y-4" data-testid="users-loading">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse flex items-center space-x-4">
                  <div className="w-12 h-12 bg-muted rounded-full"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-muted rounded w-1/4"></div>
                    <div className="h-3 bg-muted rounded w-1/2"></div>
                  </div>
                  <div className="h-6 bg-muted rounded w-20"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="User Management" subtitle="Manage team members and roles">
      <div className="space-y-6" data-testid="users-content">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Users className="h-5 w-5 text-primary" />
            <span className="font-medium">Team Members ({users?.length || 0})</span>
          </div>
        </div>

        {!users || users.length === 0 ? (
          <Alert>
            <UserPlus className="h-4 w-4" />
            <AlertDescription>
              No users found in your organization.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-4">
            {users.map((user) => (
              <Card key={user.id}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <Avatar>
                        <AvatarFallback data-testid={`user-avatar-${user.id}`}>
                          {user.firstName[0]}{user.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-medium" data-testid={`user-name-${user.id}`}>
                          {user.firstName} {user.lastName}
                        </h3>
                        <p className="text-sm text-muted-foreground" data-testid={`user-email-${user.id}`}>
                          {user.email}
                        </p>
                        {user.department && (
                          <p className="text-sm text-muted-foreground" data-testid={`user-department-${user.id}`}>
                            {user.department}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge 
                        variant={getRoleBadgeVariant(user.role)}
                        data-testid={`user-role-${user.id}`}
                      >
                        {getRoleDisplayName(user.role)}
                      </Badge>
                      <Badge 
                        variant={user.isActive ? "default" : "secondary"}
                        data-testid={`user-status-${user.id}`}
                      >
                        {user.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                  {user.lastLoginAt && (
                    <div className="mt-4 text-xs text-muted-foreground" data-testid={`user-last-login-${user.id}`}>
                      Last login: {format(new Date(user.lastLoginAt), "MMM d, yyyy 'at' h:mm a")}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
