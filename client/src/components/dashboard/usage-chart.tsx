import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartLine } from "lucide-react";

export default function UsageChart() {
  return (
    <Card data-testid="usage-chart">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">AI Tool Usage Trends</CardTitle>
          <Select defaultValue="7days">
            <SelectTrigger className="w-32" data-testid="select-timeframe">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7days">Last 7 days</SelectItem>
              <SelectItem value="30days">Last 30 days</SelectItem>
              <SelectItem value="90days">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div 
          className="h-64 bg-muted/30 rounded-lg flex items-center justify-center border-2 border-dashed border-muted-foreground/25"
          data-testid="chart-placeholder"
        >
          <div className="text-center">
            <ChartLine className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">Usage Trends Visualization</p>
            <p className="text-sm text-muted-foreground/75 mt-1">Chart integration coming soon</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
