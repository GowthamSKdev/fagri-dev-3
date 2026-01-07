import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Search, AlertCircle } from "lucide-react";

export default function AuditQueue() {
  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Audit Queue</h1>
          <p className="text-sm text-slate-600 mt-1">Projects waiting for your review</p>
        </div>

        <Card className="border-slate-200">
          <CardContent className="py-12 text-center">
            <Search className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No projects in audit queue</p>
            <p className="text-xs text-slate-400 mt-2">Projects will appear here when they're ready for inspection</p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
