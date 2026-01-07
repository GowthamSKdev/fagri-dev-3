import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";

interface ProjectFiltersProps {
  onFilterChange: (filters: {
    projectType?: string;
    region?: string;
    assignmentStatus?: string;
    search?: string;
  }) => void;
  currentFilters: {
    projectType?: string;
    region?: string;
    assignmentStatus?: string;
    search?: string;
  };
}

const ITALIAN_REGIONS = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna',
  'Friuli-Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche',
  'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana',
  'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto'
];

export function ProjectFilters({ onFilterChange, currentFilters }: ProjectFiltersProps) {
  const { currentLanguage } = useLanguage();

  const handleFilterChange = (key: string, value: string) => {
    onFilterChange({
      ...currentFilters,
      [key]: value === 'all' ? undefined : value,
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder={currentLanguage === 'it' ? 'Cerca progetto o azienda...' : 'Search project or company...'}
            className="pl-9"
            value={currentFilters.search || ''}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            data-testid="input-project-search"
          />
        </div>

        {/* Project Type Filter */}
        <Select
          value={currentFilters.projectType || 'all'}
          onValueChange={(value) => handleFilterChange('projectType', value)}
        >
          <SelectTrigger data-testid="select-project-type">
            <SelectValue placeholder={currentLanguage === 'it' ? 'Tipo Progetto' : 'Project Type'} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {currentLanguage === 'it' ? 'Tutti i Tipi' : 'All Types'}
            </SelectItem>
            <SelectItem value="renewable_energy">
              {currentLanguage === 'it' ? '🔆 Energie Rinnovabili' : '🔆 Renewable Energy'}
            </SelectItem>
            <SelectItem value="carbon_farming">
              {currentLanguage === 'it' ? '🌱 Carbon Farming' : '🌱 Carbon Farming'}
            </SelectItem>
          </SelectContent>
        </Select>

        {/* Region Filter */}
        <Select
          value={currentFilters.region || 'all'}
          onValueChange={(value) => handleFilterChange('region', value)}
        >
          <SelectTrigger data-testid="select-region">
            <SelectValue placeholder={currentLanguage === 'it' ? 'Regione' : 'Region'} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {currentLanguage === 'it' ? 'Tutte le Regioni' : 'All Regions'}
            </SelectItem>
            {ITALIAN_REGIONS.map((region) => (
              <SelectItem key={region} value={region}>
                {region}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Assignment Status Filter */}
        <Select
          value={currentFilters.assignmentStatus || 'all'}
          onValueChange={(value) => handleFilterChange('assignmentStatus', value)}
        >
          <SelectTrigger data-testid="select-assignment-status">
            <SelectValue placeholder={currentLanguage === 'it' ? 'Stato Assegnazione' : 'Assignment Status'} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {currentLanguage === 'it' ? 'Tutti gli Stati' : 'All Status'}
            </SelectItem>
            <SelectItem value="unassigned">
              {currentLanguage === 'it' ? '🟠 Non Assegnato' : '🟠 Unassigned'}
            </SelectItem>
            <SelectItem value="assigned">
              {currentLanguage === 'it' ? '🟢 Assegnato' : '🟢 Assigned'}
            </SelectItem>
            <SelectItem value="in_progress">
              {currentLanguage === 'it' ? '🔵 In Corso' : '🔵 In Progress'}
            </SelectItem>
            <SelectItem value="completed">
              {currentLanguage === 'it' ? '✅ Completato' : '✅ Completed'}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
