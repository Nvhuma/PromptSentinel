import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { PasswordStrengthIndicator } from '@/components/PasswordStrengthIndicator';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Building2, User, FileCheck, ChevronLeft, ChevronRight, CheckCircle } from 'lucide-react';
import { Link } from 'wouter';

// Step 1 Schema - Company Information
const companySchema = z.object({
  name: z.string().min(2, 'Company name must be at least 2 characters'),
  domain: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.[a-zA-Z]{2,}$/, 'Please enter a valid domain (e.g., company.com)'),
  industry: z.enum(['technology', 'finance', 'healthcare', 'education', 'retail', 'manufacturing', 'other']),
  size: z.enum(['small', 'medium', 'large', 'enterprise'])
});

// Step 2 Schema - Admin Account
const adminSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      'Password must contain uppercase, lowercase, number, and special character'),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

// Step 3 Schema - Terms
const termsSchema = z.object({
  acceptTerms: z.boolean().refine((val) => val === true, {
    message: 'You must accept the terms and conditions'
  }),
  acceptPrivacy: z.boolean().refine((val) => val === true, {
    message: 'You must accept the privacy policy'
  }),
  acceptPopia: z.boolean().refine((val) => val === true, {
    message: 'You must accept the POPIA compliance terms'
  })
});

// Combined registration data type
type RegistrationData = z.infer<typeof companySchema> & z.infer<typeof adminSchema> & z.infer<typeof termsSchema>;

export default function MultiStepSignup() {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<Partial<RegistrationData>>({});
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Form for Step 1
  const companyForm = useForm<z.infer<typeof companySchema>>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: formData.name || '',
      domain: formData.domain || '',
      industry: formData.industry || undefined,
      size: formData.size || undefined
    }
  });

  // Form for Step 2
  const adminForm = useForm<z.infer<typeof adminSchema>>({
    resolver: zodResolver(adminSchema),
    defaultValues: {
      firstName: formData.firstName || '',
      lastName: formData.lastName || '',
      email: formData.email || '',
      password: formData.password || '',
      confirmPassword: formData.confirmPassword || ''
    }
  });

  // Form for Step 3
  const termsForm = useForm<z.infer<typeof termsSchema>>({
    resolver: zodResolver(termsSchema),
    defaultValues: {
      acceptTerms: formData.acceptTerms || false,
      acceptPrivacy: formData.acceptPrivacy || false,
      acceptPopia: formData.acceptPopia || false
    }
  });

  const registrationMutation = useMutation({
    mutationFn: async (data: RegistrationData) => {
      const response = await fetch('/api/auth/register-company', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          company: {
            name: data.name,
            domain: data.domain,
            industry: data.industry,
            size: data.size
          },
          admin: {
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
            password: data.password
          }
        })
      });
      
      const result = await response.json();
      if (!response.ok) {
        throw result;
      }
      return result;
    },
    onSuccess: () => {
      toast({
        title: 'Registration successful!',
        description: 'Please check your email to verify your domain.',
      });
      setLocation('/verify-domain');
    },
    onError: (error: any) => {
      toast({
        title: 'Registration failed',
        description: error.error?.message || 'Something went wrong. Please try again.',
        variant: 'destructive'
      });
    }
  });

  const handleStep1Submit = companyForm.handleSubmit((data) => {
    setFormData((prev) => ({ ...prev, ...data }));
    setCurrentStep(2);
  });

  const handleStep2Submit = adminForm.handleSubmit((data) => {
    setFormData((prev) => ({ ...prev, ...data }));
    setCurrentStep(3);
  });

  const handleStep3Submit = termsForm.handleSubmit((data) => {
    const finalData = { ...formData, ...data } as RegistrationData;
    registrationMutation.mutate(finalData);
  });

  const goToPreviousStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const getStepIcon = (step: number) => {
    switch (step) {
      case 1:
        return <Building2 className="w-5 h-5" />;
      case 2:
        return <User className="w-5 h-5" />;
      case 3:
        return <FileCheck className="w-5 h-5" />;
      default:
        return null;
    }
  };

  const getStepTitle = (step: number) => {
    switch (step) {
      case 1:
        return 'Company Information';
      case 2:
        return 'Admin Account';
      case 3:
        return 'Terms & Conditions';
      default:
        return '';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="mb-8">
            <Progress value={(currentStep / 3) * 100} className="h-2" />
            <div className="flex justify-between mt-4">
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  className={`flex items-center space-x-2 ${
                    step <= currentStep ? 'text-primary' : 'text-muted-foreground'
                  }`}
                >
                  <div
                    className={`rounded-full p-2 ${
                      step < currentStep
                        ? 'bg-primary text-primary-foreground'
                        : step === currentStep
                        ? 'bg-primary/20 text-primary'
                        : 'bg-muted'
                    }`}
                  >
                    {step < currentStep ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      getStepIcon(step)
                    )}
                  </div>
                  <span className="text-sm font-medium hidden sm:inline">
                    {getStepTitle(step)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <CardTitle className="text-2xl">Create Your PromptSentinel Account</CardTitle>
          <CardDescription>
            Step {currentStep} of 3: {getStepTitle(currentStep)}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {registrationMutation.isError && (
            <Alert variant="destructive" className="mb-6">
              <AlertDescription>
                {(registrationMutation.error as any)?.error?.message || 'Registration failed. Please try again.'}
              </AlertDescription>
            </Alert>
          )}

          {/* Step 1: Company Information */}
          {currentStep === 1 && (
            <form onSubmit={handleStep1Submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="company-name">Company Name</Label>
                <Input
                  id="company-name"
                  data-testid="input-company-name"
                  placeholder="Acme Corporation"
                  {...companyForm.register('name')}
                />
                {companyForm.formState.errors.name && (
                  <p className="text-sm text-red-500">{companyForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="domain">Company Domain</Label>
                <Input
                  id="domain"
                  data-testid="input-domain"
                  placeholder="acme.com"
                  {...companyForm.register('domain')}
                />
                {companyForm.formState.errors.domain && (
                  <p className="text-sm text-red-500">{companyForm.formState.errors.domain.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="industry">Industry</Label>
                <Select
                  value={companyForm.watch('industry')}
                  onValueChange={(value: any) => companyForm.setValue('industry', value)}
                >
                  <SelectTrigger id="industry" data-testid="select-industry">
                    <SelectValue placeholder="Select your industry" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="technology">Technology</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="healthcare">Healthcare</SelectItem>
                    <SelectItem value="education">Education</SelectItem>
                    <SelectItem value="retail">Retail</SelectItem>
                    <SelectItem value="manufacturing">Manufacturing</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {companyForm.formState.errors.industry && (
                  <p className="text-sm text-red-500">{companyForm.formState.errors.industry.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="size">Company Size</Label>
                <Select
                  value={companyForm.watch('size')}
                  onValueChange={(value: any) => companyForm.setValue('size', value)}
                >
                  <SelectTrigger id="size" data-testid="select-size">
                    <SelectValue placeholder="Select company size" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="small">Small (1-50 employees)</SelectItem>
                    <SelectItem value="medium">Medium (51-200 employees)</SelectItem>
                    <SelectItem value="large">Large (201-1000 employees)</SelectItem>
                    <SelectItem value="enterprise">Enterprise (1000+ employees)</SelectItem>
                  </SelectContent>
                </Select>
                {companyForm.formState.errors.size && (
                  <p className="text-sm text-red-500">{companyForm.formState.errors.size.message}</p>
                )}
              </div>

              <div className="flex justify-between pt-6">
                <Link href="/auth">
                  <Button variant="ghost" type="button">
                    Back to Login
                  </Button>
                </Link>
                <Button type="submit" data-testid="button-next-step-1">
                  Next Step
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </form>
          )}

          {/* Step 2: Admin Account */}
          {currentStep === 2 && (
            <form onSubmit={handleStep2Submit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    data-testid="input-first-name"
                    placeholder="John"
                    {...adminForm.register('firstName')}
                  />
                  {adminForm.formState.errors.firstName && (
                    <p className="text-sm text-red-500">{adminForm.formState.errors.firstName.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    data-testid="input-last-name"
                    placeholder="Doe"
                    {...adminForm.register('lastName')}
                  />
                  {adminForm.formState.errors.lastName && (
                    <p className="text-sm text-red-500">{adminForm.formState.errors.lastName.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  data-testid="input-email"
                  type="email"
                  placeholder="john.doe@acme.com"
                  {...adminForm.register('email')}
                />
                {adminForm.formState.errors.email && (
                  <p className="text-sm text-red-500">{adminForm.formState.errors.email.message}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Must match your company domain
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  data-testid="input-password"
                  type="password"
                  {...adminForm.register('password')}
                />
                <PasswordStrengthIndicator password={adminForm.watch('password')} />
                {adminForm.formState.errors.password && (
                  <p className="text-sm text-red-500">{adminForm.formState.errors.password.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  data-testid="input-confirm-password"
                  type="password"
                  {...adminForm.register('confirmPassword')}
                />
                {adminForm.formState.errors.confirmPassword && (
                  <p className="text-sm text-red-500">{adminForm.formState.errors.confirmPassword.message}</p>
                )}
              </div>

              <div className="flex justify-between pt-6">
                <Button
                  variant="outline"
                  type="button"
                  onClick={goToPreviousStep}
                  data-testid="button-back-step-2"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Previous
                </Button>
                <Button type="submit" data-testid="button-next-step-2">
                  Next Step
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </form>
          )}

          {/* Step 3: Terms & Conditions */}
          {currentStep === 3 && (
            <form onSubmit={handleStep3Submit} className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="terms"
                    data-testid="checkbox-terms"
                    checked={termsForm.watch('acceptTerms')}
                    onCheckedChange={(checked) => termsForm.setValue('acceptTerms', checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="terms" className="text-sm font-normal cursor-pointer">
                      I accept the{' '}
                      <a href="/terms" target="_blank" className="text-primary hover:underline">
                        Terms and Conditions
                      </a>
                    </Label>
                    {termsForm.formState.errors.acceptTerms && (
                      <p className="text-sm text-red-500">{termsForm.formState.errors.acceptTerms.message}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="privacy"
                    data-testid="checkbox-privacy"
                    checked={termsForm.watch('acceptPrivacy')}
                    onCheckedChange={(checked) => termsForm.setValue('acceptPrivacy', checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="privacy" className="text-sm font-normal cursor-pointer">
                      I accept the{' '}
                      <a href="/privacy" target="_blank" className="text-primary hover:underline">
                        Privacy Policy
                      </a>
                    </Label>
                    {termsForm.formState.errors.acceptPrivacy && (
                      <p className="text-sm text-red-500">{termsForm.formState.errors.acceptPrivacy.message}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="popia"
                    data-testid="checkbox-popia"
                    checked={termsForm.watch('acceptPopia')}
                    onCheckedChange={(checked) => termsForm.setValue('acceptPopia', checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="popia" className="text-sm font-normal cursor-pointer">
                      I acknowledge compliance with{' '}
                      <a href="/popia" target="_blank" className="text-primary hover:underline">
                        POPIA Requirements
                      </a>
                    </Label>
                    {termsForm.formState.errors.acceptPopia && (
                      <p className="text-sm text-red-500">{termsForm.formState.errors.acceptPopia.message}</p>
                    )}
                  </div>
                </div>
              </div>

              <Alert>
                <AlertDescription>
                  By creating an account, you confirm that your organization agrees to use PromptSentinel
                  for AI governance and compliance monitoring in accordance with South African regulations.
                </AlertDescription>
              </Alert>

              <div className="flex justify-between pt-6">
                <Button
                  variant="outline"
                  type="button"
                  onClick={goToPreviousStep}
                  disabled={registrationMutation.isPending}
                  data-testid="button-back-step-3"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Previous
                </Button>
                <Button
                  type="submit"
                  disabled={registrationMutation.isPending}
                  data-testid="button-submit"
                >
                  {registrationMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      Create Account
                      <CheckCircle className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}