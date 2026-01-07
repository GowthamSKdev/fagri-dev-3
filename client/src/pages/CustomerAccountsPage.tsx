import { useState } from 'react';
import { useLocation } from 'wouter';
import { Layout } from '@/components/Layout';
import AccountsListView from '@/components/AccountsListView';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, Activity, AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/hooks/useLanguage';
import { useToast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';

export default function CustomerAccountsPage() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [showCustomerDetails, setShowCustomerDetails] = useState(false);

  // Fetch customer activities for details modal
  const { data: customerActivities = [] } = useQuery({
    queryKey: ['/api/activities', selectedCustomer?.id],
    enabled: !!selectedCustomer?.id
  });

  const handleShowCustomerDetails = (customer: any) => {
    setSelectedCustomer(customer);
    setShowCustomerDetails(true);
  };

  const handleSuspendCustomer = async (customerId: string) => {
    try {
      const response = await fetch(`/api/admin/employees/${customerId}/suspend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) throw new Error('Failed to suspend customer');

      // Invalidate query to refresh list
      await queryClient.invalidateQueries({ queryKey: ['/api/admin/employees', 'customers'] });

      toast({
        title: t('success'),
        description: 'Customer account suspended successfully',
      });
    } catch (error) {
      console.error('Error suspending customer:', error);
      toast({
        title: t('error'),
        description: 'Failed to suspend customer account',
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
          variant="customer"
          onEmployeeClick={(customer) => {
            console.log('🔍 CUSTOMER CLICKED:', customer);
            console.log('🔍 CUSTOMER companyId:', customer.companyId);
            if (customer.companyId) {
              setLocation(`/companies/${customer.companyId}`);
            } else {
              console.error('❌ Customer has no companyId!', customer);
            }
          }}
          onMonitorClick={handleShowCustomerDetails}
          onSuspendClick={handleSuspendCustomer}
        />

        {/* Customer Details Modal */}
        <Dialog open={showCustomerDetails} onOpenChange={setShowCustomerDetails}>
          <DialogContent className="sm:max-w-[900px] max-h-[95vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center text-xl font-semibold text-banking-text">
                <Shield className="mr-2 h-5 w-5 text-emerald-600" />
                Customer Account Details
              </DialogTitle>
              <DialogDescription>
                Complete customer information and activity history
              </DialogDescription>
            </DialogHeader>

            {selectedCustomer && (
              <div className="space-y-6">
                {/* Customer Header */}
                <div className="border-l-4 border-emerald-500 pl-4 bg-emerald-50 p-4 rounded-r-lg">
                  <h2 className="text-2xl font-bold text-emerald-900">
                    {selectedCustomer.firstName} {selectedCustomer.lastName}
                  </h2>
                  <p className="text-emerald-700">{selectedCustomer.email}</p>
                </div>

                {/* Customer Info Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <Shield className="mr-2 h-4 w-4 text-emerald-600" />
                      Account Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Digital Fingerprint</p>
                        <p className="text-slate-900 font-mono">{selectedCustomer.alphag8IdKey || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('role')}</p>
                        <p className="text-slate-900">{selectedCustomer.role}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('telefono')}</p>
                        <p className="text-slate-900">{selectedCustomer.phoneNumber || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Codice Fiscale</p>
                        <p className="text-slate-900">{selectedCustomer.codiceFiscale || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Company ID</p>
                        <p className="text-slate-900">{selectedCustomer.companyId || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('registeredOn')}</p>
                        <p className="text-slate-900">{new Date(selectedCustomer.createdAt).toLocaleDateString('it-IT')}</p>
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
                      {customerActivities && customerActivities.length > 0 ? (
                        customerActivities.slice(0, 3).map((activity: any, index: number) => (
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
                    <Button variant="outline" className="text-orange-600 border-orange-600">
                      <AlertTriangle className="w-4 h-4 mr-2" />
                      Suspend Customer Account
                    </Button>
                  </div>
                  <Button variant="outline" onClick={() => setShowCustomerDetails(false)}>
                    {t('close')}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
