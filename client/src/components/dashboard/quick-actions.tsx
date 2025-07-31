import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import AgentInstallationModal from "@/components/modals/agent-installation-modal";
import { Plus, UserPlus, Download, Upload } from "lucide-react";

export default function QuickActions() {
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);

  return (
    <>
      <Card data-testid="quick-actions">
        <CardHeader>
          <CardTitle className="text-lg">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            variant="outline" 
            className="w-full justify-start h-auto p-3"
            data-testid="button-create-policy"
          >
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center mr-3">
              <Plus className="h-4 w-4 text-primary" />
            </div>
            <div className="text-left">
              <p className="font-medium">Create Policy</p>
              <p className="text-sm text-muted-foreground">Set up new AI usage rules</p>
            </div>
          </Button>

          <Button 
            variant="outline" 
            className="w-full justify-start h-auto p-3"
            data-testid="button-add-user"
          >
            <div className="w-8 h-8 bg-teal-100 rounded-lg flex items-center justify-center mr-3">
              <UserPlus className="h-4 w-4 text-teal-600" />
            </div>
            <div className="text-left">
              <p className="font-medium">Add User</p>
              <p className="text-sm text-muted-foreground">Invite team members</p>
            </div>
          </Button>

          <Button 
            variant="outline" 
            className="w-full justify-start h-auto p-3"
            data-testid="button-download-report"
          >
            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center mr-3">
              <Download className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-left">
              <p className="font-medium">Download Report</p>
              <p className="text-sm text-muted-foreground">Export compliance data</p>
            </div>
          </Button>

          <Button 
            variant="outline" 
            className="w-full justify-start h-auto p-3"
            onClick={() => setIsAgentModalOpen(true)}
            data-testid="button-install-agent"
          >
            <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center mr-3">
              <Upload className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-left">
              <p className="font-medium">Install Agent</p>
              <p className="text-sm text-muted-foreground">Deploy monitoring extension</p>
            </div>
          </Button>
        </CardContent>
      </Card>

      <AgentInstallationModal 
        open={isAgentModalOpen} 
        onOpenChange={setIsAgentModalOpen} 
      />
    </>
  );
}
