import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./hooks/use-auth";
import { ProtectedRoute } from "./lib/protected-route";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import Dashboard from "@/pages/dashboard";
import ShadowAI from "@/pages/shadow-ai";
import Policies from "@/pages/policies";
import Users from "@/pages/users";
import Training from "@/pages/training";
import TrainingModule from "@/pages/training-module";
import PromptTemplates from "@/pages/prompt-templates";
import Compliance from "@/pages/compliance";
import Settings from "@/pages/settings";
import BusinessOnboarding from "@/pages/business-onboarding";
import SignupPage from "@/pages/signup";
import MultiStepSignup from "@/pages/MultiStepSignup";
import DomainVerificationPage from "@/pages/domain-verification";
import AcceptInvitationPage from "@/pages/accept-invitation";
import InviteUsersPage from "@/pages/invite-users";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <ProtectedRoute path="/dashboard" component={Dashboard} />
      <ProtectedRoute path="/shadow-ai" component={ShadowAI} />
      <ProtectedRoute path="/policies" component={Policies} />
      <ProtectedRoute path="/users" component={Users} />
      <ProtectedRoute path="/training" component={Training} />
      <ProtectedRoute path="/training/:id" component={TrainingModule} />
      <ProtectedRoute path="/prompt-templates" component={PromptTemplates} />
      <ProtectedRoute path="/compliance" component={Compliance} />
      <ProtectedRoute path="/settings" component={Settings} />
      <ProtectedRoute path="/onboarding" component={BusinessOnboarding} />
      <ProtectedRoute path="/invite-users" component={InviteUsersPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/signup" component={MultiStepSignup} />
      <Route path="/signup-old" component={SignupPage} />
      <Route path="/verify-domain" component={DomainVerificationPage} />
      <Route path="/accept-invitation/:token" component={AcceptInvitationPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
