import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { 
  Shield, 
  TreePine,
  Droplets, 
  Leaf,
  Volume2,
  CheckCircle,
  XCircle,
  Save,
  Send
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';

const getMitigationQuestions = (language: string) => [
  // 1. Riduzione di inquinamento / Pollution Reduction
  { 
    key: 'q1_filtri_antipolline', 
    text: language === 'it' ? '1. Utilizzo di filtri antipolline?' : '1. Use of anti-pollen filters?', 
    icon: Shield, 
    color: 'text-red-600' 
  },
  { 
    key: 'q2_veicoli_elettrici', 
    text: language === 'it' ? '2. Utilizzo veicoli elettrici e/o a bassa emissione?' : '2. Use of electric and/or low-emission vehicles?', 
    icon: Shield, 
    color: 'text-red-600' 
  },
  { 
    key: 'q3_gestione_rifiuti', 
    text: language === 'it' ? '3. Gestione corretta dei rifiuti, con riciclo e riduzione dei rifiuti?' : '3. Proper waste management with recycling and waste reduction?', 
    icon: Shield, 
    color: 'text-red-600' 
  },
  
  // 2. Conservazione della biodiversità / Biodiversity Conservation
  { 
    key: 'q4_corridoi_ecologici', 
    text: language === 'it' ? '4. Creazione di corridoi ecologici per permettere agli animali di spostarsi in sicurezza tra diverse aree?' : '4. Creation of ecological corridors to allow animals to move safely between different areas?', 
    icon: TreePine, 
    color: 'text-green-600' 
  },
  { 
    key: 'q5_aree_protette', 
    text: language === 'it' ? '5. Pianificazione di aree protette per la conservazione di specie animali e vegetali?' : '5. Planning of protected areas for the conservation of animal and plant species?', 
    icon: TreePine, 
    color: 'text-green-600' 
  },
  { 
    key: 'q6_riforestazione', 
    text: language === 'it' ? '6. Riforestazione e ripristino habitat naturali?' : '6. Reforestation and restoration of natural habitats?', 
    icon: TreePine, 
    color: 'text-green-600' 
  },
  
  // 3. Gestione sostenibile delle risorse / Sustainable Resource Management
  { 
    key: 'q7_irrigazione_efficiente', 
    text: language === 'it' ? '7. Implementazione sistemi di irrigazione efficienti?' : '7. Implementation of efficient irrigation systems?', 
    icon: Droplets, 
    color: 'text-blue-600' 
  },
  { 
    key: 'q8_energie_rinnovabili', 
    text: language === 'it' ? '8. Utilizzo energie rinnovabili?' : '8. Use of renewable energy?', 
    icon: Droplets, 
    color: 'text-blue-600' 
  },
  { 
    key: 'q9_riduzione_consumo', 
    text: language === 'it' ? '9. Riduzione del consumo di acqua ed energia in attività agricole e domestiche?' : '9. Reduction of water and energy consumption in agricultural and domestic activities?', 
    icon: Droplets, 
    color: 'text-blue-600' 
  },
  
  // 4. Protezione del suolo / Soil Protection
  { 
    key: 'q10_barriere_erosive', 
    text: language === 'it' ? '10. Creazione di barriere per la protezione dei fenomeni erosivi?' : '10. Creation of barriers for protection against erosive phenomena?', 
    icon: Leaf, 
    color: 'text-amber-600' 
  },
  { 
    key: 'q11_agricoltura_sostenibile', 
    text: language === 'it' ? '11. Utilizzo tecniche di agricoltura sostenibile che salvaguardino la qualità del suolo?' : '11. Use of sustainable agriculture techniques that safeguard soil quality?', 
    icon: Leaf, 
    color: 'text-amber-600' 
  },
  
  // 5. Riduzione dell'impatto visivo e acustico / Reduction of Visual and Acoustic Impact
  { 
    key: 'q12_barriere_antirumore', 
    text: language === 'it' ? '12. Installazione di barriere antirumore?' : '12. Installation of noise barriers?', 
    icon: Volume2, 
    color: 'text-purple-600' 
  },
  { 
    key: 'q13_regolazione_traffico', 
    text: language === 'it' ? '13. Regolazione del traffico aziendale per ridurre le emissioni sonore?' : '13. Regulation of company traffic to reduce noise emissions?', 
    icon: Volume2, 
    color: 'text-purple-600' 
  },
  { 
    key: 'q14_materiali_paesaggio', 
    text: language === 'it' ? '14. Utilizzo di materiali e colori che si integrino con il paesaggio circostante?' : '14. Use of materials and colors that integrate with the surrounding landscape?', 
    icon: Volume2, 
    color: 'text-purple-600' 
  },
  { 
    key: 'q15_fasce_vegetali', 
    text: language === 'it' ? '15. Creazione di fasce vegetali per schermare le infrastrutture?' : '15. Creation of vegetation strips to screen infrastructure?', 
    icon: Volume2, 
    color: 'text-purple-600' 
  }
];

interface MitigationAssessmentSimpleProps {
  companyId: string;
}

export function MitigationAssessmentSimple({ companyId }: MitigationAssessmentSimpleProps) {
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [assessorName, setAssessorName] = useState('');
  const [assessorRole, setAssessorRole] = useState('');
  const [notes, setNotes] = useState('');

  // Fetch existing assessment
  const { data: assessmentData, isLoading } = useQuery({
    queryKey: ['/api/mitigation-assessments', companyId],
    queryFn: async () => {
      const response = await fetch(`/api/mitigation-assessments?companyId=${companyId}`);
      if (!response.ok) throw new Error('Failed to fetch assessment');
      const data = await response.json();
      return data.assessments?.[0] || null;
    }
  });

  // Load existing data
  useEffect(() => {
    if (assessmentData) {
      const questionAnswers: Record<string, boolean> = {};
      const questions = getMitigationQuestions(currentLanguage);
      
      questions.forEach(q => {
        // Map from snake_case DB keys to camelCase API keys
        const camelCaseKey = q.key.replace(/_([a-z])/g, (match, letter) => letter.toUpperCase());
        const dbValue = assessmentData[camelCaseKey];
        
        if (dbValue === 't' || dbValue === true) {
          questionAnswers[q.key] = true;
        } else if (dbValue === 'f' || dbValue === false) {
          questionAnswers[q.key] = false;
        }
        // Leave undefined if no value in DB
      });
      
      setAnswers(questionAnswers);
      setAssessorName(assessmentData.assessorName || '');
      setAssessorRole(assessmentData.assessorRole || '');
      setNotes(assessmentData.recommendationsNotes || '');
    }
  }, [assessmentData, currentLanguage]);

  // Get questions for current language
  const mitigationQuestions = getMitigationQuestions(currentLanguage);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (status: 'draft' | 'submitted') => {
      const totalPositive = Object.values(answers).filter(Boolean).length;
      const isCompliant = totalPositive > 0;
      
      // VALIDATION: Prevent submission with all NO answers
      if (status === 'submitted' && totalPositive === 0) {
        throw new Error(currentLanguage === 'it' 
          ? 'Almeno una risposta "YES" è richiesta per la conformità' 
          : 'At least one "YES" answer is required for compliance');
      }
      
      // VALIDATION: Require assessor info for submission
      if (status === 'submitted' && (!assessorName.trim() || !assessorRole.trim())) {
        throw new Error(currentLanguage === 'it' 
          ? 'Nome e ruolo del valutatore sono obbligatori per l\'invio' 
          : 'Assessor name and role are required for submission');
      }
      
      const payload = {
        company_id: companyId,
        assessor_name: assessorName,
        assessor_role: assessorRole,
        status,
        recommendations_notes: notes,
        total_positive_answers: totalPositive,
        overall_compliant: isCompliant,
        ...answers
      };

      const url = assessmentData 
        ? `/api/mitigation-assessments/${assessmentData.id}`
        : '/api/mitigation-assessments';
      
      const method = assessmentData ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error('Failed to save assessment');
      return response.json();
    },
    onSuccess: (data, status) => {
      queryClient.invalidateQueries({ queryKey: ['/api/mitigation-assessments'] });
      
      const isSubmitting = status === 'submitted';
      toast({
        title: currentLanguage === 'it' ? 'Successo' : 'Success',
        description: isSubmitting 
          ? (currentLanguage === 'it' 
              ? '🎉 Valutazione inviata con successo!' 
              : '🎉 Assessment submitted successfully!')
          : (currentLanguage === 'it' 
              ? 'Bozza salvata con successo' 
              : 'Draft saved successfully'),
      });
      
      // DO NOT reload page - just invalidate cache to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/companies', companyId, 'setup-progress'] });
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' ? 'Errore nel salvare la valutazione.' : 'Error saving the assessment.',
        variant: 'destructive',
      });
    }
  });

  const updateAnswer = (questionKey: string, value: boolean) => {
    setAnswers(prev => ({ ...prev, [questionKey]: value }));
  };

  const totalPositive = Object.values(answers).filter(Boolean).length;
  const isCompliant = totalPositive > 0;
  const allQuestionsAnswered = mitigationQuestions.every(q => answers[q.key] !== undefined);
  const isSubmitted = assessmentData?.status === 'submitted';
  const isDraft = assessmentData?.status === 'draft';

  const getComplianceStatus = () => {
    if (isCompliant) {
      return (
        <Badge className="bg-green-100 text-green-800 border-green-200">
          <CheckCircle className="w-3 h-3 mr-1" />
          {currentLanguage === 'it' ? 'Conforme - Progetto ammissibile' : 'Compliant - Project eligible'}
        </Badge>
      );
    } else {
      return (
        <Badge className="bg-red-100 text-red-800 border-red-200">
          <XCircle className="w-3 h-3 mr-1" />
          {currentLanguage === 'it' ? 'Non conforme - Almeno una risposta "SÌ" richiesta' : 'Not compliant - At least one "YES" answer required'}
        </Badge>
      );
    }
  };

  if (isLoading) {
    return <div className="text-center p-6">{currentLanguage === 'it' ? 'Caricamento valutazione...' : 'Loading assessment...'}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Status Header */}
      <div className="flex items-center justify-between">
        <h4 className="text-lg font-semibold text-slate-800">
          {currentLanguage === 'it' ? 'Opere di Mitigazione Ambientale - 15 Domande' : 'Environmental Mitigation Measures - 15 Questions'}
        </h4>
        {getComplianceStatus()}
      </div>

      {/* Assessor Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {currentLanguage === 'it' ? 'Nome del Valutatore' : 'Assessor Name'}
          </label>
          <input
            type="text"
            value={assessorName}
            onChange={(e) => setAssessorName(e.target.value)}
            placeholder={currentLanguage === 'it' ? 'Inserire nome completo' : 'Enter full name'}
            disabled={isSubmitted}
            className="w-full px-3 py-2 border border-slate-300 rounded focus:border-green-500 focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {currentLanguage === 'it' ? 'Ruolo del Valutatore' : 'Assessor Role'}
          </label>
          <input
            type="text"
            value={assessorRole}
            onChange={(e) => setAssessorRole(e.target.value)}
            placeholder={currentLanguage === 'it' ? 'es. Responsabile Ambientale' : 'e.g. Environmental Manager'}
            disabled={isSubmitted}
            className="w-full px-3 py-2 border border-slate-300 rounded focus:border-green-500 focus:outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-3">
        {mitigationQuestions.map((question, index) => {
          const IconComponent = question.icon;
          
          return (
            <div key={question.key} className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-lg hover:shadow-sm transition-shadow">
              <div className="flex items-start space-x-3 flex-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  index < 3 ? 'bg-red-100' :
                  index < 6 ? 'bg-green-100' :
                  index < 9 ? 'bg-blue-100' :
                  index < 11 ? 'bg-amber-100' : 'bg-purple-100'
                }`}>
                  <IconComponent className={`w-4 h-4 ${question.color}`} />
                </div>
                <p className="text-sm text-slate-700 flex-1">{question.text}</p>
              </div>
              
              <div className="flex space-x-4 ml-4">
                {isSubmitted ? (
                  // Locked view: Show selected answer clearly
                  <div className="flex items-center space-x-3">
                    {answers[question.key] === true && (
                      <div className="flex items-center px-3 py-1 bg-green-100 border border-green-300 rounded-md">
                        <CheckCircle className="w-4 h-4 text-green-600 mr-1" />
                        <span className="text-sm font-semibold text-green-700">{currentLanguage === 'it' ? 'SÌ' : 'YES'}</span>
                      </div>
                    )}
                    {answers[question.key] === false && (
                      <div className="flex items-center px-3 py-1 bg-red-100 border border-red-300 rounded-md">
                        <XCircle className="w-4 h-4 text-red-600 mr-1" />
                        <span className="text-sm font-semibold text-red-700">{currentLanguage === 'it' ? 'NO' : 'NO'}</span>
                      </div>
                    )}
                    {answers[question.key] === undefined && (
                      <div className="flex items-center px-3 py-1 bg-gray-100 border border-gray-300 rounded-md">
                        <span className="text-sm text-gray-500">{currentLanguage === 'it' ? 'Non risposto' : 'Not answered'}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  // Editable view: Radio buttons
                  <>
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name={question.key}
                        checked={answers[question.key] === true}
                        onChange={() => updateAnswer(question.key, true)}
                        className="form-radio text-green-600 focus:ring-green-500"
                      />
                      <span className="text-sm font-medium text-green-700">{currentLanguage === 'it' ? 'SÌ' : 'YES'}</span>
                    </label>
                    
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name={question.key}
                        checked={answers[question.key] === false}
                        onChange={() => updateAnswer(question.key, false)}
                        className="form-radio text-red-600 focus:ring-red-500"
                      />
                      <span className="text-sm font-medium text-red-700">{currentLanguage === 'it' ? 'NO' : 'NO'}</span>
                    </label>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <Card className="bg-slate-50 border border-slate-200">
        <CardContent className="pt-6">
          <div className="grid grid-cols-3 gap-4 mb-6 text-center">
            <div>
              <div className="text-2xl font-bold text-green-600">{totalPositive}</div>
              <div className="text-sm text-green-600 font-medium">{currentLanguage === 'it' ? 'Risposte "SÌ"' : '"YES" Answers'}</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-red-600">{15 - totalPositive}</div>
              <div className="text-sm text-red-600 font-medium">{currentLanguage === 'it' ? 'Risposte "NO"' : '"NO" Answers'}</div>
            </div>
            <div>
              <div className={`text-xl font-bold ${isCompliant ? 'text-green-600' : 'text-red-600'}`}>
                {isCompliant ? 
                  (currentLanguage === 'it' ? 'CONFORME' : 'COMPLIANT') : 
                  (currentLanguage === 'it' ? 'NON CONFORME' : 'NOT COMPLIANT')
                }
              </div>
              <div className="text-sm text-slate-600">{currentLanguage === 'it' ? 'Status ammissibilità' : 'Eligibility Status'}</div>
            </div>
          </div>

          {!allQuestionsAnswered && (
            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm text-amber-800 font-medium">
                {currentLanguage === 'it' 
                  ? 'Attenzione: Tutte le 15 domande devono essere risposte prima di poter inviare la valutazione.' 
                  : 'Warning: All 15 questions must be answered before submitting the assessment.'}
              </p>
              <p className="text-xs text-amber-700 mt-1">
                {currentLanguage === 'it' 
                  ? `Domande rimanenti: ${15 - Object.keys(answers).length}` 
                  : `Remaining questions: ${15 - Object.keys(answers).length}`}
              </p>
            </div>
          )}



          {isSubmitted ? (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
              <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <h3 className="text-lg font-medium text-green-800 mb-1">
                {currentLanguage === 'it' ? 'Valutazione Completata' : 'Assessment Completed'}
              </h3>
              <p className="text-sm text-green-700">
                {currentLanguage === 'it' 
                  ? 'La valutazione è stata inviata con successo e non può più essere modificata. È ora possibile procedere con la candidatura del progetto.' 
                  : 'The assessment has been successfully submitted and can no longer be modified. You can now proceed with project application.'}
              </p>
            </div>
          ) : (
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => saveMutation.mutate('draft')}
                disabled={saveMutation.isPending || !assessorName || !assessorRole}
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                <Save className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Salva Bozza' : 'Save Draft'}
              </Button>
              
              <Button
                onClick={() => saveMutation.mutate('submitted')}
                disabled={saveMutation.isPending || !assessorName || !assessorRole || !allQuestionsAnswered || totalPositive === 0}
                className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                title={
                  !allQuestionsAnswered ? (currentLanguage === 'it' ? 'Tutte le domande devono essere risposte' : 'All questions must be answered') :
                  totalPositive === 0 ? (currentLanguage === 'it' ? 'Almeno una risposta "SÌ" è richiesta per la conformità' : 'At least one "YES" answer is required for compliance') :
                  ''
                }
              >
                <Send className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Invia Valutazione' : 'Submit Assessment'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}