/**
 * EUFD Catalog Resolver
 * 
 * Zentrale Stelle für den Zugriff auf EUFD Crops
 * Merged offizielle EUFD2025-001 Liste mit Expert-Extensions
 * 
 * Verwendet von:
 * - Excel-Import (Carbon Farming)
 * - CO2-Berechnung
 * - Frontend (Orange-Punkt Kennzeichnung)
 */

import { EUFD_2025_001_CATALOG, EufdCrop } from './EUFD-FINAL-NOV-2025.js';
import { EUFD_EXPERT_EXTENSIONS, isExpertExtension } from './EUFD-EXPERT-EXTENSIONS-2025.js';

/**
 * Vollständiger EUFD Catalog (Offizielle Liste + Expert Extensions)
 */
let FULL_CATALOG: EufdCrop[] | null = null;

/**
 * Initialisiert den Full Catalog (lazy loading)
 * ⚠️ WICHTIG: Gibt shallow copy zurück um Mutation zu verhindern!
 */
function initializeCatalog(): EufdCrop[] {
  if (!FULL_CATALOG) {
    FULL_CATALOG = [...EUFD_2025_001_CATALOG, ...EUFD_EXPERT_EXTENSIONS];
  }
  // Return shallow copy to prevent mutation of cached catalog
  return [...FULL_CATALOG];
}

/**
 * Holt ein Crop per Key aus dem kompletten Catalog
 * @param key - Der Crop Key (z.B. "mais", "soia")
 * @returns Das EufdCrop oder undefined wenn nicht gefunden
 */
export function getCropByKey(key: string): EufdCrop | undefined {
  const catalog = initializeCatalog();
  return catalog.find(crop => crop.key === key);
}

/**
 * Prüft ob ein Crop existiert (in offizieller Liste ODER Extensions)
 * @param key - Der Crop Key
 * @returns true wenn gefunden
 */
export function cropExists(key: string): boolean {
  return getCropByKey(key) !== undefined;
}

/**
 * Holt den CO2-Wert pro Hektar für ein Crop
 * @param key - Der Crop Key
 * @returns CO2 t/ha oder null wenn nicht gefunden oder pro Plant
 */
export function getCo2PerHectare(key: string): number | null {
  const crop = getCropByKey(key);
  if (!crop) return null;
  if (crop.unit !== 'ha') return null;
  return crop.baseRateTons;
}

/**
 * Holt den CO2-Wert pro Pflanze für ein Crop
 * @param key - Der Crop Key
 * @returns CO2 kg/plant oder null wenn nicht gefunden oder pro Hectare
 */
export function getCo2PerPlant(key: string): number | null {
  const crop = getCropByKey(key);
  if (!crop) return null;
  if (crop.unit !== 'plant') return null;
  return crop.baseRateTons;
}

/**
 * Prüft ob ein Crop ein Expert-Extension ist (Orange Punkt)
 * @param key - Der Crop Key
 * @returns true wenn Expert-Extension (braucht Review)
 */
export function needsReview(key: string): boolean {
  return isExpertExtension(key);
}

/**
 * Holt alle Crops (für Dropdown-Listen etc.)
 * @returns Shallow copy aller EUFD Crops (verhindert Mutation)
 */
export function getAllCrops(): EufdCrop[] {
  return initializeCatalog(); // Already returns shallow copy
}

/**
 * Holt nur offizielle EUFD Crops (ohne Extensions)
 * @returns Shallow copy nur offizielle Crops (grüner Punkt)
 */
export function getOfficialCrops(): EufdCrop[] {
  return [...EUFD_2025_001_CATALOG]; // Shallow copy to prevent mutation
}

/**
 * Holt nur Expert-Extension Crops
 * @returns Shallow copy nur Expert-Extensions (oranger Punkt)
 */
export function getExpertExtensionCrops(): EufdCrop[] {
  return [...EUFD_EXPERT_EXTENSIONS]; // Shallow copy to prevent mutation
}

/**
 * Debug Info für ein Crop
 */
export interface CropDebugInfo {
  key: string;
  found: boolean;
  isExpertExtension: boolean;
  co2Value: number | null;
  unit: 'ha' | 'plant' | null;
  italianName: string | null;
}

/**
 * Holt Debug-Informationen für ein Crop
 * @param key - Der Crop Key
 * @returns Debug-Informationen
 */
export function getCropDebugInfo(key: string): CropDebugInfo {
  const crop = getCropByKey(key);
  
  return {
    key,
    found: crop !== undefined,
    isExpertExtension: needsReview(key),
    co2Value: crop?.baseRateTons ?? null,
    unit: crop?.unit ?? null,
    italianName: crop?.italianName ?? null
  };
}
