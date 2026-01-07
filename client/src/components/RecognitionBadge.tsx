import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { EXCLUSION_PATTERNS } from "@shared/mappings/exclusionPatterns";
import { EXCLUSION_MESSAGES, type ExclusionReasonCode } from "@shared/mappings/occupationCodes";

interface RecognitionBadgeProps {
  confidence?: number;
  strategy?: string;
  detail?: string | null;
  exclusionReason?: string | null;
  reasonCode?: ExclusionReasonCode | null;
  requiresDisambiguation?: boolean;
  isMatched: boolean;
  originalCropName?: string | null;
  occupationCode?: string | null;
}

// Helper function to get badge styling based on reason code
function getExclusionBadgeStyle(reasonCode?: ExclusionReasonCode | null): {
  borderColor: string;
  textColor: string;
  icon: typeof XCircle;
} {
  if (!reasonCode) {
    return {
      borderColor: 'border-red-400',
      textColor: 'text-red-700',
      icon: XCircle
    };
  }

  switch (reasonCode) {
    case 'NON_AGR_ORNAMENTAL':
      return {
        borderColor: 'border-pink-400',
        textColor: 'text-pink-700',
        icon: XCircle
      };
    case 'NON_AGR_WILD':
    case 'NON_AGR_INDUSTRIAL':
      return {
        borderColor: 'border-purple-400',
        textColor: 'text-purple-700',
        icon: XCircle
      };
    case 'BOTANICAL_MISMATCH':
      return {
        borderColor: 'border-amber-400',
        textColor: 'text-amber-700',
        icon: AlertTriangle
      };
    case 'NON_AGRICULTURAL':
      return {
        borderColor: 'border-gray-400',
        textColor: 'text-gray-700',
        icon: XCircle
      };
    case 'NON_CO2_RELEVANT':
    case 'SYNONYM_NOT_PRIMARY':
    case 'GENERIC_FODDER':
      return {
        borderColor: 'border-orange-400',
        textColor: 'text-orange-700',
        icon: XCircle
      };
    case 'NO_CO2_BINDING':
      return {
        borderColor: 'border-red-500',
        textColor: 'text-red-800',
        icon: XCircle
      };
    default:
      return {
        borderColor: 'border-red-400',
        textColor: 'text-red-700',
        icon: XCircle
      };
  }
}

// Helper function to translate exclusion reasons
function translateExclusionReason(reason: string | null | undefined, language: 'it' | 'en' | 'de'): string {
  if (!reason) return '';
  
  // Try to find a matching pattern by English reason text
  for (const pattern of EXCLUSION_PATTERNS) {
    if (pattern.reason.en === reason || pattern.reason.it === reason || pattern.reason.de === reason) {
      return pattern.reason[language];
    }
  }
  
  // Fallback: Try to translate common phrases
  const commonTranslations: Record<string, Record<'it' | 'en' | 'de', string>> = {
    'Tare - Landscape elements': {
      it: 'Tare - Elementi caratteristici del paesaggio',
      en: 'Tare - Landscape elements',
      de: 'Tare - Landschaftselemente'
    },
    'Tare - Area excluded from cultivation': {
      it: 'Tare - Superficie esclusa dalla coltivazione',
      en: 'Tare - Area excluded from cultivation',
      de: 'Tare - Von der Bewirtschaftung ausgeschlossene Fläche'
    },
    'Water body': {
      it: 'Acque - Superficie acquatica',
      en: 'Water body',
      de: 'Gewässer - Wasserfläche'
    },
    'Non-agricultural use - Tare and fallow land': {
      it: 'Uso non agricolo - Tare ed incolti',
      en: 'Non-agricultural use - Tare and fallow land',
      de: 'Nicht landwirtschaftliche Nutzung - Tare und Brachland'
    },
    'Non-agricultural use - Buildings': {
      it: 'Uso non agricolo - Fabbricati',
      en: 'Non-agricultural use - Buildings',
      de: 'Nicht landwirtschaftliche Nutzung - Gebäude'
    },
    'Tare - Not usable for cultivation': {
      it: 'Tare - Non utilizzabile per coltivazione',
      en: 'Tare - Not usable for cultivation',
      de: 'Tare - Nicht nutzbar für Anbau'
    },
    'Roads - Infrastructure': {
      it: 'Strade - Infrastruttura viaria',
      en: 'Roads - Infrastructure',
      de: 'Straßen - Verkehrsinfrastruktur'
    }
  };
  
  if (commonTranslations[reason]) {
    return commonTranslations[reason][language];
  }
  
  // Return original if no translation found
  return reason;
}

export function RecognitionBadge({
  confidence = 0,
  strategy = 'unrecognized',
  detail,
  exclusionReason,
  reasonCode,
  requiresDisambiguation = false,
  isMatched,
  originalCropName,
  occupationCode
}: RecognitionBadgeProps) {
  const { currentLanguage } = useLanguage();
  
  // Excluded items
  if (exclusionReason || reasonCode) {
    const badgeStyle = getExclusionBadgeStyle(reasonCode);
    const Icon = badgeStyle.icon;
    
    // Use structured reason_code message if available, otherwise fall back to old exclusionReason
    const displayMessage = reasonCode 
      ? EXCLUSION_MESSAGES[reasonCode][currentLanguage]
      : translateExclusionReason(exclusionReason, currentLanguage);
    
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline" className={`gap-1 ${badgeStyle.borderColor} ${badgeStyle.textColor}`}>
              <Icon className="h-3 w-3" />
              {currentLanguage === 'it' ? 'Escluso' : 'Excluded'}
            </Badge>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p className="font-semibold">{currentLanguage === 'it' ? 'Escluso dal calcolo CO₂' : 'Excluded from CO₂ calculation'}</p>
            {occupationCode && originalCropName && (
              <p className="text-sm font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded my-1">
                {occupationCode} - {originalCropName}
              </p>
            )}
            <p className="text-sm">{displayMessage}</p>
            {reasonCode && (
              <p className="text-xs text-gray-500 mt-1">
                {currentLanguage === 'it' ? 'Categoria' : 'Category'}: {reasonCode}
              </p>
            )}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  
  // Unrecognized
  if (!isMatched) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline" className="gap-1 border-orange-400 text-orange-700">
              <HelpCircle className="h-3 w-3" />
              {currentLanguage === 'it' ? 'Non riconosciuto' : 'Unrecognized'}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p className="text-sm">
              {currentLanguage === 'it' 
                ? 'Tipo di coltura non riconosciuto - richiede assegnazione manuale' 
                : 'Crop type not recognized - needs manual assignment'}
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  
  // Requires disambiguation
  if (requiresDisambiguation) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline" className="gap-1 border-amber-400 text-amber-700">
              <AlertTriangle className="h-3 w-3" />
              {Math.round(confidence * 100)}%
            </Badge>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p className="font-semibold">{currentLanguage === 'it' ? 'Richiede Verifica' : 'Needs Review'}</p>
            <p className="text-sm">
              {detail || (currentLanguage === 'it' 
                ? 'Tipo di coltura ambiguo - verificare' 
                : 'Ambiguous crop type - please verify')}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {currentLanguage === 'it' ? 'Strategia' : 'Strategy'}: {strategy}
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  
  // Manual confirmation (100% confidence with manual_confirmed strategy)
  if (strategy === 'manual_confirmed') {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline" className="gap-1 border-emerald-500 text-emerald-700 bg-emerald-50">
              <CheckCircle2 className="h-3 w-3" />
              {currentLanguage === 'it' ? 'Verificato' : 'Verified'}
            </Badge>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p className="font-semibold">{currentLanguage === 'it' ? 'Verificato Manualmente' : 'Manually Verified'}</p>
            <p className="text-sm">
              {currentLanguage === 'it' ? 'Utente ha confermato questa corrispondenza' : 'User confirmed this match'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {currentLanguage === 'it' ? 'Confidenza' : 'Confidence'}: 100%
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  
  // High confidence match (≥90%)
  if (confidence >= 0.9) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline" className="gap-1 border-emerald-400 text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              {Math.round(confidence * 100)}%
            </Badge>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p className="font-semibold">
              {currentLanguage === 'it' ? 'Corrispondenza Alta Confidenza' : 'High Confidence Match'}
            </p>
            {detail && <p className="text-sm">{detail}</p>}
            <p className="text-xs text-gray-500 mt-1">
              {currentLanguage === 'it' ? 'Strategia' : 'Strategy'}: {strategy}
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  
  // Medium confidence (70-89%)
  if (confidence >= 0.7) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline" className="gap-1 border-blue-400 text-blue-700">
              <CheckCircle2 className="h-3 w-3" />
              {Math.round(confidence * 100)}%
            </Badge>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p className="font-semibold">
              {currentLanguage === 'it' ? 'Buona Corrispondenza' : 'Good Match'}
            </p>
            {detail && <p className="text-sm">{detail}</p>}
            <p className="text-xs text-gray-500 mt-1">
              {currentLanguage === 'it' ? 'Strategia' : 'Strategy'}: {strategy}
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  
  // Low confidence (<70%)
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>
          <Badge variant="outline" className="gap-1 border-yellow-400 text-yellow-700">
            <AlertTriangle className="h-3 w-3" />
            {Math.round(confidence * 100)}%
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <p className="font-semibold">
            {currentLanguage === 'it' ? 'Bassa Confidenza - Verificare' : 'Low Confidence - Verify'}
          </p>
          {detail && <p className="text-sm">{detail}</p>}
          <p className="text-xs text-gray-500 mt-1">
            {currentLanguage === 'it' ? 'Strategia' : 'Strategy'}: {strategy}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
