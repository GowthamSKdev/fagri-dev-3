import { useState } from 'react';
import { useLocation } from 'wouter';
import { Layout } from '@/components/Layout';
import AccountsListView from '@/components/AccountsListView';
import { EmployeeAccountModal } from '@/components/EmployeeAccountModal';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, Activity, AlertTriangle, Eye } from 'lucide-react';
import { useLanguage } from '@/hooks/useLanguage';
import { useToast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';

export default function EmployeeAccountsPage() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  const [showEmployeeInvitationModal, setShowEmployeeInvitationModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [showEmployeeDetails, setShowEmployeeDetails] = useState(false);

  // Fetch employee activities for details modal
  const { data: employeeActivities = [] } = useQuery({
    queryKey: ['/api/activities', selectedEmployee?.id],
    enabled: !!selectedEmployee?.id
  });

  const handleShowEmployeeDetails = (employee: any) => {
    setSelectedEmployee(employee);
    setShowEmployeeDetails(true);
  };

  const handleSuspendEmployee = async (employeeId: string) => {
    try {
      const response = await fetch(`/api/admin/employees/${employeeId}/suspend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) throw new Error('Failed to suspend employee');

      // Invalidate query to refresh list
      await queryClient.invalidateQueries({ queryKey: ['/api/admin/employees', 'internal'] });

      toast({
        title: t('success'),
        description: t('employeeSuspended'),
      });
    } catch (error) {
      console.error('Error suspending employee:', error);
      toast({
        title: t('error'),
        description: t('failedToSuspendEmployee'),
        variant: 'destructive'
      });
    }
  };

  const formatLocalDateTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <Layout>
      <div className="min-h-screen bg-gray-50">
        <AccountsListView
          variant="employee"
          onInviteClick={() => setShowEmployeeInvitationModal(true)}
          onEmployeeClick={(employee) => setLocation(`/my-companies?employeeId=${employee.id}`)}
          onMonitorClick={handleShowEmployeeDetails}
          onSuspendClick={handleSuspendEmployee}
        />

        {/* Employee Details Modal */}
        <Dialog open={showEmployeeDetails} onOpenChange={setShowEmployeeDetails}>
          <DialogContent className="sm:max-w-[900px] max-h-[95vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center text-xl font-semibold text-banking-text">
                <Shield className="mr-2 h-5 w-5 text-blue-600" />
                {t('employeeDetails')}
              </DialogTitle>
              <DialogDescription>
                {t('employeeInformationAndActivity')}
              </DialogDescription>
            </DialogHeader>

            {selectedEmployee && (
              <div className="space-y-6">
                {/* Employee Header */}
                <div className="border-l-4 border-blue-500 pl-4 bg-blue-50 p-4 rounded-r-lg">
                  <h2 className="text-2xl font-bold text-blue-900">
                    {selectedEmployee.firstName} {selectedEmployee.lastName}
                  </h2>
                  <p className="text-blue-700">{selectedEmployee.email}</p>
                </div>

                {/* Employee Info Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <Shield className="mr-2 h-4 w-4 text-blue-600" />
                      {t('accountInformation')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Digital Fingerprint</p>
                        <p className="text-slate-900 font-mono">{selectedEmployee.alphag8IdKey || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('role')}</p>
                        <p className="text-slate-900">{selectedEmployee.role}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('telefono')}</p>
                        <p className="text-slate-900">{selectedEmployee.phoneNumber || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Codice Fiscale</p>
                        <p className="text-slate-900">{selectedEmployee.codiceFiscale || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Regione</p>
                        <p className="text-slate-900">{selectedEmployee.region || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('registeredOn')}</p>
                        <p className="text-slate-900">{new Date(selectedEmployee.createdAt).toLocaleDateString('it-IT')}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Recent Activity */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <Activity className="mr-2 h-4 w-4 text-green-600" />
                      {t('recentActivity')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {employeeActivities && employeeActivities.length > 0 ? (
                        employeeActivities.slice(0, 3).map((activity: any, index: number) => (
                          <div key={index} className="border border-slate-200 rounded-lg p-3">
                            <div className="flex justify-between items-center">
                              <span className="text-sm text-slate-600">
                                {activity.activityDescription || activity.activityType}
                              </span>
                              <span className="text-xs text-slate-500">
                                {formatLocalDateTime(activity.createdAt)}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-4 text-slate-500">
                          {t('noRecentActivity')}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Admin Actions */}
                <div className="flex justify-between items-center pt-4 border-t">
                  <div className="flex space-x-3">
                    <Button variant="outline">
                      <Shield className="w-4 h-4 mr-2" />
                      {t('managePermissions')}
                    </Button>
                    <Button variant="outline" className="text-orange-600 border-orange-600">
                      <AlertTriangle className="w-4 h-4 mr-2" />
                      {t('suspendAccount')}
                    </Button>
                  </div>
                  <Button variant="outline" onClick={() => setShowEmployeeDetails(false)}>
                    {t('close')}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Employee Invitation Modal */}
        <EmployeeAccountModal 
          isOpen={showEmployeeInvitationModal} 
          onClose={() => setShowEmployeeInvitationModal(false)} 
        />
      </div>
    </Layout>
  );
}
