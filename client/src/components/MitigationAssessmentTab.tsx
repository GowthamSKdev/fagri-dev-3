import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { 
  Leaf, 
  Shield, 
  Droplets, 
  TreePine,
  Volume2,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Save,
  Send
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface MitigationAssessment {
  id: string;
  companyId: string;
  assessorName: string;
  assessorRole: string;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  
  // 15 Italian Questions
  q1_filtri_antipolline: boolean;
  q2_veicoli_elettrici: boolean;
  q3_gestione_rifiuti: boolean;
  q4_corridoi_ecologici: boolean;
  q5_aree_protette: boolean;
  q6_riforestazione: boolean;
  q7_irrigazione_efficiente: boolean;
  q8_energie_rinnovabili: boolean;
  q9_riduzione_consumo: boolean;
  q10_barriere_erosive: boolean;
  q11_agricoltura_sostenibile: boolean;
  q12_barriere_antirumore: boolean;
  q13_regolazione_traffico: boolean;
  q14_materiali_paesaggio: boolean;
  q15_fasce_vegetali: boolean;
  
  overallCompliant: boolean;
  totalPositiveAnswers: number;
  recommendationsNotes?: string;
  createdAt: string;
  updatedAt: string;
}

const mitigationQuestions = [
  // 1. Riduzione di inquinamento
  { 
    category: 'Riduzione di inquinamento',
    icon: Shield,
    color: 'text-red-600',
    questions: [
      { key: 'q1_filtri_antipolline', text: 'Utilizzo di filtri antipolline?' },
      { key: 'q2_veicoli_elettrici', text: 'Utilizzo veicoli elettrici e/o a bassa emissione?' },
      { key: 'q3_gestione_rifiuti', text: 'Gestione corretta dei rifiuti, con riciclo e riduzione dei rifiuti?' }
    ]
  },
  // 2. Conservazione della biodiversità
  { 
    category: 'Conservazione della biodiversità',
    icon: TreePine,
    color: 'text-green-600',
    questions: [
      { key: 'q4_corridoi_ecologici', text: 'Creazione di corridoi ecologici per permettere agli animali di spostarsi in sicurezza tra diverse aree?' },
      { key: 'q5_aree_protette', text: 'Pianificazione di aree protette per la conservazione di specie animali e vegetali?' },
      { key: 'q6_riforestazione', text: 'Riforestazione e ripristino habitat naturali?' }
    ]
  },
  // 3. Gestione sostenibile delle risorse
  { 
    category: 'Gestione sostenibile delle risorse',
    icon: Droplets,
    color: 'text-blue-600',
    questions: [
      { key: 'q7_irrigazione_efficiente', text: 'Implementazione sistemi di irrigazione efficienti?' },
      { key: 'q8_energie_rinnovabili', text: 'Utilizzo energie rinnovabili?' },
      { key: 'q9_riduzione_consumo', text: 'Riduzione del consumo di acqua ed energia in attività agricole e domestiche?' }
    ]
  },
  // 4. Protezione del suolo
  { 
    category: 'Protezione del suolo',
    icon: Leaf,
    color: 'text-amber-600',
    questions: [
      { key: 'q10_barriere_erosive', text: 'Creazione di barriere per la protezione dei fenomeni erosivi?' },
      { key: 'q11_agricoltura_sostenibile', text: 'Utilizzo tecniche di agricoltura sostenibile che salvaguardino la qualità del suolo?' }
    ]
  },
  // 5. Riduzione dell'impatto visivo e acustico
  { 
    category: 'Riduzione dell\'impatto visivo e acustico',
    icon: Volume2,
    color: 'text-purple-600',
    questions: [
      { key: 'q12_barriere_antirumore', text: 'Installazione di barriere antirumore?' },
      { key: 'q13_regolazione_traffico', text: 'Regolazione del traffico aziendale per ridurre le emissioni sonore?' },
      { key: 'q14_materiali_paesaggio', text: 'Utilizzo di materiali e colori che si integrino con il paesaggio circostante?' },
      { key: 'q15_fasce_vegetali', text: 'Creazione di fasce vegetali per schermare le infrastrutture?' }
    ]
  }
];

interface MitigationAssessmentTabProps {
  companyId: string;
}

export function MitigationAssessmentTab({ companyId }: MitigationAssessmentTabProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [formData, setFormData] = useState<Partial<MitigationAssessment>>({
    assessorName: '',
    assessorRole: '',
    status: 'draft',
    q1_filtri_antipolline: false,
    q2_veicoli_elettrici: false,
    q3_gestione_rifiuti: false,
    q4_corridoi_ecologici: false,
    q5_aree_protette: false,
    q6_riforestazione: false,
    q7_irrigazione_efficiente: false,
    q8_energie_rinnovabili: false,
    q9_riduzione_consumo: false,
    q10_barriere_erosive: false,
    q11_agricoltura_sostenibile: false,
    q12_barriere_antirumore: false,
    q13_regolazione_traffico: false,
    q14_materiali_paesaggio: false,
    q15_fasce_vegetali: false,
    recommendationsNotes: ''
  });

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

  // Update form when data loads
  useEffect(() => {
    if (assessmentData) {
      setFormData(assessmentData);
    }
  }, [assessmentData]);

  // Create/Update assessment mutation
  const saveAssessmentMutation = useMutation({
    mutationFn: async (data: Partial<MitigationAssessment>) => {
      const url = assessmentData 
        ? `/api/mitigation-assessments/${assessmentData.id}`
        : '/api/mitigation-assessments';
      
      const method = assessmentData ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, companyId })
      });
      
      if (!response.ok) throw new Error('Failed to save assessment');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/mitigation-assessments'] });
      toast({
        title: 'Valutazione salvata',
        description: 'La valutazione di mitigazione è stata salvata con successo.',
      });
    },
    onError: () => {
      toast({
        title: 'Errore',
        description: 'Errore nel salvare la valutazione.',
        variant: 'destructive',
      });
    }
  });

  const updateAnswer = (questionKey: string, value: boolean) => {
    setFormData(prev => {
      const updated = { ...prev, [questionKey]: value };
      
      // Calculate total positive answers and compliance
      const positiveAnswers = Object.keys(updated)
        .filter(key => key.startsWith('q') && updated[key as keyof typeof updated])
        .length;
      
      updated.totalPositiveAnswers = positiveAnswers;
      updated.overallCompliant = positiveAnswers > 0;
      
      return updated;
    });
  };

  const handleSubmit = (status: 'draft' | 'submitted') => {
    if (!formData.assessorName || !formData.assessorRole) {
      toast({
        title: 'Errore',
        description: 'Nome e ruolo del valutatore sono obbligatori.',
        variant: 'destructive',
      });
      return;
    }

    saveAssessmentMutation.mutate({ ...formData, status });
  };

  const getComplianceStatus = () => {
    if (formData.overallCompliant) {
      return (
        <Badge className="bg-green-100 text-green-800 border-green-200">
          <CheckCircle className="w-3 h-3 mr-1" />
          Conforme - Progetto ammissibile
        </Badge>
      );
    } else {
      return (
        <Badge className="bg-red-100 text-red-800 border-red-200">
          <XCircle className="w-3 h-3 mr-1" />
          Non conforme - Almeno una risposta "SÌ" richiesta
        </Badge>
      );
    }
  };

  if (isLoading) {
    return <div className="p-6 text-center">Caricamento valutazione...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="banking-surface p-6 rounded-lg">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold text-slate-800">
            Opere di Mitigazione Ambientale
          </h3>
          {getComplianceStatus()}
        </div>
        
        <p className="text-slate-600 mb-4">
          Rispondere "SÌ" o "NO" a ciascuna delle seguenti 15 domande. 
          <strong className="text-green-700"> Almeno una risposta "SÌ" è richiesta per l'ammissibilità ai progetti.</strong>
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="assessor-name">Nome del Valutatore</Label>
            <input
              id="assessor-name"
              type="text"
              className="w-full p-2 border border-gray-300 rounded-md"
              value={formData.assessorName || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, assessorName: e.target.value }))}
              placeholder="Inserire nome completo"
            />
          </div>
          <div>
            <Label htmlFor="assessor-role">Ruolo del Valutatore</Label>
            <input
              id="assessor-role"
              type="text" 
              className="w-full p-2 border border-gray-300 rounded-md"
              value={formData.assessorRole || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, assessorRole: e.target.value }))}
              placeholder="es. Responsabile Ambientale"
            />
          </div>
        </div>
      </div>

      {/* Questions by Category */}
      <div className="space-y-6">
        {mitigationQuestions.map((category, categoryIndex) => {
          const IconComponent = category.icon;
          
          return (
            <Card key={categoryIndex} className="border-l-4 border-l-emerald-500">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center text-lg">
                  <IconComponent className={`w-5 h-5 mr-3 ${category.color}`} />
                  {categoryIndex + 1}. {category.category}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {category.questions.map((question, questionIndex) => (
                  <div key={question.key} className="flex items-start space-x-3 p-4 bg-slate-50 rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <span className="text-sm font-medium text-slate-700 min-w-[2rem]">
                          {categoryIndex === 0 ? questionIndex + 1 : 
                           categoryIndex === 1 ? questionIndex + 4 :
                           categoryIndex === 2 ? questionIndex + 7 :
                           categoryIndex === 3 ? questionIndex + 10 :
                           questionIndex + 12}.
                        </span>
                        <p className="text-sm text-slate-700 flex-1">{question.text}</p>
                      </div>
                    </div>
                    
                    <div className="flex space-x-4">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="radio"
                          name={question.key}
                          checked={formData[question.key as keyof typeof formData] === true}
                          onChange={() => updateAnswer(question.key, true)}
                          className="form-radio text-green-600"
                        />
                        <span className="text-sm font-medium text-green-700">SÌ</span>
                      </label>
                      
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="radio"
                          name={question.key}
                          checked={formData[question.key as keyof typeof formData] === false}
                          onChange={() => updateAnswer(question.key, false)}
                          className="form-radio text-red-600"
                        />
                        <span className="text-sm font-medium text-red-700">NO</span>
                      </label>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Results Summary */}
      <Card className="bg-slate-50 border border-slate-200">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-emerald-600">
                {formData.totalPositiveAnswers || 0}
              </div>
              <div className="text-sm text-slate-600">Risposte "SÌ"</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-slate-600">
                {15 - (formData.totalPositiveAnswers || 0)}
              </div>
              <div className="text-sm text-slate-600">Risposte "NO"</div>
            </div>
            <div className="text-center">
              <div className={`text-2xl font-bold ${formData.overallCompliant ? 'text-green-600' : 'text-red-600'}`}>
                {formData.overallCompliant ? 'CONFORME' : 'NON CONFORME'}
              </div>
              <div className="text-sm text-slate-600">Status ammissibilità</div>
            </div>
          </div>



          <div className="flex justify-end space-x-3">
            <Button
              variant="outline"
              onClick={() => handleSubmit('draft')}
              disabled={saveAssessmentMutation.isPending}
            >
              <Save className="w-4 h-4 mr-2" />
              Salva Bozza
            </Button>
            
            <Button
              onClick={() => handleSubmit('submitted')}
              disabled={saveAssessmentMutation.isPending || !formData.assessorName || !formData.assessorRole}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              <Send className="w-4 h-4 mr-2" />
              Invia Valutazione
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}