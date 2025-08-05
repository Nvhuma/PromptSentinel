import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Plus, Gavel, Shield } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Policy {
  id: string;
  name: string;
  description?: string;
  rules: Record<string, any>;
  isActive: boolean;
  createdAt: string;
}

export default function Policies() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPolicy, setNewPolicy] = useState({
    name: "",
    description: "",
    rules: {},
    isActive: true
  });

  const { data: policies, isLoading } = useQuery<Policy[]>({
    queryKey: ["/api/policies"],
  });

  const createPolicyMutation = useMutation({
    mutationFn: async (policy: any) => {
      const res = await apiRequest("POST", "/api/policies", policy);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policies"] });
      setIsCreateModalOpen(false);
      setNewPolicy({ name: "", description: "", rules: {}, isActive: true });
      toast({
        title: "Policy created",
        description: "The new policy has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCreatePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    createPolicyMutation.mutate(newPolicy);
  };

  if (isLoading) {
    return (
      <MainLayout title="Policy Management" subtitle="Create and manage AI usage policies">
        <div className="space-y-4" data-testid="policies-loading">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-muted rounded w-1/3"></div>
                  <div className="h-3 bg-muted rounded w-2/3"></div>
                  <div className="h-6 bg-muted rounded w-16"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Policy Management" subtitle="Create and manage AI usage policies">
      <div className="space-y-6" data-testid="policies-content">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Gavel className="h-5 w-5 text-primary" />
            <span className="font-medium">AI Usage Policies</span>
          </div>
          <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-policy">
                <Plus className="h-4 w-4 mr-2" />
                Create Policy
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Policy</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreatePolicy} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="policy-name">Policy Name</Label>
                  <Input
                    id="policy-name"
                    value={newPolicy.name}
                    onChange={(e) => setNewPolicy({ ...newPolicy, name: e.target.value })}
                    required
                    data-testid="input-policy-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="policy-description">Description</Label>
                  <Textarea
                    id="policy-description"
                    value={newPolicy.description}
                    onChange={(e) => setNewPolicy({ ...newPolicy, description: e.target.value })}
                    data-testid="textarea-policy-description"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="policy-active"
                    checked={newPolicy.isActive}
                    onCheckedChange={(checked) => setNewPolicy({ ...newPolicy, isActive: checked })}
                    data-testid="switch-policy-active"
                  />
                  <Label htmlFor="policy-active">Active</Label>
                </div>
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={createPolicyMutation.isPending}
                  data-testid="button-submit-policy"
                >
                  {createPolicyMutation.isPending ? "Creating..." : "Create Policy"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {!policies || policies.length === 0 ? (
          <Alert>
            <Shield className="h-4 w-4" />
            <AlertDescription>
              No policies created yet. Create your first AI usage policy to start governing AI tool usage.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-4">
            {policies.map((policy: any) => (
              <Card key={policy.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg" data-testid={`policy-name-${policy.id}`}>
                        {policy.name}
                      </CardTitle>
                      {policy.description && (
                        <p className="text-muted-foreground mt-1" data-testid={`policy-description-${policy.id}`}>
                          {policy.description}
                        </p>
                      )}
                    </div>
                    <Badge 
                      variant={policy.isActive ? "default" : "secondary"}
                      data-testid={`policy-status-${policy.id}`}
                    >
                      {policy.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground" data-testid={`policy-created-${policy.id}`}>
                    Created {format(new Date(policy.createdAt), "MMM d, yyyy")}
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
