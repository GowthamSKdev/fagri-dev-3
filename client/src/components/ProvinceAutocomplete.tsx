import { useState, useRef, useEffect } from 'react';
import { ITALIAN_PROVINCES } from '../utils/italianProvinces';

interface ProvinceAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function ProvinceAutocomplete({ value, onChange, placeholder = "Inizia a digitare...", className }: ProvinceAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Filter provinces based on search term
  const filteredProvinces = ITALIAN_PROVINCES.filter(province =>
    province.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    province.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    province.region.toLowerCase().includes(searchTerm.toLowerCase())
  ).slice(0, 10); // Show max 10 results

  // Get display value
  const displayValue = value ? ITALIAN_PROVINCES.find(p => p.code === value)?.name || value : '';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    setSearchTerm(term);
    setIsOpen(true);
  };

  const handleSelect = (province: typeof ITALIAN_PROVINCES[0]) => {
    onChange(province.code);
    setSearchTerm('');
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const handleInputFocus = () => {
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <input
        ref={inputRef}
        type="text"
        value={isOpen ? searchTerm : displayValue}
        onChange={handleInputChange}
        onFocus={handleInputFocus}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={className}
        autoComplete="off"
      />
      
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-300 rounded-md shadow-lg max-h-60 overflow-auto">
          {filteredProvinces.length > 0 ? (
            filteredProvinces.map((province) => (
              <button
                key={province.code}
                type="button"
                onClick={() => handleSelect(province)}
                className="w-full px-3 py-2 text-left hover:bg-slate-100 focus:bg-slate-100 focus:outline-none border-b border-slate-100 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{province.code} - {province.name}</span>
                  <span className="text-xs text-slate-500">{province.region}</span>
                </div>
              </button>
            ))
          ) : searchTerm ? (
            <div className="px-3 py-2 text-slate-500 text-sm">
              Nessuna provincia trovata per "{searchTerm}"
            </div>
          ) : (
            <div className="px-3 py-2 text-slate-500 text-sm">
              Inizia a digitare per cercare...
            </div>
          )}
        </div>
      )}
    </div>
  );
}