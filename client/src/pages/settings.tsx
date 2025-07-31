import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Settings, Bell, Shield, Users, Download } from "lucide-react";

export default function SettingsPage() {
  return (
    <MainLayout title="Settings" subtitle="Configure platform settings and preferences">
      <div className="space-y-6" data-testid="settings-content">
        <div className="grid gap-6">
          {/* Organization Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Settings className="h-5 w-5" />
                <span>Organization Settings</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input 
                    id="org-name" 
                    placeholder="Your Organization" 
                    data-testid="input-org-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="org-domain">Domain</Label>
                  <Input 
                    id="org-domain" 
                    placeholder="yourcompany.com" 
                    data-testid="input-org-domain"
                  />
                </div>
              </div>
              <Button data-testid="button-save-org">Save Organization Settings</Button>
            </CardContent>
          </Card>

          {/* Notification Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Bell className="h-5 w-5" />
                <span>Notification Settings</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="email-alerts">Email Alerts</Label>
                  <p className="text-sm text-muted-foreground">Receive email notifications for security alerts</p>
                </div>
                <Switch id="email-alerts" data-testid="switch-email-alerts" />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="slack-integration">Slack Integration</Label>
                  <p className="text-sm text-muted-foreground">Send alerts to Slack channels</p>
                </div>
                <Switch id="slack-integration" data-testid="switch-slack" />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="weekly-reports">Weekly Reports</Label>
                  <p className="text-sm text-muted-foreground">Automated weekly compliance reports</p>
                </div>
                <Switch id="weekly-reports" data-testid="switch-weekly-reports" />
              </div>
            </CardContent>
          </Card>

          {/* Security Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Shield className="h-5 w-5" />
                <span>Security Settings</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="auto-block">Auto-block Violations</Label>
                  <p className="text-sm text-muted-foreground">Automatically block high-risk AI tool usage</p>
                </div>
                <Switch id="auto-block" data-testid="switch-auto-block" />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="pii-detection">Enhanced PII Detection</Label>
                  <p className="text-sm text-muted-foreground">Advanced detection of personal identifiable information</p>
                </div>
                <Switch id="pii-detection" defaultChecked data-testid="switch-pii-detection" />
              </div>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="session-timeout">Session Timeout (minutes)</Label>
                <Input 
                  id="session-timeout" 
                  type="number" 
                  placeholder="30" 
                  className="w-32"
                  data-testid="input-session-timeout"
                />
              </div>
            </CardContent>
          </Card>

          {/* Agent Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Download className="h-5 w-5" />
                <span>Monitoring Agent</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">Browser Extension</span>
                  <p className="text-sm text-muted-foreground">Monitors web-based AI tool usage</p>
                </div>
                <Button variant="outline" size="sm" data-testid="button-download-extension">
                  Download
                </Button>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium">Desktop Agent</span>
                  <p className="text-sm text-muted-foreground">Monitors desktop applications</p>
                </div>
                <Button variant="outline" size="sm" data-testid="button-download-desktop">
                  Download
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* User Management Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="h-5 w-5" />
                <span>User Management</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="auto-approve">Auto-approve Standard Users</Label>
                  <p className="text-sm text-muted-foreground">Automatically approve standard employee registrations</p>
                </div>
                <Switch id="auto-approve" data-testid="switch-auto-approve" />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="mandatory-training">Mandatory Training</Label>
                  <p className="text-sm text-muted-foreground">Require training completion before AI tool access</p>
                </div>
                <Switch id="mandatory-training" defaultChecked data-testid="switch-mandatory-training" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
