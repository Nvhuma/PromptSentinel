import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FileCheck, Download, Shield } from "lucide-react";
import { format } from "date-fns";
import PDFExport from "@/components/compliance/pdf-export";

interface ComplianceReport {
  id: string;
  reportType: string;
  dateRange: {
    start: string;
    end: string;
  };
  createdAt: string;
}

export default function Compliance() {
  const { user } = useAuth();
  const { data: reports, isLoading } = useQuery<ComplianceReport[]>({
    queryKey: ["/api/compliance/reports"],
    enabled: Boolean(user && ['super_admin', 'security_admin'].includes(user.role)),
  });

  if (!user || !['super_admin', 'security_admin'].includes(user.role)) {
    return (
      <MainLayout title="Compliance Reports" subtitle="Access denied">
        <Alert>
          <Shield className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access compliance reports.
          </AlertDescription>
        </Alert>
      </MainLayout>
    );
  }

  if (isLoading) {
    return (
      <MainLayout title="Compliance Reports" subtitle="Generate and view POPIA/GDPR compliance reports">
        <div className="space-y-4" data-testid="compliance-loading">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-muted rounded w-1/3"></div>
                  <div className="h-3 bg-muted rounded w-2/3"></div>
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
    <MainLayout title="Compliance Reports" subtitle="Generate and view POPIA/GDPR compliance reports">
      <div className="space-y-6" data-testid="compliance-content">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <FileCheck className="h-5 w-5 text-primary" />
            <span className="font-medium">Compliance Reports</span>
          </div>
          <Button data-testid="button-generate-report">
            <Download className="h-4 w-4 mr-2" />
            Generate Report
          </Button>
        </div>

        {!reports || reports.length === 0 ? (
          <Alert>
            <FileCheck className="h-4 w-4" />
            <AlertDescription>
              No compliance reports generated yet. Create your first report to track POPIA and GDPR compliance.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-4">
            {reports.map((report: any) => (
              <Card key={report.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg" data-testid={`report-type-${report.id}`}>
                        {report.reportType.replace("_", " ").replace(/\b\w/g, (l: string) => l.toUpperCase())} Report
                      </CardTitle>
                      <p className="text-muted-foreground mt-1" data-testid={`report-date-range-${report.id}`}>
                        {format(new Date(report.dateRange.start), "MMM d, yyyy")} - {format(new Date(report.dateRange.end), "MMM d, yyyy")}
                      </p>
                    </div>
                    <Badge variant="outline" data-testid={`report-status-${report.id}`}>
                      Complete
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground" data-testid={`report-generated-${report.id}`}>
                      Generated {format(new Date(report.createdAt), "MMM d, yyyy 'at' h:mm a")}
                    </div>
                    <PDFExport reportId={report.id} reportType={report.reportType} />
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
