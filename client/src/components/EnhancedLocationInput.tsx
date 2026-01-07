import { useState, useEffect, useRef } from 'react';
import { Search, AlertCircle, CheckCircle2, MapPin } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';

// Enhanced location data interface matching backend
interface EnhancedLocationData {
  coordinates: {
    latitude: number;
    longitude: number;
  };
  address: {
    municipality: string;
    province: string;
    region: string;
    postalCode?: string;
    country: string;
    formattedAddress: string;
  };
  metadata: {
    googlePlaceId: string;
    cadastralCode?: string;
    confidenceScore: number;
    addressType: string;
    inputText: string;
  };
}

interface EnhancedLocationInputProps {
  onLocationSelect: (locationData: EnhancedLocationData) => void;
  projectType: 'renewable' | 'carbon';
  placeholder?: string;
  className?: string;
  initialValue?: string;
  value?: string;
  disabled?: boolean;
}

export function EnhancedLocationInput({
  onLocationSelect,
  projectType,
  placeholder,
  className = "",
  initialValue = "",
  value,
  disabled = false
}: EnhancedLocationInputProps) {
  const { currentLanguage } = useLanguage();
  const [searchTerm, setSearchTerm] = useState(value || initialValue);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationData, setLocationData] = useState<EnhancedLocationData | null>(null);
  const [suggestions, setSuggestions] = useState<EnhancedLocationData[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [justSelected, setJustSelected] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);

  const texts = {
    en: {
      placeholder: placeholder || "Enter project location (e.g., 'Roma, Lazio' or '00100')",
      searching: "Searching location...",
      notFound: "Location not found",
      error: "Location lookup failed"
    },
    it: {
      placeholder: placeholder || "Inserisci ubicazione progetto (es. 'Roma, Lazio' o '00100')",
      searching: "Ricerca in corso...",
      notFound: "Ubicazione non trovata",
      error: "Ricerca ubicazione fallita"
    }
  };

  const t = texts[currentLanguage as keyof typeof texts];

  // Get autocomplete suggestions using Google Places API
  const getSuggestions = async (input: string) => {
    if (!input || input.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      console.log(`🔍 Getting suggestions for: "${input}"`);
      
      const response = await fetch('/api/geolocation/suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          locationInput: input,
          projectType,
          maxResults: 5
        })
      });

      const data = await response.json();
      
      if (data.success && data.suggestions) {
        console.log(`✅ Got ${data.suggestions.length} suggestions`);
        setSuggestions(data.suggestions);
        setShowSuggestions(true);
      } else {
        console.warn('No suggestions found:', data.message);
        setSuggestions([]);
        setShowSuggestions(false);
      }
    } catch (error) {
      console.error('Error getting suggestions:', error);
      setError(t.error);
      setSuggestions([]);
      setShowSuggestions(false);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle input change with debouncing
  useEffect(() => {
    // Skip search if the text matches what we just selected
    if (searchTerm === selectedLocation) {
      return;
    }
    
    const timeoutId = setTimeout(() => {
      if (searchTerm.trim()) {
        getSuggestions(searchTerm);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchTerm, selectedLocation]);

  // Handle suggestion selection
  const handleSuggestionSelect = (suggestion: EnhancedLocationData) => {
    const locationText = `${suggestion.address.municipality}, ${suggestion.address.province}`;
    
    // CRITICAL: Clear everything BEFORE setting new value to prevent re-render with suggestions
    setSuggestions([]);  
    setShowSuggestions(false);
    
    // Store selected location to prevent new search
    setSelectedLocation(locationText);
    
    // Now set the new values
    setSearchTerm(locationText);
    setLocationData(suggestion);
    onLocationSelect(suggestion);
    
    console.log('📍 Location selected:', {
      municipality: suggestion.address.municipality,
      province: suggestion.address.province,
      coordinates: suggestion.coordinates
    });
  };

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className={`relative ${className}`} ref={inputRef}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        
        <Input
          value={searchTerm}
          onChange={(e) => {
            const newValue = e.target.value;
            setSearchTerm(newValue);
            // Reset selected location when user types manually
            if (newValue !== selectedLocation) {
              setSelectedLocation('');
            }
          }}
          onFocus={() => {
            // Only show suggestions if not the selected location
            if (suggestions.length > 0 && searchTerm !== selectedLocation) {
              setShowSuggestions(true);
            }
          }}
          onKeyDown={(e) => {
            // CRITICAL FIX: Prevent Enter key from submitting the form
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              // If there are suggestions and user pressed Enter, select the first one
              if (showSuggestions && suggestions.length > 0) {
                handleSuggestionSelect(suggestions[0]);
              }
            }
          }}
          placeholder={t.placeholder}
          className={`pl-10 pr-10 ${className}`}
          disabled={disabled}
          data-testid="input-location-search"
        />

        {/* Loading/Status Icon */}
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
          {isLoading && (
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
          )}
          {!isLoading && locationData && (
            <CheckCircle2 className="w-4 h-4 text-green-600" />
          )}
          {!isLoading && error && (
            <AlertCircle className="w-4 h-4 text-red-600" />
          )}
        </div>
      </div>

      {/* Suggestions Dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div 
          className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-auto"
          data-testid="dropdown-location-suggestions"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              onClick={() => handleSuggestionSelect(suggestion)}
              className="w-full px-4 py-3 text-left hover:bg-gray-50 focus:bg-gray-50 focus:outline-none border-b border-gray-100 last:border-b-0"
              data-testid={`suggestion-location-${index}`}
            >
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-gray-900 truncate">
                    {suggestion.address.municipality}
                  </div>
                  <div className="text-sm text-gray-500 truncate">
                    {suggestion.address.province} • {suggestion.address.region}
                  </div>
                  <div className="text-xs text-gray-400 truncate mt-1">
                    {suggestion.address.formattedAddress}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mt-2 text-sm text-red-600 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

    </div>
  );
}