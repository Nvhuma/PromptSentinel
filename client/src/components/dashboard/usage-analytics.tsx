import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar,
  PieChart, 
  Pie, 
  Cell,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from "recharts";
import { ChartLine, BarChart3, PieChartIcon } from "lucide-react";

interface UsageLog {
  id: string;
  aiTool: string;
  timestamp: string;
  hasPiiData: boolean;
}

export default function UsageAnalytics() {
  // Fetch AI usage data
  const { data: usageLogs } = useQuery<UsageLog[]>({
    queryKey: ["/api/ai-usage"],
  });

  // Fetch organization stats
  const { data: stats } = useQuery({
    queryKey: ["/api/dashboard/stats"],
  });

  // Process data for charts
  const processUsageByTool = () => {
    if (!usageLogs) return [];
    
    const toolCounts: Record<string, number> = {};
    usageLogs.forEach((log) => {
      toolCounts[log.aiTool] = (toolCounts[log.aiTool] || 0) + 1;
    });
    
    return Object.entries(toolCounts).map(([tool, count]) => ({
      name: tool.charAt(0).toUpperCase() + tool.slice(1),
      value: count,
    }));
  };

  const processUsageOverTime = () => {
    if (!usageLogs) return [];
    
    const dailyUsage: Record<string, number> = {};
    const last7Days = [...Array(7)].map((_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - i);
      return date.toISOString().split('T')[0];
    }).reverse();
    
    // Initialize with zeros
    last7Days.forEach(date => {
      dailyUsage[date] = 0;
    });
    
    // Count usage per day
    usageLogs.forEach((log) => {
      const date = new Date(log.timestamp).toISOString().split('T')[0];
      if (dailyUsage.hasOwnProperty(date)) {
        dailyUsage[date]++;
      }
    });
    
    return last7Days.map(date => ({
      date: new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
      usage: dailyUsage[date],
    }));
  };

  const processViolationsByType = () => {
    if (!usageLogs) return [];
    
    const violations: Record<string, number> = {
      'PII Detected': 0,
      'Unauthorized Tool': 0,
      'Policy Violation': 0,
    };
    
    usageLogs.forEach((log) => {
      if (log.hasPiiData) {
        violations['PII Detected']++;
      }
      // Add logic for other violation types based on your business rules
    });
    
    return Object.entries(violations).map(([type, count]) => ({
      name: type,
      value: count,
    }));
  };

  const usageByTool = processUsageByTool();
  const usageOverTime = processUsageOverTime();
  const violationsByType = processViolationsByType();

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  return (
    <div className="grid gap-6">
      {/* Usage Over Time */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <ChartLine className="h-5 w-5" />
            <span>AI Usage Trend (Last 7 Days)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={usageOverTime}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="usage" 
                stroke="#8884d8" 
                name="AI Tool Usage"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Usage by Tool */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <PieChartIcon className="h-5 w-5" />
              <span>Usage by AI Tool</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={usageByTool}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {usageByTool.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Violations by Type */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BarChart3 className="h-5 w-5" />
              <span>Violations by Type</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={violationsByType}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#ff6b6b" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}