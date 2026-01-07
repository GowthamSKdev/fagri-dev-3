/**
 * European Number Format Utilities
 * Handles European decimal formats (0,45 and 1.234,56) for parcel data processing
 */

// Enhanced parser for European decimal formats
export function parseEuropeanNumber(input: any): number | undefined {
  if (input === null || input === undefined || input === '') return undefined;
  if (typeof input === 'number') return input;
  
  const str = String(input).trim();
  if (!str) return undefined;
  
  // Remove any non-numeric characters except dots, commas, and minus sign
  const cleaned = str.replace(/[^\d.,-]/g, '');
  if (!cleaned) return undefined;
  
  // EU format: 1.234,56 (dots for thousands, comma for decimal)
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  
  // US format: 1,234.56 (commas for thousands, dot for decimal)  
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(cleaned)) {
    return parseFloat(cleaned.replace(/,/g, ''));
  }
  
  // Simple decimal: 1234,56 or 1234.56
  const normalized = cleaned.replace(',', '.');
  const parsed = parseFloat(normalized);
  return isNaN(parsed) ? undefined : parsed;
}

// Safe conversion with fallback to 0
export function toNum(v: any): number {
  const result = parseEuropeanNumber(v);
  return result ?? 0;
}

// Validation helper for numeric inputs
export function isValidEuropeanNumber(input: string): boolean {
  if (!input.trim()) return false;
  return parseEuropeanNumber(input) !== undefined;
}

// Format number for display in European format
export function formatEuropeanNumber(value: number, decimals = 2): string {
  if (isNaN(value)) return '0';
  
  const formatted = value.toFixed(decimals);
  const parts = formatted.split('.');
  
  // Add thousand separators (dots) and use comma for decimal
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decimalPart = parts[1];
  
  return decimalPart ? `${integerPart},${decimalPart}` : integerPart;
}

// Type guard for number-like values
export function isNumeric(value: any): boolean {
  if (typeof value === 'number') return !isNaN(value);
  if (typeof value === 'string') return parseEuropeanNumber(value) !== undefined;
  return false;
}