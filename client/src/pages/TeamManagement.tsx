import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/contexts/LanguageContext";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, UserCog, ClipboardCheck, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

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

export default function TeamManagement() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();

  const { data: teamMembers, isLoading } = useQuery<TeamMember[]>({
    queryKey: ['/api/director/team-members'],
  });

  const stats = {
    active: teamMembers?.length || 0,
    suspended: 0,
    blocked: 0,
    total: teamMembers?.length || 0,
  };

  const getRoleBadge = (role: string) => {
    const badges = {
      certification_manager: { label: 'Manager', color: 'bg-blue-100 text-blue-700 border-blue-200' },
      certification_inspector: { label: 'Inspector', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
      certification_team: { label: 'Team Member', color: 'bg-slate-100 text-slate-700 border-slate-200' },
    };
    const badge = badges[role as keyof typeof badges] || { label: role, color: 'bg-slate-100 text-slate-600' };
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${badge.color}`}>
        {badge.label}
      </span>
    );
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Professional Header with Background Image - Banking Style */}
        <div 
          className="relative rounded-2xl overflow-hidden shadow-2xl"
          style={{
            backgroundImage: `url('/cow-field.jpg')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            minHeight: '280px'
          }}
        >
          {/* Gradient overlay - dark at top for text readability */}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/70 via-slate-900/30 via-30% to-transparent" />
          
          {/* Content */}
          <div className="relative z-10 p-8">
            <div className="flex items-center space-x-4 mb-6">
              <div className="p-3 bg-white/20 rounded-xl border border-white/30 shadow-lg">
                <Users className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white mb-1 drop-shadow-lg">
                  Team Management
                </h1>
                <p className="text-white/90 text-sm drop-shadow-md">
                  Complete overview of all certification team members and their performance
                </p>
              </div>
            </div>

            {/* Stats Grid - Glassmorphism Style */}
            <div className="grid grid-cols-4 gap-4 max-w-4xl">
              <div className="relative bg-white/20 border border-white/30 rounded-xl p-5 shadow-lg overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-slate-800/60 via-slate-800/30 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-white/90 drop-shadow-lg font-medium">Active Members</div>
                    <Users className="h-5 w-5 text-emerald-300" />
                  </div>
                  <div className="text-3xl font-bold text-white drop-shadow-lg">{stats.active}</div>
                </div>
              </div>

              <div className="relative bg-white/20 border border-white/30 rounded-xl p-5 shadow-lg overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-slate-800/60 via-slate-800/30 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-white/90 drop-shadow-lg font-medium">Suspended</div>
                    <ClipboardCheck className="h-5 w-5 text-amber-300" />
                  </div>
                  <div className="text-3xl font-bold text-white drop-shadow-lg">{stats.suspended}</div>
                </div>
              </div>

              <div className="relative bg-white/20 border border-white/30 rounded-xl p-5 shadow-lg overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-slate-800/60 via-slate-800/30 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-white/90 drop-shadow-lg font-medium">Blocked</div>
                    <UserCog className="h-5 w-5 text-red-300" />
                  </div>
                  <div className="text-3xl font-bold text-white drop-shadow-lg">{stats.blocked}</div>
                </div>
              </div>

              <div className="relative bg-white/20 border border-white/30 rounded-xl p-5 shadow-lg overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-slate-800/60 via-slate-800/30 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-white/90 drop-shadow-lg font-medium">Total</div>
                    <Award className="h-5 w-5 text-blue-300" />
                  </div>
                  <div className="text-3xl font-bold text-white drop-shadow-lg">{stats.total}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Team Members List */}
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-slate-900">All Team Members</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
              </div>
            ) : (
              <div className="space-y-3">
                {teamMembers?.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-4 border border-slate-200 rounded-lg hover:border-emerald-300 hover:bg-emerald-50/30 transition-all"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {member.firstName} {member.lastName}
                        </h3>
                        {getRoleBadge(member.role)}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-slate-600">
                        <span>Email: {member.email}</span>
                        <span>DF: {member.alphag8IdKey}</span>
                        <span className="flex items-center gap-1">
                          <ClipboardCheck className="h-4 w-4" />
                          Active: {member.activeProjects}
                        </span>
                        <span className="flex items-center gap-1">
                          <Award className="h-4 w-4" />
                          Completed: {member.completedProjects}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLocation(`/director/team/${member.id}`)}
                      data-testid={`button-view-profile-${member.id}`}
                    >
                      View Profile
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
