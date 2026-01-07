import { useState, useEffect, useRef } from 'react';
import { Search, MapPin, Building2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';

interface Municipality {
  municipality: string;
  province: string;
  region: string;
  postalCode: string;
  cadastralCode: string;
  population: number;
}

interface MunicipalityAutocompleteProps {
  onMunicipalitySelect: (municipality: Municipality) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  // Controlled inputs for manual entry
  cityValue?: string;
  postalCodeValue?: string;
  provinceValue?: string;
  onCityChange?: (value: string) => void;
  onPostalCodeChange?: (value: string) => void;
  onProvinceChange?: (value: string) => void;
}

export function MunicipalityAutocomplete({
  onMunicipalitySelect,
  placeholder,
  className = "",
  disabled = false,
  cityValue = "",
  postalCodeValue = "",
  provinceValue = "",
  onCityChange,
  onPostalCodeChange,
  onProvinceChange
}: MunicipalityAutocompleteProps) {
  const { t } = useLanguage();
  
  const municipalityTexts = {
    placeholder: placeholder || t('municipalitySearch') || "Search municipality or enter cadastral code...",
    searching: t('searching') || "Searching...",
    municipalityNotFound: t('municipalityNotFound') || "Municipality not found? Enter manually",
    noMunicipalityFound: t('noMunicipalityFound') || "No municipality found for",
    enterManually: t('enterDataManually') || "Enter data manually",
    typeToSearch: t('typeToSearch') || "Type at least 2 characters to search",
    postalCode: t('postalCode') || "Postal Code",
    cadastral: t('cadastral') || "Cadastral",
    province: t('province') || "Province",
    municipality: t('municipality') || "Municipality",
    manualEntry: t('manualEntry') || "Manual Entry",
    municipalityRequired: t('municipalityRequired') || "Municipality *",
    postalCodeRequired: t('postalCodeRequired') || "Postal Code *",
    provinceRequired: t('provinceRequired') || "Province *",
    backToSearch: t('backToSearch') || "Back to search",
    important: t('important') || "Important",
    bothRequired: t('bothMunicipalityProvinceRequired') || "Both Municipality and Province are required (duplicate city names exist across provinces)"
  };
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // INTELLIGENT SEARCH: Auto-detect input type and search accordingly
  const searchMunicipalities = async (query: string) => {
    if (!query || query.length < 2) {
      setMunicipalities([]);
      return;
    }

    // CRITICAL: Clear old results before starting new search
    setMunicipalities([]);
    setIsLoading(true);
    try {
      const trimmedQuery = query.trim().toUpperCase();
      let endpoint = '';
      let isSpecialSearch = false;

      // SMART DETECTION: What type of input is this?
      
      // 1. POSTAL CODE (5 digits): "00100", "20121"
      if (/^\d{5}$/.test(trimmedQuery)) {
        endpoint = `/api/municipalities/by-postal-code/${trimmedQuery}`;
        isSpecialSearch = true;
      }
      
      // 2. CADASTRAL CODE (4 alphanumeric BUT starts with letter + 3 digits): "H501", "F205"
      else if (/^[A-Z][0-9]{3}$/.test(trimmedQuery)) {
        endpoint = `/api/municipalities/by-cadastral/${trimmedQuery}`;
        isSpecialSearch = true;
      }
      
      // 3. PROVINCE CODE (2 letters): "RM", "MI" 
      else if (/^[A-Z]{2}$/.test(trimmedQuery)) {
        endpoint = `/api/municipalities/search?q=${encodeURIComponent(trimmedQuery)}&limit=12`;
      }
      
      // 4. MUNICIPALITY NAME: "Roma", "Milano", "Napoli"
      else {
        endpoint = `/api/municipalities/search?q=${encodeURIComponent(query)}&limit=8`;
      }

      const response = await fetch(endpoint);
      if (response.ok) {
        const data = await response.json();
        
        if (isSpecialSearch) {
          // Postal code or cadastral code - could return single item or array
          if (data.municipality) {
            // Single municipality (cadastral search)
            setMunicipalities([data]);
          } else if (data.municipalities && data.municipalities.length > 0) {
            // Multiple municipalities (postal code search)
            setMunicipalities(data.municipalities);
          } else {
            setMunicipalities([]);
          }
        } else if (data.municipalities) {
          // Name or province search - always returns array
          setMunicipalities(data.municipalities);
        } else {
          setMunicipalities([]);
        }
      }
    } catch (error) {
      console.error('Error searching municipalities:', error);
      setMunicipalities([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Debounced search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      searchMunicipalities(searchTerm);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  // Close dropdown when clicking outside (but DON'T clear searchTerm!)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        // CRITICAL FIX: Don't clear searchTerm when clicking outside!
        // setSearchTerm(''); // REMOVED - This was causing the text to disappear!
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    setSearchTerm(term);
    setIsOpen(true);
    
    // CRITICAL: Clear old results immediately on input change
    if (term.length < 2) {
      setMunicipalities([]);
    }
  };

  const handleSelect = async (municipality: Municipality) => {
    console.log('🎯 Municipality selected:', municipality);
    
    // If postal code is missing, fetch it by municipality name + province
    if (!municipality.postalCode || municipality.postalCode.trim() === '') {
      console.log('📍 CAP missing, searching by municipality + province...');
      setIsLoading(true);
      
      try {
        // Search for postal codes for this municipality
        const response = await fetch(`/api/municipalities/search?q=${encodeURIComponent(municipality.municipality + ' ' + municipality.province)}&limit=1`);
        if (response.ok) {
          const data = await response.json();
          if (data.municipalities && data.municipalities.length > 0 && data.municipalities[0].postalCode) {
            municipality.postalCode = data.municipalities[0].postalCode;
            console.log('✅ CAP found:', municipality.postalCode);
          }
        }
      } catch (error) {
        console.error('Error fetching postal code:', error);
      } finally {
        setIsLoading(false);
      }
    }
    
    onMunicipalitySelect(municipality);
    setSearchTerm(municipality.municipality || ''); 
    setIsOpen(false);
    setShowManualEntry(false);
    setMunicipalities([]);
    inputRef.current?.blur();
  };

  const handleInputFocus = () => {
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      // CRITICAL FIX: Don't clear searchTerm on ESC - keep selected municipality visible!
      // setSearchTerm(''); // REMOVED - This was also causing text to disappear
    }
  };

  const handleManualEntry = () => {
    setShowManualEntry(true);
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="space-y-4">
      {/* Main Search Input */}
      <div className="relative" ref={dropdownRef}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <input
            ref={inputRef}
            type="text"
            value={searchTerm || cityValue || ''}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onKeyDown={handleKeyDown}
            placeholder={municipalityTexts.placeholder}
            className={`pl-10 pr-10 py-2 w-full border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${className}`}
            autoComplete="off"
          />
          {/* Loading Spinner - Visible in Input Field */}
          {isLoading && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <div className="animate-spin h-4 w-4 border-2 border-blue-500 border-t-transparent rounded-full"></div>
            </div>
          )}
        </div>
        
        {isOpen && (
          <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-64 overflow-auto">
            {isLoading ? (
              <div className="px-4 py-3 text-center text-gray-500">
                <div className="animate-spin inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full mr-2"></div>
                {municipalityTexts.searching}
              </div>
            ) : municipalities.length > 0 ? (
              <>
                {municipalities.map((municipality, index) => (
                  <button
                    key={`${municipality.cadastralCode}-${index}`}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      console.log('🖱️ CLICK EVENT TRIGGERED on:', municipality.municipality);
                      handleSelect(municipality);
                    }}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      console.log('🖱️ MOUSEDOWN EVENT on:', municipality.municipality);
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-blue-50 focus:bg-blue-50 focus:outline-none border-b border-gray-100 last:border-b-0"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-gray-900">
                          {municipality.municipality}
                        </div>
                        <div className="text-sm text-gray-600">
                          {municipality.province} - {municipality.region}
                        </div>
                        <div className="text-xs text-gray-500 flex items-center gap-2">
                          <span>CAP: {municipality.postalCode}</span>
                          <span>•</span>
                          <span>Catasto: {municipality.cadastralCode}</span>
                        </div>
                      </div>
                      <MapPin className="h-4 w-4 text-gray-400" />
                    </div>
                  </button>
                ))}
                <div className="px-4 py-2 bg-gray-50 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={handleManualEntry}
                    className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
                  >
                    <Building2 className="h-3 w-3" />
                    {municipalityTexts.municipalityNotFound}
                  </button>
                </div>
              </>
            ) : searchTerm.length >= 2 ? (
              <div className="px-4 py-3">
                <div className="text-gray-500 text-sm mb-2">
                  {municipalityTexts.noMunicipalityFound} "{searchTerm}"
                </div>
                <button
                  type="button"
                  onClick={handleManualEntry}
                  className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
                >
                  <Building2 className="h-3 w-3" />
                  {municipalityTexts.enterManually}
                </button>
              </div>
            ) : (
              <div className="px-4 py-3 text-gray-500 text-sm">
                <div className="mb-2">{municipalityTexts.typeToSearch}</div>
                <div className="text-xs text-gray-400 space-y-1">
                  <div className="flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 7.89a1 1 0 001.42 0L21 7M13 13l7-7M6 3l7 7" />
                    </svg>
                    <strong>{municipalityTexts.postalCode}:</strong> 00184, 20121, 10100
                  </div>
                  <div className="flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1" />
                    </svg>
                    <strong>{municipalityTexts.cadastral}:</strong> H501, F205, A074
                  </div>
                  <div className="flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    </svg>
                    <strong>{municipalityTexts.province}:</strong> RM, MI, TO
                  </div>
                  <div className="flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                    </svg>
                    <strong>{municipalityTexts.municipality}:</strong> Roma, Milano, Torino
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Manual Entry Mode */}
      {showManualEntry && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Building2 className="h-4 w-4 text-yellow-600" />
            <span className="text-sm font-medium text-yellow-800">
              {municipalityTexts.manualEntry}
            </span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                {municipalityTexts.municipalityRequired}
              </label>
              <Input
                value={cityValue}
                onChange={(e) => onCityChange?.(e.target.value)}
                placeholder="e.g. Roma"
                className="text-sm"
              />
            </div>
            
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                {municipalityTexts.postalCodeRequired}
              </label>
              <Input
                value={postalCodeValue}
                onChange={(e) => onPostalCodeChange?.(e.target.value)}
                placeholder="e.g. 00100, 10115, SW1A 1AA, K1A 0A6"
                maxLength={10}
                className="text-sm"
              />
            </div>
            
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                {municipalityTexts.provinceRequired}
              </label>
              <Input
                value={provinceValue}
                onChange={(e) => onProvinceChange?.(e.target.value)}
                placeholder="e.g. RM, Baden-Württemberg, California"
                maxLength={50}
                className="text-sm"
              />
            </div>
          </div>
          
          <div className="mt-3 flex flex-col gap-2">
            <Button
              type="button"
              onClick={() => setShowManualEntry(false)}
              variant="outline"
              size="sm"
              className="w-fit"
            >
              {municipalityTexts.backToSearch}
            </Button>
            <div className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded p-2 flex items-center gap-1">
              <span>⚠️</span>
              <span><strong>{municipalityTexts.important}:</strong> {municipalityTexts.bothRequired}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}