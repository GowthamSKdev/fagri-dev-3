import { Layout } from "@/components/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserCog, Mail, Phone, Fingerprint, Calendar, ArrowLeft, BarChart3, MessageSquare } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { format } from "date-fns";

interface Manager {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  digitalFingerprintId?: string;
  profileImageUrl?: string;
  assignedAt?: string;
}

export default function InspectorMyManager() {
  const { currentLanguage } = useLanguage();
  const [, navigate] = useLocation();

  const { data, isLoading } = useQuery<{ manager: Manager | null; message?: string }>({
    queryKey: ['/api/certification/my-manager'],
  });

  const manager = data?.manager;

  const getInitials = (firstName?: string, lastName?: string) => {
    const first = firstName?.charAt(0) || '';
    const last = lastName?.charAt(0) || '';
    return (first + last).toUpperCase() || 'TM';
  };

  return (
    <Layout>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header - Pastel design */}
        <Card className="border-l-4 border-l-blue-400 bg-gradient-to-r from-blue-50 to-white shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                data-testid="button-back"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div className="flex-1">
                <h1 className="text-2xl font-bold text-gray-900">
                  {currentLanguage === 'it' ? 'Il Mio Team Manager' : 'My Team Manager'}
                </h1>
                <p className="text-gray-600">
                  {currentLanguage === 'it' ? 'Il Tuo Responsabile del Team di Certificazione' : 'Your Certification Team Supervisor'}
                </p>
              </div>
              {manager && (
                <button
                  onClick={() => navigate(`/director/managers/${manager.id}`)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium"
                  data-testid="button-team-dashboard"
                >
                  <BarChart3 className="w-4 h-4" />
                  {currentLanguage === 'it' ? 'Dashboard Team' : 'Team Dashboard'}
                </button>
              )}
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <Card className="bg-white shadow-sm border border-gray-100">
            <CardContent className="p-12 text-center">
              <div className="animate-pulse flex flex-col items-center gap-4">
                <div className="w-24 h-24 bg-gray-200 rounded-full"></div>
                <div className="h-6 w-48 bg-gray-200 rounded"></div>
                <div className="h-4 w-32 bg-gray-200 rounded"></div>
              </div>
            </CardContent>
          </Card>
        ) : !manager ? (
          <Card className="bg-white shadow-sm border border-amber-200">
            <CardContent className="p-12 text-center">
              <UserCog className="w-16 h-16 text-amber-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-amber-800 mb-2">
                {currentLanguage === 'it' ? 'Nessun Manager Assegnato' : 'No Manager Assigned'}
              </h3>
              <p className="text-amber-600">
                {currentLanguage === 'it' 
                  ? 'Non sei ancora stato assegnato a un team. Contatta il direttore della certificazione.'
                  : 'You have not been assigned to a team yet. Please contact the certification director.'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-white shadow-sm border border-gray-100 overflow-hidden">
            {/* Manager Profile Header - Pastel style */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 border-b border-gray-100">
              <div className="flex items-center gap-5">
                <Avatar className="w-20 h-20 border-4 border-white shadow-md">
                  <AvatarImage src={manager.profileImageUrl || undefined} />
                  <AvatarFallback className="text-xl font-bold bg-blue-100 text-blue-700">
                    {getInitials(manager.firstName, manager.lastName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h2 className="text-2xl font-bold text-gray-900 mb-1">
                    {manager.firstName} {manager.lastName}
                  </h2>
                  <Badge className="bg-blue-100 text-blue-700 border border-blue-200">
                    <UserCog className="w-3 h-3 mr-1" />
                    {currentLanguage === 'it' ? 'Responsabile' : 'Supervisor'}
                  </Badge>
                </div>
                <Button
                  onClick={() => navigate('/my-communication')}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  data-testid="button-message-manager"
                >
                  <MessageSquare className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'Invia Messaggio' : 'Send Message'}
                </Button>
              </div>
            </div>
            
            {/* Contact Info - White cards with subtle styling */}
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-3 p-4 bg-white rounded-lg border border-gray-200 shadow-sm">
                  <div className="p-2 bg-blue-50 rounded-lg">
                    <Mail className="w-5 h-5 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Email</p>
                    <p className="font-medium text-gray-900">{manager.email}</p>
                  </div>
                </div>
                
                {manager.phoneNumber && (
                  <div className="flex items-center gap-3 p-4 bg-white rounded-lg border border-gray-200 shadow-sm">
                    <div className="p-2 bg-emerald-50 rounded-lg">
                      <Phone className="w-5 h-5 text-emerald-500" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">
                        {currentLanguage === 'it' ? 'Telefono' : 'Phone'}
                      </p>
                      <p className="font-medium text-gray-900">{manager.phoneNumber}</p>
                    </div>
                  </div>
                )}
                
                {manager.digitalFingerprintId && (
                  <div className="flex items-center gap-3 p-4 bg-white rounded-lg border border-gray-200 shadow-sm">
                    <div className="p-2 bg-purple-50 rounded-lg">
                      <Fingerprint className="w-5 h-5 text-purple-500" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Digital Fingerprint</p>
                      <p className="font-mono text-sm text-gray-900">{manager.digitalFingerprintId}</p>
                    </div>
                  </div>
                )}
                
                {manager.assignedAt && (
                  <div className="flex items-center gap-3 p-4 bg-white rounded-lg border border-gray-200 shadow-sm">
                    <div className="p-2 bg-amber-50 rounded-lg">
                      <Calendar className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">
                        {currentLanguage === 'it' ? 'Nel team dal' : 'In team since'}
                      </p>
                      <p className="font-medium text-gray-900">
                        {format(new Date(manager.assignedAt), 'dd/MM/yyyy')}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
