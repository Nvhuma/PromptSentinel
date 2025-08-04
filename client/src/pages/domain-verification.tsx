import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

export default function DomainVerificationPage() {
  const [, setLocation] = useLocation();
  const searchParams = useSearch();
  const token = new URLSearchParams(searchParams).get("token");
  
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No verification token provided");
      return;
    }

    const verifyDomain = async () => {
      try {
        const response = await apiRequest("GET", `/api/tenants/verify?token=${token}`);
        const data = await response.json();
        setStatus("success");
        setMessage(data.message || "Domain verified successfully!");
      } catch (error: any) {
        setStatus("error");
        setMessage(error.message || "Failed to verify domain");
      }
    };

    verifyDomain();
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-blue-50 dark:from-gray-900 dark:to-gray-800 p-4">
      <Card className="w-full max-w-md shadow-xl" data-testid="card-verification">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-12 h-12 rounded-full flex items-center justify-center">
            {status === "loading" && (
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            )}
            {status === "success" && (
              <div className="bg-green-100 dark:bg-green-900 rounded-full p-3">
                <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            )}
            {status === "error" && (
              <div className="bg-red-100 dark:bg-red-900 rounded-full p-3">
                <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
            )}
          </div>
          <CardTitle className="text-2xl">
            {status === "loading" && "Verifying Domain..."}
            {status === "success" && "Domain Verified!"}
            {status === "error" && "Verification Failed"}
          </CardTitle>
          <CardDescription>
            {status === "loading" && "Please wait while we verify your domain"}
            {status === "success" && "Your organization is now active"}
            {status === "error" && "We couldn't verify your domain"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <Alert variant={status === "error" ? "destructive" : "default"}>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          
          {status !== "loading" && (
            <div className="text-center">
              <Button
                onClick={() => setLocation("/login")}
                className="w-full"
                data-testid="button-continue"
              >
                {status === "success" ? "Continue to Login" : "Return to Login"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}