import { useQuery } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Mail, Award, ClipboardCheck, Clock } from "lucide-react";
import { format } from "date-fns";

interface TeamMember {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  alphag8IdKey: string;
  activeProjects: number;
  completedProjects: number;
  totalCO2Certified: string;
  joinedAt: string;
}

interface ActivityLog {
  id: number;
  projectId: number;
  projectName: string;
  companyName: string;
  activityType: string;
  timestamp: string;
  details: string;
}

export default function PersonalSheet() {
  const [, params] = useRoute("/director/team/:id");
  const [, setLocation] = useLocation();
  const memberId = params?.id;

  const { data: member, isLoading: loadingMember } = useQuery<TeamMember>({
    queryKey: [`/api/director/team-members/${memberId}`],
    enabled: !!memberId,
  });

  const { data: activityLogs, isLoading: loadingLogs } = useQuery<ActivityLog[]>({
    queryKey: [`/api/director/team-members/${memberId}/logs`],
    enabled: !!memberId,
  });

  const getRoleBadge = (role: string) => {
    const badges = {
      certification_manager: { label: 'Manager', color: 'bg-blue-100 text-blue-700 border-blue-200' },
      certification_inspector: { label: 'Inspector', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
      certification_team: { label: 'Team Member', color: 'bg-gray-100 text-gray-700 border-gray-200' },
    };
    const badge = badges[role as keyof typeof badges] || { label: role, color: 'bg-gray-100 text-gray-600' };
    return (
      <span className={`px-3 py-1.5 rounded-full text-sm font-medium border ${badge.color}`}>
        {badge.label}
      </span>
    );
  };

  if (loadingMember) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Team member not found</p>
          <Button onClick={() => setLocation('/director/team')} className="mt-4">
            Back to Team
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto">
            <Button
              variant="ghost"
              onClick={() => setLocation('/director/team')}
              className="mb-6"
              data-testid="button-back-to-team"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Team
            </Button>

            <div className="mb-8">
              <div className="flex items-center gap-4 mb-4">
                <h1 className="text-3xl font-bold text-gray-900">
                  {member.firstName} {member.lastName}
                </h1>
                {getRoleBadge(member.role)}
              </div>
              <div className="flex items-center gap-6 text-gray-600">
                <span className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  {member.email}
                </span>
                <span>DF: {member.alphag8IdKey}</span>
                <span>Joined: {format(new Date(member.joinedAt), 'dd.MM.yyyy')}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6 mb-8">
              <Card className="border-blue-200 bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-600">Active Projects</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="text-3xl font-bold text-blue-600">{member.activeProjects}</div>
                    <ClipboardCheck className="h-8 w-8 text-blue-400" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-emerald-200 bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-600">Completed Projects</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="text-3xl font-bold text-emerald-600">{member.completedProjects}</div>
                    <Award className="h-8 w-8 text-emerald-400" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-purple-200 bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-600">Total CO₂ Certified</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-purple-600">{member.totalCO2Certified} kg</div>
                </CardContent>
              </Card>
            </div>

            <Card className="border-gray-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingLogs ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
                  </div>
                ) : activityLogs && activityLogs.length > 0 ? (
                  <div className="space-y-3">
                    {activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-4 border border-gray-200 rounded-lg"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <h4 className="font-semibold text-gray-900">{log.projectName}</h4>
                            <p className="text-sm text-gray-600">{log.companyName}</p>
                          </div>
                          <span className="text-xs text-gray-500">
                            {format(new Date(log.timestamp), 'dd.MM.yyyy HH:mm')}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700">{log.details}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 py-8">No recent activity</p>
                )}
              </CardContent>
            </Card>
      </div>
    </Layout>
  );
}
