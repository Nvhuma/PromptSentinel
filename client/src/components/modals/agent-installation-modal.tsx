import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Globe, Monitor } from "lucide-react";

interface AgentInstallationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AgentInstallationModal({ open, onOpenChange }: AgentInstallationModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="agent-modal">
        <DialogHeader>
          <DialogTitle>Install Monitoring Agent</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <Globe className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-blue-900">Browser Extension</h4>
                <p className="text-sm text-blue-700 mt-1">
                  Automatically detects AI tool usage in web browsers
                </p>
                <Button 
                  className="mt-3 bg-blue-600 hover:bg-blue-700"
                  size="sm"
                  data-testid="button-download-browser-extension"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Extension
                </Button>
              </div>
            </div>
          </div>

          <div className="p-4 bg-teal-50 rounded-lg border border-teal-200">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 bg-teal-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <Monitor className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-teal-900">Desktop Agent</h4>
                <p className="text-sm text-teal-700 mt-1">
                  Monitors desktop applications and clipboard activity
                </p>
                <Button 
                  className="mt-3 bg-teal-600 hover:bg-teal-700"
                  size="sm"
                  data-testid="button-download-desktop-agent"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Agent
                </Button>
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted rounded-lg">
            <h5 className="font-medium text-foreground mb-2">Installation Instructions:</h5>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Download the appropriate agent for your platform</li>
              <li>Follow the installation wizard</li>
              <li>Configure organizational settings</li>
              <li>Agents will automatically start monitoring</li>
            </ol>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
