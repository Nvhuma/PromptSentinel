import { useQuery } from "@tanstack/react-query";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BookOpen, CheckCircle, Clock } from "lucide-react";

interface TrainingModule {
  id: string;
  title: string;
  description?: string;
  passingScore: number;
}

interface Completion {
  moduleId: string;
  passed: boolean;
  score: number;
}

export default function Training() {
  const { data: modules, isLoading: modulesLoading } = useQuery<TrainingModule[]>({
    queryKey: ["/api/training/modules"],
  });

  const { data: completions, isLoading: completionsLoading } = useQuery<Completion[]>({
    queryKey: ["/api/training/completions"],
  });

  const getCompletionStatus = (moduleId: string) => {
    if (!completions) return null;
    return completions.find((c) => c.moduleId === moduleId);
  };

  if (modulesLoading || completionsLoading) {
    return (
      <MainLayout title="Training Center" subtitle="Complete AI governance training modules">
        <div className="space-y-4" data-testid="training-loading">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-muted rounded w-1/3"></div>
                  <div className="h-3 bg-muted rounded w-2/3"></div>
                  <div className="h-2 bg-muted rounded w-full"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Training Center" subtitle="Complete AI governance training modules">
      <div className="space-y-6" data-testid="training-content">
        <div className="flex items-center space-x-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <span className="font-medium">Available Training Modules</span>
        </div>

        {!modules || modules.length === 0 ? (
          <Alert>
            <Clock className="h-4 w-4" />
            <AlertDescription>
              No training modules available yet. Check back later for new content.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-4">
            {modules.map((module: any) => {
              const completion = getCompletionStatus(module.id);
              const isCompleted = completion && completion.passed;
              const completionPercentage = completion ? (completion.passed ? 100 : 50) : 0;

              return (
                <Card key={module.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg flex items-center space-x-2">
                          <span data-testid={`module-title-${module.id}`}>{module.title}</span>
                          {isCompleted && (
                            <CheckCircle className="h-5 w-5 text-green-500" data-testid={`module-completed-${module.id}`} />
                          )}
                        </CardTitle>
                        {module.description && (
                          <p className="text-muted-foreground mt-1" data-testid={`module-description-${module.id}`}>
                            {module.description}
                          </p>
                        )}
                      </div>
                      <Badge 
                        variant={isCompleted ? "default" : "secondary"}
                        data-testid={`module-status-${module.id}`}
                      >
                        {isCompleted ? "Completed" : completion ? "In Progress" : "Not Started"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Progress</span>
                          <span data-testid={`module-progress-${module.id}`}>{completionPercentage}%</span>
                        </div>
                        <Progress value={completionPercentage} className="h-2" />
                      </div>
                      
                      {completion && (
                        <div className="text-sm text-muted-foreground" data-testid={`module-score-${module.id}`}>
                          {completion.passed 
                            ? `Passed with ${completion.score}% (Required: ${module.passingScore}%)`
                            : `Score: ${completion.score}% (Required: ${module.passingScore}%)`
                          }
                        </div>
                      )}
                      
                      <Button 
                        variant={isCompleted ? "outline" : "default"}
                        data-testid={`button-start-module-${module.id}`}
                        onClick={() => window.location.href = `/training/${module.id}`}
                      >
                        {isCompleted ? "Review Module" : completion ? "Continue" : "Start Module"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
