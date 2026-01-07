import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, BarChart3, TrendingUp } from "lucide-react";

export default function InspectorReports() {
  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Reports & Analytics</h1>
          <p className="text-sm text-slate-600 mt-1">Your performance metrics and statistics</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                Total Audits
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-slate-900">0</p>
              <p className="text-xs text-slate-500 mt-1">This month</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-blue-600" />
                Completion Rate
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-slate-900">0%</p>
              <p className="text-xs text-slate-500 mt-1">Average</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-slate-900">-</p>
              <p className="text-xs text-slate-500 mt-1">Trend</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-slate-200">
          <CardContent className="py-12 text-center">
            <PieChart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No data available yet</p>
            <p className="text-xs text-slate-400 mt-2">Start completing audits to see your performance metrics</p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
