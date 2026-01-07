import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowRight, Building, FileText, Shield, Award } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface CompanySetupWizardProps {
  currentStep: string;
  completedSteps: string[];
  onNavigate: (step: string) => void;
  className?: string;
}

export const CompanySetupWizard: React.FC<CompanySetupWizardProps> = ({
  currentStep,
  completedSteps,
  onNavigate,
  className = ''
}) => {
  const { currentLanguage } = useLanguage();

  const steps = [
    { 
      id: 'registration', 
      label: 'Company Registration', 
      labelIT: 'Registrazione Azienda',
      progress: 25,
      icon: <Building className="w-4 h-4" />
    },
    { 
      id: 'assets', 
      label: 'Asset Management', 
      labelIT: 'Gestione Patrimonio',
      progress: 50,
      icon: <FileText className="w-4 h-4" />
    },
    { 
      id: 'mitigation', 
      label: 'Mitigation Assessment', 
      labelIT: 'Valutazione Mitigazione',
      progress: 75,
      icon: <Shield className="w-4 h-4" />
    },
    { 
      id: 'blockchain', 
      label: 'Blockchain Certificate', 
      labelIT: 'Certificato Blockchain',
      progress: 100,
      icon: <Award className="w-4 h-4" />
    }
  ];

  const getCurrentProgress = () => {
    const currentStepIndex = steps.findIndex(step => step.id === currentStep);
    const completedProgress = completedSteps.length * 25;
    const currentStepProgress = currentStepIndex >= 0 ? (currentStepIndex + 1) * 25 : 0;
    return Math.max(completedProgress, currentStepProgress);
  };

  const isStepCompleted = (stepId: string) => completedSteps.includes(stepId);
  const isStepCurrent = (stepId: string) => stepId === currentStep;
  const isStepAccessible = (stepId: string) => {
    const stepIndex = steps.findIndex(step => step.id === stepId);
    const currentIndex = steps.findIndex(step => step.id === currentStep);
    const completedIndex = Math.max(...steps.map((step, index) => 
      completedSteps.includes(step.id) ? index : -1
    ));
    return stepIndex <= Math.max(currentIndex, completedIndex + 1);
  };

  const getNextStep = () => {
    const currentIndex = steps.findIndex(step => step.id === currentStep);
    return currentIndex < steps.length - 1 ? steps[currentIndex + 1] : null;
  };

  const progress = getCurrentProgress();

  return (
    <div className={`bg-white border border-slate-200 rounded-lg shadow-sm ${className}`}>
      {/* Compact Horizontal Progress */}
      <div className="px-6 py-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-medium text-slate-800">
            {currentLanguage === 'it' ? 'Progresso Setup' : 'Setup Progress'}
          </h2>
          <Badge variant="outline" className="bg-white">
            {progress}% {currentLanguage === 'it' ? 'Completato' : 'Complete'}
          </Badge>
        </div>
        
        {/* Horizontal Steps */}
        <div className="flex items-center justify-between">
          {steps.map((step, index) => {
            const isCompleted = isStepCompleted(step.id);
            const isCurrent = isStepCurrent(step.id);
            const isAccessible = isStepAccessible(step.id);
            
            return (
              <div key={step.id} className="flex items-center flex-1">
                <div 
                  className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-all flex-1 justify-center ${
                    isCurrent 
                      ? 'bg-emerald-100 text-emerald-700 font-medium border border-emerald-200' 
                      : isCompleted
                      ? 'bg-green-100 text-green-700 border border-green-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  } ${isAccessible ? 'hover:shadow-sm' : 'opacity-60'}`}
                  onClick={() => isAccessible ? onNavigate(step.id) : null}
                >
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                    isCompleted 
                      ? 'bg-green-500 text-white' 
                      : isCurrent
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-300 text-slate-600'
                  }`}>
                    {isCompleted ? '✓' : index + 1}
                  </div>
                  <span className="hidden md:inline text-xs">
                    {currentLanguage === 'it' ? step.labelIT : step.label}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className="px-2">
                    <ArrowRight className="w-4 h-4 text-slate-300" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        
        {/* Next Step Button */}
        {getNextStep() && (
          <div className="mt-4 flex justify-end">
            <Button 
              onClick={() => onNavigate(getNextStep()?.id || '')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm px-4 py-2"
              size="sm"
            >
              {currentLanguage === 'it' ? 'Continua' : 'Continue'}
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}