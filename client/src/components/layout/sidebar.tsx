import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { 
  Shield, 
  ChartLine, 
  Eye, 
  Gavel, 
  Users, 
  BookOpen, 
  FileCheck, 
  Settings,
  LogOut
} from "lucide-react";

const navigationItems = [
  { path: "/", label: "Dashboard", icon: ChartLine },
  { path: "/shadow-ai", label: "Shadow AI Detection", icon: Eye, hasAlert: true },
  { path: "/policies", label: "Policy Management", icon: Gavel },
  { path: "/prompt-templates", label: "Prompt Templates", icon: FileCheck },
  { path: "/users", label: "User Management", icon: Users },
  { path: "/invite-users", label: "Invite Team Members", icon: Users },
  { path: "/training", label: "Training Center", icon: BookOpen },
  { path: "/compliance", label: "Compliance Reports", icon: FileCheck },
  { path: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const [location] = useLocation();
  const { user, logoutMutation } = useAuth();

  if (!user) return null;

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0]}${lastName[0]}`.toUpperCase();
  };

  const getRoleDisplayName = (role: string) => {
    return role.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <nav className="w-64 bg-primary text-primary-foreground flex-shrink-0" data-testid="sidebar">
      <div className="p-6">
        {/* Logo */}
        <div className="flex items-center space-x-3 mb-8" data-testid="sidebar-logo">
          <div className="w-10 h-10 bg-teal-600 rounded-lg flex items-center justify-center">
            <Shield className="text-white text-lg" />
          </div>
          <div>
            <h1 className="text-xl font-bold">PromptSentinel</h1>
            <p className="text-primary-foreground/80 text-sm">AI Governance</p>
          </div>
        </div>

        {/* Navigation */}
        <ul className="space-y-2" data-testid="sidebar-navigation">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.path;
            
            return (
              <li key={item.path}>
                <Link href={item.path}>
                  <a
                    className={cn(
                      "flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors",
                      isActive 
                        ? "bg-primary-foreground/10 text-primary-foreground" 
                        : "text-primary-foreground/70 hover:bg-primary-foreground/5 hover:text-primary-foreground"
                    )}
                    data-testid={`nav-${item.path.slice(1) || 'dashboard'}`}
                  >
                    <Icon className={cn(
                      "h-5 w-5",
                      item.path === "/shadow-ai" && "text-red-300"
                    )} />
                    <span>{item.label}</span>
                    {item.hasAlert && (
                      <span className="ml-auto bg-red-500 text-white text-xs px-2 py-1 rounded-full" data-testid="alert-count">
                        3
                      </span>
                    )}
                  </a>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {/* User Profile */}
      <div className="mt-auto p-6 border-t border-primary-foreground/20" data-testid="sidebar-user">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-teal-600 rounded-full flex items-center justify-center">
            <span className="text-sm font-medium" data-testid="user-initials">
              {getInitials(user.firstName, user.lastName)}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid="user-name">
              {user.firstName} {user.lastName}
            </p>
            <p className="text-xs text-primary-foreground/80" data-testid="user-role">
              {getRoleDisplayName(user.role)}
            </p>
          </div>
          <button 
            className="text-primary-foreground/70 hover:text-primary-foreground"
            onClick={() => logoutMutation.mutate()}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </nav>
  );
}
