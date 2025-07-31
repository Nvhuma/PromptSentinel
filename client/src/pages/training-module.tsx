import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BookOpen, ChevronLeft, ChevronRight, Trophy, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface TrainingSection {
  title: string;
  content: string;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
}

export default function TrainingModule() {
  const [, params] = useRoute("/training/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [currentSection, setCurrentSection] = useState(0);
  const [isQuizMode, setIsQuizMode] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [quizScore, setQuizScore] = useState(0);

  // Fetch module data
  const { data: module, isLoading } = useQuery<any>({
    queryKey: [`/api/training/modules/${params?.id}`],
    enabled: !!params?.id,
  });

  // Check for existing completion
  const { data: completions } = useQuery<any[]>({
    queryKey: ["/api/training/completions"],
  });

  const existingCompletion = completions?.find((c: any) => c.moduleId === params?.id);

  // Submit completion mutation
  const submitCompletionMutation = useMutation({
    mutationFn: async (data: { moduleId: string; score: number; passed: boolean; answers: Record<number, number> }) => {
      const res = await apiRequest("POST", "/api/training/complete", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/training/completions"] });
      toast({
        title: "Training Completed",
        description: `You scored ${quizScore}%`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const sections: TrainingSection[] = module?.content?.sections || [];
  const questions: QuizQuestion[] = module?.quizQuestions || [];
  const totalSections = sections.length;
  const totalQuestions = questions.length;

  const handleNextSection = () => {
    if (currentSection < totalSections - 1) {
      setCurrentSection(currentSection + 1);
    } else if (!isQuizMode) {
      setIsQuizMode(true);
      setCurrentQuestion(0);
    }
  };

  const handlePreviousSection = () => {
    if (isQuizMode && currentQuestion === 0) {
      setIsQuizMode(false);
      setCurrentSection(totalSections - 1);
    } else if (isQuizMode) {
      setCurrentQuestion(Math.max(0, currentQuestion - 1));
    } else {
      setCurrentSection(Math.max(0, currentSection - 1));
    }
  };

  const handleAnswerSelect = (answer: number) => {
    setSelectedAnswer(answer);
    setAnswers({ ...answers, [currentQuestion]: answer });
  };

  const handleNextQuestion = () => {
    if (selectedAnswer !== null) {
      setAnswers({ ...answers, [currentQuestion]: selectedAnswer });
      
      if (currentQuestion < totalQuestions - 1) {
        setCurrentQuestion(currentQuestion + 1);
        setSelectedAnswer(answers[currentQuestion + 1] || null);
      } else {
        // Calculate score
        calculateAndSubmitScore();
      }
    }
  };

  const calculateAndSubmitScore = () => {
    let correctCount = 0;
    questions.forEach((q, index) => {
      if (answers[index] === q.correctAnswer) {
        correctCount++;
      }
    });
    
    const score = Math.round((correctCount / totalQuestions) * 100);
    setQuizScore(score);
    setShowResult(true);
    
    const passed = score >= (module?.passingScore || 80);
    
    // Submit completion
    if (params?.id) {
      submitCompletionMutation.mutate({
        moduleId: params.id,
        score,
        passed,
        answers,
      });
    }
  };

  const progress = isQuizMode 
    ? ((currentQuestion + 1) / (totalQuestions + totalSections)) * 100 + (totalSections / (totalQuestions + totalSections)) * 100
    : ((currentSection + 1) / (totalSections + totalQuestions)) * 100;

  if (isLoading) {
    return (
      <MainLayout title="Loading..." subtitle="Please wait">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-muted rounded w-1/3"></div>
          <div className="h-3 bg-muted rounded w-2/3"></div>
        </div>
      </MainLayout>
    );
  }

  if (!module) {
    return (
      <MainLayout title="Module Not Found" subtitle="Training module not available">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            The requested training module could not be found.
          </AlertDescription>
        </Alert>
        <Button onClick={() => setLocation("/training")} className="mt-4">
          Back to Training Center
        </Button>
      </MainLayout>
    );
  }

  return (
    <MainLayout title={module.title} subtitle={module.description}>
      <div className="max-w-4xl mx-auto space-y-6" data-testid="training-module-content">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Progress</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Content */}
        {!showResult && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BookOpen className="h-5 w-5" />
                <span>
                  {isQuizMode 
                    ? `Question ${currentQuestion + 1} of ${totalQuestions}`
                    : `Section ${currentSection + 1} of ${totalSections}: ${sections[currentSection]?.title}`
                  }
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {!isQuizMode ? (
                <div className="prose max-w-none" data-testid={`section-content-${currentSection}`}>
                  <p className="text-foreground whitespace-pre-wrap">{sections[currentSection]?.content}</p>
                </div>
              ) : (
                <div className="space-y-6" data-testid={`quiz-question-${currentQuestion}`}>
                  <h3 className="text-lg font-medium">{questions[currentQuestion]?.question}</h3>
                  <RadioGroup value={selectedAnswer?.toString()} onValueChange={(v) => handleAnswerSelect(parseInt(v))}>
                    {questions[currentQuestion]?.options.map((option, index) => (
                      <div key={index} className="flex items-center space-x-2 p-3 rounded-lg hover:bg-muted">
                        <RadioGroupItem value={index.toString()} id={`option-${index}`} />
                        <Label htmlFor={`option-${index}`} className="cursor-pointer flex-1">
                          {option}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
              )}

              {/* Navigation */}
              <div className="flex justify-between pt-4">
                <Button 
                  variant="outline" 
                  onClick={handlePreviousSection}
                  disabled={currentSection === 0 && !isQuizMode}
                  data-testid="button-previous"
                >
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Previous
                </Button>
                
                {!isQuizMode ? (
                  <Button onClick={handleNextSection} data-testid="button-next">
                    {currentSection === totalSections - 1 ? "Start Quiz" : "Next"}
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </Button>
                ) : (
                  <Button 
                    onClick={handleNextQuestion}
                    disabled={selectedAnswer === null}
                    data-testid="button-next-question"
                  >
                    {currentQuestion === totalQuestions - 1 ? "Submit Quiz" : "Next Question"}
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Results */}
        {showResult && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Trophy className="h-5 w-5 text-yellow-500" />
                <span>Quiz Results</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center space-y-4" data-testid="quiz-results">
                <div className="text-6xl font-bold">
                  {quizScore}%
                </div>
                <div className="text-xl">
                  {quizScore >= (module.passingScore || 80) ? (
                    <span className="text-green-600">Congratulations! You passed!</span>
                  ) : (
                    <span className="text-red-600">You need {module.passingScore || 80}% to pass. Please try again.</span>
                  )}
                </div>
                <div className="text-muted-foreground">
                  You answered {Math.round((quizScore / 100) * totalQuestions)} out of {totalQuestions} questions correctly.
                </div>
              </div>

              <div className="flex justify-center space-x-4">
                <Button 
                  variant="outline" 
                  onClick={() => setLocation("/training")}
                  data-testid="button-back-to-training"
                >
                  Back to Training Center
                </Button>
                {quizScore < (module.passingScore || 80) && (
                  <Button 
                    onClick={() => {
                      setShowResult(false);
                      setIsQuizMode(false);
                      setCurrentSection(0);
                      setCurrentQuestion(0);
                      setAnswers({});
                      setSelectedAnswer(null);
                    }}
                    data-testid="button-retry"
                  >
                    Retry Module
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Existing Completion Alert */}
        {existingCompletion && !showResult && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You have already completed this module with a score of {existingCompletion.score}%.
              {existingCompletion.passed ? " (Passed)" : " (Failed)"}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </MainLayout>
  );
}