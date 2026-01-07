import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileCheck } from "lucide-react";

export default function CompletedAudits() {
  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Completed Audits</h1>
          <p className="text-sm text-slate-600 mt-1">Your inspection history</p>
        </div>

        <Card className="border-slate-200">
          <CardContent className="py-12 text-center">
            <FileCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No completed audits yet</p>
            <p className="text-xs text-slate-400 mt-2">Your completed inspections will appear here</p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
