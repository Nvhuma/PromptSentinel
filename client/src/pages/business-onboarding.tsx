import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Building2, Users, Shield, CheckCircle, ArrowRight, ArrowLeft } from "lucide-react";

interface OnboardingData {
  organization: {
    name: string;
    domain: string;
    size: string;
    industry: string;
  };
  policies: {
    aiToolsAllowed: string[];
    restrictPII: boolean;
    requireApproval: boolean;
    notifyOnViolation: boolean;
  };
  admins: {
    firstName: string;
    lastName: string;
    email: string;
    department: string;
  }[];
}

export default function BusinessOnboarding() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [onboardingData, setOnboardingData] = useState<OnboardingData>({
    organization: {
      name: "",
      domain: "",
      size: "10-50",
      industry: "",
    },
    policies: {
      aiToolsAllowed: [],
      restrictPII: true,
      requireApproval: false,
      notifyOnViolation: true,
    },
    admins: [{
      firstName: "",
      lastName: "",
      email: "",
      department: "",
    }],
  });

  const totalSteps = 4;

  const completionMutation = useMutation({
    mutationFn: async (data: OnboardingData) => {
      const res = await apiRequest("POST", "/api/onboarding/complete", data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Onboarding Complete!",
        description: "Your organization has been successfully set up.",
      });
      setLocation("/");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    } else {
      completionMutation.mutate(onboardingData);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const updateOrganization = (field: string, value: string) => {
    setOnboardingData({
      ...onboardingData,
      organization: {
        ...onboardingData.organization,
        [field]: value,
      },
    });
  };

  const updatePolicies = (field: string, value: any) => {
    setOnboardingData({
      ...onboardingData,
      policies: {
        ...onboardingData.policies,
        [field]: value,
      },
    });
  };

  const updateAdmin = (index: number, field: string, value: string) => {
    const newAdmins = [...onboardingData.admins];
    newAdmins[index] = {
      ...newAdmins[index],
      [field]: value,
    };
    setOnboardingData({
      ...onboardingData,
      admins: newAdmins,
    });
  };

  const addAdmin = () => {
    setOnboardingData({
      ...onboardingData,
      admins: [
        ...onboardingData.admins,
        { firstName: "", lastName: "", email: "", department: "" },
      ],
    });
  };

  const removeAdmin = (index: number) => {
    if (onboardingData.admins.length > 1) {
      setOnboardingData({
        ...onboardingData,
        admins: onboardingData.admins.filter((_, i) => i !== index),
      });
    }
  };

  if (!user || user.role !== 'super_admin') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Alert>
          <Shield className="h-4 w-4" />
          <AlertDescription>
            Only super administrators can access the business onboarding wizard.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background" data-testid="business-onboarding">
      <div className="max-w-4xl mx-auto p-6 space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">Welcome to PromptSentinel</h1>
          <p className="text-muted-foreground">Let's set up your organization for AI governance</p>
        </div>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Step {currentStep} of {totalSteps}</span>
            <span>{Math.round((currentStep / totalSteps) * 100)}%</span>
          </div>
          <Progress value={(currentStep / totalSteps) * 100} className="h-2" />
        </div>

        {/* Steps */}
        <Card>
          <CardHeader>
            <CardTitle>
              {currentStep === 1 && "Organization Details"}
              {currentStep === 2 && "AI Usage Policies"}
              {currentStep === 3 && "Administrator Setup"}
              {currentStep === 4 && "Review & Complete"}
            </CardTitle>
            <CardDescription>
              {currentStep === 1 && "Tell us about your organization"}
              {currentStep === 2 && "Configure your AI usage policies"}
              {currentStep === 3 && "Add administrators to manage the platform"}
              {currentStep === 4 && "Review your settings and complete setup"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Step 1: Organization Details */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input
                    id="org-name"
                    value={onboardingData.organization.name}
                    onChange={(e) => updateOrganization("name", e.target.value)}
                    placeholder="Acme Corporation"
                    data-testid="input-org-name"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="org-domain">Email Domain</Label>
                  <Input
                    id="org-domain"
                    value={onboardingData.organization.domain}
                    onChange={(e) => updateOrganization("domain", e.target.value)}
                    placeholder="acme.com"
                    data-testid="input-org-domain"
                  />
                  <p className="text-xs text-muted-foreground">
                    Users with this email domain will automatically be associated with your organization
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-size">Organization Size</Label>
                  <select
                    id="org-size"
                    className="w-full p-2 border rounded-md"
                    value={onboardingData.organization.size}
                    onChange={(e) => updateOrganization("size", e.target.value)}
                    data-testid="select-org-size"
                  >
                    <option value="1-10">1-10 employees</option>
                    <option value="10-50">10-50 employees</option>
                    <option value="50-200">50-200 employees</option>
                    <option value="200-1000">200-1000 employees</option>
                    <option value="1000+">1000+ employees</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="org-industry">Industry</Label>
                  <Input
                    id="org-industry"
                    value={onboardingData.organization.industry}
                    onChange={(e) => updateOrganization("industry", e.target.value)}
                    placeholder="Financial Services"
                    data-testid="input-org-industry"
                  />
                </div>
              </div>
            )}

            {/* Step 2: AI Policies */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label>Allowed AI Tools</Label>
                  <div className="space-y-2">
                    {["ChatGPT", "Gemini", "Claude", "Copilot", "Midjourney"].map((tool) => (
                      <label key={tool} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={onboardingData.policies.aiToolsAllowed.includes(tool.toLowerCase())}
                          onChange={(e) => {
                            const toolName = tool.toLowerCase();
                            if (e.target.checked) {
                              updatePolicies("aiToolsAllowed", [...onboardingData.policies.aiToolsAllowed, toolName]);
                            } else {
                              updatePolicies(
                                "aiToolsAllowed",
                                onboardingData.policies.aiToolsAllowed.filter((t) => t !== toolName)
                              );
                            }
                          }}
                          className="rounded border-gray-300"
                          data-testid={`checkbox-tool-${tool.toLowerCase()}`}
                        />
                        <span>{tool}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={onboardingData.policies.restrictPII}
                      onChange={(e) => updatePolicies("restrictPII", e.target.checked)}
                      className="rounded border-gray-300"
                      data-testid="checkbox-restrict-pii"
                    />
                    <span>Restrict sharing of PII data with AI tools</span>
                  </label>

                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={onboardingData.policies.requireApproval}
                      onChange={(e) => updatePolicies("requireApproval", e.target.checked)}
                      className="rounded border-gray-300"
                      data-testid="checkbox-require-approval"
                    />
                    <span>Require approval for new AI tool usage</span>
                  </label>

                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={onboardingData.policies.notifyOnViolation}
                      onChange={(e) => updatePolicies("notifyOnViolation", e.target.checked)}
                      className="rounded border-gray-300"
                      data-testid="checkbox-notify-violation"
                    />
                    <span>Send notifications for policy violations</span>
                  </label>
                </div>
              </div>
            )}

            {/* Step 3: Administrators */}
            {currentStep === 3 && (
              <div className="space-y-6">
                {onboardingData.admins.map((admin, index) => (
                  <div key={index} className="space-y-4 p-4 border rounded-lg">
                    <div className="flex justify-between items-center">
                      <h4 className="font-medium">Administrator {index + 1}</h4>
                      {onboardingData.admins.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeAdmin(index)}
                          data-testid={`button-remove-admin-${index}`}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>First Name</Label>
                        <Input
                          value={admin.firstName}
                          onChange={(e) => updateAdmin(index, "firstName", e.target.value)}
                          data-testid={`input-admin-firstname-${index}`}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Last Name</Label>
                        <Input
                          value={admin.lastName}
                          onChange={(e) => updateAdmin(index, "lastName", e.target.value)}
                          data-testid={`input-admin-lastname-${index}`}
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input
                        type="email"
                        value={admin.email}
                        onChange={(e) => updateAdmin(index, "email", e.target.value)}
                        data-testid={`input-admin-email-${index}`}
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Department</Label>
                      <Input
                        value={admin.department}
                        onChange={(e) => updateAdmin(index, "department", e.target.value)}
                        data-testid={`input-admin-department-${index}`}
                      />
                    </div>
                  </div>
                ))}
                
                <Button
                  variant="outline"
                  onClick={addAdmin}
                  className="w-full"
                  data-testid="button-add-admin"
                >
                  <Users className="h-4 w-4 mr-2" />
                  Add Another Administrator
                </Button>
              </div>
            )}

            {/* Step 4: Review */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center space-x-2 text-green-600">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-medium">Organization Details</span>
                  </div>
                  <div className="pl-7 space-y-1 text-sm text-muted-foreground">
                    <p>{onboardingData.organization.name}</p>
                    <p>Domain: {onboardingData.organization.domain}</p>
                    <p>Size: {onboardingData.organization.size} employees</p>
                    <p>Industry: {onboardingData.organization.industry}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center space-x-2 text-green-600">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-medium">AI Policies</span>
                  </div>
                  <div className="pl-7 space-y-1 text-sm text-muted-foreground">
                    <p>Allowed tools: {onboardingData.policies.aiToolsAllowed.join(", ") || "None"}</p>
                    <p>PII restriction: {onboardingData.policies.restrictPII ? "Enabled" : "Disabled"}</p>
                    <p>Approval required: {onboardingData.policies.requireApproval ? "Yes" : "No"}</p>
                    <p>Violation notifications: {onboardingData.policies.notifyOnViolation ? "Enabled" : "Disabled"}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center space-x-2 text-green-600">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-medium">Administrators ({onboardingData.admins.length})</span>
                  </div>
                  <div className="pl-7 space-y-1 text-sm text-muted-foreground">
                    {onboardingData.admins.map((admin, index) => (
                      <p key={index}>
                        {admin.firstName} {admin.lastName} - {admin.email}
                      </p>
                    ))}
                  </div>
                </div>

                <Alert>
                  <Building2 className="h-4 w-4" />
                  <AlertDescription>
                    After setup, you can invite more users and configure additional policies from the dashboard.
                  </AlertDescription>
                </Alert>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Navigation */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 1}
            data-testid="button-previous"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Previous
          </Button>
          
          <Button
            onClick={handleNext}
            disabled={completionMutation.isPending}
            data-testid="button-next"
          >
            {currentStep === totalSteps ? (
              completionMutation.isPending ? "Setting up..." : "Complete Setup"
            ) : (
              <>
                Next
                <ArrowRight className="h-4 w-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}