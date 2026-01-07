import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';

// 15 Simple Questions - Minimal Definition
const QUESTIONS = [
  'q1_filtri_antipolline', 'q2_veicoli_elettrici', 'q3_gestione_rifiuti',
  'q4_corridoi_ecologici', 'q5_aree_protette', 'q6_riforestazione', 
  'q7_irrigazione_efficiente', 'q8_energie_rinnovabili', 'q9_riduzione_consumo',
  'q10_barriere_erosive', 'q11_agricoltura_sostenibile', 'q12_barriere_antirumore',
  'q13_regolazione_traffico', 'q14_materiali_paesaggio', 'q15_fasce_vegetali'
];

const QUESTION_TEXTS = {
  it: [
    '1. Utilizzo di filtri antipolline?',
    '2. Utilizzo veicoli elettrici e/o a bassa emissione?', 
    '3. Gestione corretta dei rifiuti, con riciclo e riduzione?',
    '4. Creazione di corridoi ecologici per animali?',
    '5. Pianificazione aree protette per conservazione?',
    '6. Riforestazione e ripristino habitat naturali?',
    '7. Implementazione sistemi di irrigazione efficienti?',
    '8. Utilizzo energie rinnovabili?',
    '9. Riduzione consumo acqua ed energia?',
    '10. Barriere erosive per proteggere il suolo?',
    '11. Pratiche di agricoltura sostenibile?',
    '12. Barriere antirumore per ridurre inquinamento acustico?',
    '13. Regolazione traffico per ridurre emissioni?',
    '14. Utilizzo materiali paesaggistici sostenibili?',
    '15. Fasce vegetali per ridurre inquinamento?'
  ],
  en: [
    '1. Use of anti-pollen filters?',
    '2. Use of electric and/or low-emission vehicles?',
    '3. Proper waste management with recycling?', 
    '4. Creation of ecological corridors for animals?',
    '5. Planning protected areas for conservation?',
    '6. Reforestation and natural habitat restoration?',
    '7. Implementation of efficient irrigation systems?',
    '8. Use of renewable energy?',
    '9. Reduction of water and energy consumption?',
    '10. Erosive barriers to protect soil?',
    '11. Sustainable agriculture practices?',
    '12. Noise barriers to reduce sound pollution?',
    '13. Traffic regulation to reduce emissions?',
    '14. Use of sustainable landscaping materials?',
    '15. Vegetation strips to reduce pollution?'
  ]
};

interface SimpleMitigationProps {
  companyId: string;
}

export function SimpleMitigation({ companyId }: SimpleMitigationProps) {
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState('');

  // Check if assets are locked (company data frozen)
  const { data: company } = useQuery({
    queryKey: [`/api/companies/${companyId}`],
    enabled: !!companyId,
  });

  // Fetch existing data
  const { data: mitigationData } = useQuery({
    queryKey: [`/api/companies/${companyId}/mitigation-assessment`],
    enabled: !!companyId,
  });

  const isLocked = (company as any)?.assetsLocked || false;

  // Load existing answers if they exist
  useEffect(() => {
    if (mitigationData && typeof mitigationData === 'object' && mitigationData !== null) {
      const data = mitigationData as { responses?: Record<string, boolean>; notes?: string; status?: string };
      console.log('📋 Loading existing mitigation data:', data);
      
      if (data.responses && Object.keys(data.responses).length > 0) {
        setAnswers(data.responses);
        setNotes(data.notes || '');
        console.log('✅ Loaded answers:', data.responses);
      }
    }
  }, [mitigationData]);

  // Reset mutation
  const resetMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/companies/${companyId}/mitigation-assessment/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!response.ok) throw new Error('Failed to reset assessment');
      return response.json();
    },
    onSuccess: () => {
      setAnswers({});
      setNotes('');
      toast({ 
        title: currentLanguage === 'it' ? 'Valutazione Resettata' : 'Assessment Reset',
        description: currentLanguage === 'it' 
          ? 'Puoi ora inserire le risposte corrette.'
          : 'You can now enter the correct answers.'
      });
      queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}/mitigation-assessment`] });
    },
    onError: (error) => {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      const yesCount = Object.values(answers).filter(Boolean).length;
      
      // Validation: All questions must be answered
      if (Object.keys(answers).length < 15) {
        throw new Error(currentLanguage === 'it' ? 'Tutte le 15 domande devono essere risposte' : 'All 15 questions must be answered');
      }
      
      // Validation: At least one YES required
      if (yesCount === 0) {
        throw new Error(currentLanguage === 'it' ? 'Almeno una risposta SÌ è richiesta' : 'At least one YES answer is required');
      }

      const response = await fetch(`/api/companies/${companyId}/mitigation-assessment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          responses: answers, 
          notes, 
          status: 'completed',
          completedAt: new Date().toISOString(),
          yesCount,
          totalQuestions: 15
        })
      });
      
      if (!response.ok) throw new Error('Failed to save assessment');
      return response.json();
    },
    onSuccess: (data) => {
      console.log('✅ Mitigation Assessment Saved Successfully:', data);
      toast({ 
        title: currentLanguage === 'it' ? 'Valutazione completata con successo!' : 'Assessment completed successfully!',
        description: currentLanguage === 'it' 
          ? 'Il certificato KYC può ora essere emesso. Controlla il segno di spunta verde nella navigazione.' 
          : 'KYC certificate can now be issued. Check the green checkmark in navigation.'
      });
      // Invalidate ALL related caches to force UI refresh
      queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}/mitigation-assessment`] });
      queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}/setup-progress`] });
      queryClient.invalidateQueries({ queryKey: [`/api/companies/${companyId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/companies`, companyId] });
      
      // ✅ React Query cache invalidation handles UI updates - no page reload needed!
    },
    onError: (error) => {
      console.error('❌ Mitigation Assessment Save Error:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore nel salvataggio' : 'Save Error',
        description: error.message || (currentLanguage === 'it' 
          ? 'Si è verificato un errore durante il salvataggio della valutazione.' 
          : 'An error occurred while saving the assessment.'),
        variant: "destructive"
      });
    }
  });

  // Use data from server if available, otherwise use local state
  const serverData = mitigationData as any;
  const isCompleted = serverData?.status === 'completed';
  const displayAnswers = isCompleted && serverData?.responses ? serverData.responses : answers;
  const yesCount = isCompleted && serverData?.yesCount !== undefined 
    ? serverData.yesCount 
    : Object.values(displayAnswers).filter(Boolean).length;
  const allAnswered = isCompleted || Object.keys(answers).length === 15;
  const questions = QUESTION_TEXTS[currentLanguage as keyof typeof QUESTION_TEXTS] || QUESTION_TEXTS.en;

  return (
    <div className="space-y-6">
      <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
        <h3 className="font-semibold text-green-800 mb-2">
          {currentLanguage === 'it' ? 'Requisito Obbligatorio per Certificato KYC Aziendale' : 'Mandatory Requirement for Corporate KYC Certificate'}
        </h3>
        <p className="text-sm text-green-700">
          {currentLanguage === 'it' 
            ? 'Per ottenere il certificato KYC aziendale EUFD2025-001, è necessario completare questa valutazione di mitigazione ambientale con almeno una risposta "SÌ" alle 15 domande richieste dalla normativa italiana.'
            : 'To obtain the EUFD2025-001 corporate KYC certificate, you must complete this environmental mitigation assessment with at least one "YES" answer to the 15 questions required by Italian regulations.'}
        </p>
      </div>

      {/* Questions */}
      <div className="space-y-4">
        {QUESTIONS.map((key, index) => {
          const isCompleted = (mitigationData as any)?.status === 'completed' || isLocked;
          const hasAnswer = displayAnswers[key] !== undefined;
          
          return (
            <div key={key} className="bg-white border rounded-lg p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium flex-1">{questions[index]}</p>
                
                {isCompleted && hasAnswer ? (
                  // Show clear colored answer when completed
                  <div className="ml-4">
                    {displayAnswers[key] ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-800 border border-green-200">
                        ✓ {currentLanguage === 'it' ? 'SÌ' : 'YES'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-red-100 text-red-800 border border-red-200">
                        ✗ NO
                      </span>
                    )}
                  </div>
                ) : (
                  // Show radio buttons when not completed
                  <div className="flex space-x-4 ml-4">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name={key}
                        checked={answers[key] === true}
                        onChange={() => setAnswers(prev => ({ ...prev, [key]: true }))}
                        className="text-green-600"
                      />
                      <span className="text-sm text-green-600">
                        {currentLanguage === 'it' ? 'SÌ' : 'YES'}
                      </span>
                    </label>
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name={key}
                        checked={answers[key] === false}
                        onChange={() => setAnswers(prev => ({ ...prev, [key]: false }))}
                        className="text-red-600"
                      />
                      <span className="text-sm text-red-600">
                        {currentLanguage === 'it' ? 'NO' : 'NO'}
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="grid grid-cols-2 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-green-600">{yesCount}</div>
            <div className="text-sm text-green-600">{currentLanguage === 'it' ? 'Risposte SÌ' : 'YES Answers'}</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-red-600">{15 - yesCount}</div>
            <div className="text-sm text-red-600">{currentLanguage === 'it' ? 'Risposte NO' : 'NO Answers'}</div>
          </div>
        </div>
      </div>



      {/* Show Reset button if completed but not locked and data looks suspicious */}
      {!isLocked && (mitigationData as any)?.status === 'completed' && yesCount === 15 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
          <p className="text-amber-800 font-semibold mb-2">
            {currentLanguage === 'it' ? 'Attenzione: Tutte le risposte sono "SÌ"' : 'Warning: All answers are "YES"'}
          </p>
          <p className="text-sm text-amber-700 mb-3">
            {currentLanguage === 'it' 
              ? 'È molto insolito avere tutte le risposte positive. Vuoi rivedere le tue risposte?'
              : 'It\'s very unusual to have all positive answers. Would you like to review your answers?'}
          </p>
          <Button
            onClick={() => resetMutation.mutate()}
            disabled={resetMutation.isPending}
            variant="outline"
            className="border-amber-400 text-amber-700 hover:bg-amber-50"
          >
            {resetMutation.isPending 
              ? (currentLanguage === 'it' ? 'Reset in corso...' : 'Resetting...')
              : (currentLanguage === 'it' ? 'Resetta Valutazione' : 'Reset Assessment')}
          </Button>
        </div>
      )}

      {/* Submit or Lock Status */}
      {isLocked ? (
        <div className="bg-green-100 border border-green-400 rounded-lg p-4 text-center">
          <p className="text-green-800 font-semibold">
            {currentLanguage === 'it' ? 'Valutazione Completata e Bloccata' : 'Assessment Completed and Locked'}
          </p>
          <p className="text-sm text-green-600 mt-1">
            {currentLanguage === 'it' 
              ? 'Questa valutazione è permanentemente bloccata dopo la creazione del certificato blockchain.'
              : 'This assessment is permanently locked after blockchain certificate creation.'}
          </p>
        </div>
      ) : isCompleted ? (
        <div className="bg-green-50 border border-green-300 rounded-lg p-4 text-center">
          <p className="text-green-800 font-semibold flex items-center justify-center gap-2">
            <span className="text-2xl">✅</span>
            {currentLanguage === 'it' ? 'Valutazione Completata con Successo' : 'Assessment Successfully Completed'}
          </p>
          <p className="text-sm text-green-600 mt-1">
            {currentLanguage === 'it' 
              ? 'La valutazione di mitigazione è stata salvata correttamente.'
              : 'The mitigation assessment has been saved successfully.'}
          </p>
        </div>
      ) : (
        <Button
          onClick={() => saveMutation.mutate()}
          disabled={!allAnswered || yesCount === 0 || saveMutation.isPending}
          className="w-full"
        >
          {saveMutation.isPending 
            ? (currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...')
            : (currentLanguage === 'it' ? 'Invia Valutazione' : 'Submit Assessment')}
        </Button>
      )}

      {!allAnswered && (
        <p className="text-sm text-red-600 text-center">
          {currentLanguage === 'it' 
            ? `Rispondi a tutte le ${15 - Object.keys(answers).length} domande rimanenti` 
            : `Please answer all ${15 - Object.keys(answers).length} remaining questions`}
        </p>
      )}
    </div>
  );
}