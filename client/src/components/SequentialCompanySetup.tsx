import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Circle, Building, FileText, Shield, Award, TreePine, Truck } from 'lucide-react';
import AssetsManagementForm from '@/components/AssetsManagementForm';

interface SequentialCompanySetupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  onComplete: () => void;
}

interface SetupStep {
  id: string;
  title: string;
  description: string;
  icon: any;
  completed: boolean;
  component?: any;
}

export default function SequentialCompanySetup({ 
  open, 
  onOpenChange, 
  companyId, 
  onComplete 
}: SequentialCompanySetupProps) {
  const { t } = useLanguage();
  // Persist step progress in localStorage
  const progressKey = `setup-progress-${companyId}`;
  
  const getInitialStepIndex = () => {
    try {
      const saved = localStorage.getItem(progressKey);
      if (saved) {
        const { stepIndex } = JSON.parse(saved);
        return stepIndex || 0;
      }
    } catch (error) {
      console.warn('Failed to load setup progress:', error);
    }
    return 0;
  };

  const getInitialCompletedSteps = () => {
    try {
      const saved = localStorage.getItem(progressKey);
      if (saved) {
        const { completedSteps } = JSON.parse(saved);
        return completedSteps || [];
      }
    } catch (error) {
      console.warn('Failed to load completed steps:', error);
    }
    return [];
  };

  const [currentStepIndex, setCurrentStepIndex] = useState(getInitialStepIndex);
  const [completedSteps, setCompletedSteps] = useState<string[]>(getInitialCompletedSteps);

  // Save progress whenever step changes
  useEffect(() => {
    try {
      localStorage.setItem(progressKey, JSON.stringify({
        stepIndex: currentStepIndex,
        completedSteps
      }));
    } catch (error) {
      console.warn('Failed to save setup progress:', error);
    }
  }, [currentStepIndex, completedSteps, progressKey]);

  const steps: SetupStep[] = [
    {
      id: 'assets',
      title: t('assetsManagement'),
      description: '',
      icon: Building,
      completed: completedSteps.includes('assets'),
      component: null
    },
    {
      id: 'mitigation',
      title: t('mitigationAssessment'),
      description: t('assessEnvironmentalImpact'),
      icon: TreePine,
      completed: completedSteps.includes('mitigation'),
      component: null
    },
    {
      id: 'verification',
      title: t('dualAuthentication'),
      description: t('verifyLegalRepresentativeAndTeam'),
      icon: Shield,
      completed: completedSteps.includes('verification')
    },
    {
      id: 'certificate',
      title: t('blockchainCertificate'),
      description: t('generateSecureBlockchainCertificate'),
      icon: Award,
      completed: completedSteps.includes('certificate')
    }
  ];

  const currentStep = steps[currentStepIndex];

  const handleNext = () => {
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleStepComplete = (stepId: string) => {
    if (!completedSteps.includes(stepId)) {
      setCompletedSteps([...completedSteps, stepId]);
    }
    handleNext();
  };

  const handleComplete = () => {
    // Clear progress when setup is complete
    try {
      localStorage.removeItem(progressKey);
      localStorage.removeItem(`assets-form-${companyId}`);
    } catch (error) {
      console.warn('Failed to clear setup data:', error);
    }
    onComplete();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl max-h-[95vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="sr-only">
Assets Management
          </DialogTitle>
        </DialogHeader>

        <div className="flex h-[80vh]">
          {/* Sidebar with Steps */}
          <div className="w-80 bg-slate-50 border-r border-slate-200 p-6 overflow-y-auto">
            <div className="space-y-4">
              <div className="text-center mb-6">
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                  {t('step')} {currentStepIndex + 1} {t('of')} {steps.length}
                </Badge>
              </div>

              {steps.map((step, index) => {
                const Icon = step.icon;
                const isActive = index === currentStepIndex;
                const isCompleted = step.completed;

                return (
                  <Card 
                    key={step.id}
                    className={`cursor-pointer transition-all duration-200 ${
                      isActive 
                        ? 'border-blue-500 bg-blue-50 shadow-md' 
                        : isCompleted 
                          ? 'border-green-500 bg-green-50' 
                          : 'border-slate-200 hover:border-slate-300'
                    }`}
                    onClick={() => setCurrentStepIndex(index)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start space-x-3">
                        <div className={`p-2 rounded-lg ${
                          isCompleted 
                            ? 'bg-green-500 text-white' 
                            : isActive 
                              ? 'bg-blue-500 text-white' 
                              : 'bg-slate-200 text-slate-600'
                        }`}>
                          {isCompleted ? <CheckCircle className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                        </div>
                        <div className="flex-1">
                          <h3 className={`font-semibold ${isActive ? 'text-blue-700' : isCompleted ? 'text-green-700' : 'text-slate-900'}`}>
                            {step.title}
                          </h3>
                          <p className={`text-sm mt-1 ${isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-slate-700'}`}>
                            {step.description}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 flex flex-col">
            {/* Step Header */}
            <div className="border-b border-slate-200 p-6">
              <div className="flex items-center space-x-4">
                <div className="p-3 bg-blue-500 text-white rounded-lg">
                  <currentStep.icon className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-800">{currentStep.title}</h2>
                </div>
              </div>
            </div>

            {/* Step Content */}
            <div className="flex-1 p-6 overflow-y-auto">
              {currentStep.id === 'assets' && (
                <AssetsManagementForm 
                  companyId={companyId}
                  onComplete={() => handleStepComplete('assets')}
                />
              )}

              {currentStep.id === 'mitigation' && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t('mitigationAssessment')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-slate-600 mb-4">{t('assessEnvironmentalImpact')}</p>
                    <Button onClick={() => handleStepComplete('mitigation')}>
                      {t('completeMitigation')}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {currentStep.id === 'verification' && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t('dualAuthentication')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-slate-600 mb-4">{t('dualAuthenticationDescription')}</p>
                    <Button onClick={() => handleStepComplete('verification')}>
                      {t('completeVerification')}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {currentStep.id === 'certificate' && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t('blockchainCertificate')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-slate-600 mb-4">{t('generateCertificateDescription')}</p>
                    <Button onClick={() => handleStepComplete('certificate')}>
                      {t('generateCertificate')}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Navigation */}
            <div className="border-t border-slate-200 p-6">
              <div className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={handlePrevious}
                  disabled={currentStepIndex === 0}
                >
                  ← {t('previous')}
                </Button>

                <div className="flex space-x-3">
                  {currentStepIndex === steps.length - 1 && completedSteps.length === steps.length ? (
                    <Button onClick={handleComplete} className="bg-green-600 hover:bg-green-700">
                      {t('completeSetup')}
                    </Button>
                  ) : (
                    <Button
                      onClick={handleNext}
                      disabled={currentStepIndex === steps.length - 1}
                    >
                      {t('next')} →
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}