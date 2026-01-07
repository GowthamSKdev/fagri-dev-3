/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                                                                           ║
 * ║                  EUFD EXPERT EXTENSIONS - November 2025                  ║
 * ║                                                                           ║
 * ║              EXPERT-ADDED CROPS (NOT IN OFFICIAL EUFD2025-001)           ║
 * ║                                                                           ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 * 
 * STATUS: PENDING REVIEW - Orange Dot
 * 
 * Diese Datei enthält Crops die vom Expert hinzugefügt wurden, aber NICHT
 * im offiziellen EUFD2025-001 Standard enthalten sind.
 * 
 * WICHTIG:
 * - Diese Crops erhalten einen ORANGEN PUNKT im Frontend
 * - Sie müssen vom Certification Officer überprüft werden
 * - Nach Genehmigung können sie in die nächste EUFD-Version übernommen werden
 * 
 * QUELLE: Expert-Feedback vom 09.11.2025
 * ERSTELLT: 10.11.2025
 */

import { EufdCrop } from './EUFD-FINAL-NOV-2025.js';

/**
 * Expert-hinzugefügte Crops mit PENDING_REVIEW Status
 * Diese werden mit ORANGEN PUNKT gekennzeichnet
 */
export const EUFD_EXPERT_EXTENSIONS: EufdCrop[] = [
  // ============================================================================
  // BATCH 1: Codes 004-005 (10.11.2025)
  // STATUS: APPROVED ✅ - Moved to official EUFD-FINAL-NOV-2025 catalog (18.11.2025)
  // - soia: 4 t/ha (Code 004)
  // - girasole: 14 t/ha (Code 005)
  // - lino: 3.8 t/ha (Code 055)
  // - canapa: 12 t/ha (Code 056)
  // ============================================================================
  
  // ============================================================================
  // BATCH 2: Codes 122, 130, 131 (10.11.2025)
  // ============================================================================
  { 
    key: 'fagiolo', 
    italianName: 'Fagiolo', 
    category: 'COLTURE_AGRARIE_ERBACEE', 
    baseRateTons: 20, 
    unit: 'ha', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 122)' 
  },
  { 
    key: 'melone', 
    italianName: 'Melone', 
    category: 'COLTURE_AGRARIE_ERBACEE', 
    baseRateTons: 20, 
    unit: 'ha', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 130)' 
  },
  { 
    key: 'ortive', 
    italianName: 'Ortive a pieno campo', 
    category: 'COLTURE_AGRARIE_ERBACEE', 
    baseRateTons: 20, 
    unit: 'ha', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 131)' 
  },
  
  // ============================================================================
  // BATCH 3: Codes 178, 199, 202-207 (10.11.2025)
  // Includes Acero, Cipresso, and Citrus fruits (per-plant values)
  // ============================================================================
  { 
    key: 'acero', 
    italianName: 'Acero', 
    category: 'COLTURE_AGRARIE_ARBOREE', 
    baseRateTons: 12, 
    unit: 'ha', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 178)' 
  },
  { 
    key: 'cipresso', 
    italianName: 'Cipresso', 
    category: 'COLTURE_AGRARIE_ARBOREE', 
    baseRateTons: 12, 
    unit: 'ha', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 199)' 
  },
  { 
    key: 'mandarino', 
    italianName: 'Mandarino', 
    category: 'COLTURE_AGRARIE_ARBOREE', 
    baseRateTons: 0.05, 
    unit: 'plant', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 202) - Per-plant value' 
  },
  { 
    key: 'mandarancio', 
    italianName: 'Mandarancio (Clementine)', 
    category: 'COLTURE_AGRARIE_ARBOREE', 
    baseRateTons: 0.05, 
    unit: 'plant', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 203) - Per-plant value' 
  },
  { 
    key: 'limone', 
    italianName: 'Limone', 
    category: 'COLTURE_AGRARIE_ARBOREE', 
    baseRateTons: 0.05, 
    unit: 'plant', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 204) - Per-plant value' 
  },
  { 
    key: 'pompelmo', 
    italianName: 'Pompelmo', 
    category: 'COLTURE_AGRARIE_ARBOREE', 
    baseRateTons: 0.05, 
    unit: 'plant', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 205) - Per-plant value' 
  },
  { 
    key: 'satsuma', 
    italianName: 'Satsuma', 
    category: 'COLTURE_AGRARIE_ARBOREE', 
    baseRateTons: 0.05, 
    unit: 'plant', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 207) - Per-plant value' 
  },
  
  // ============================================================================
  // BATCH 9: Code 615 (10.11.2025)
  // ============================================================================
  { 
    key: 'lupino', 
    italianName: 'Lupino', 
    category: 'COLTURE_AGRARIE_ERBACEE', 
    subcategory: 'ORTICOLE_INDUSTRIALI',
    baseRateTons: 20, 
    unit: 'ha', 
    sourceLineInStandard: 'Expert-Added 2025-11-10 - PENDING_REVIEW (Code 615) - Botanically distinct from Lupinella (Onobrychis viciifolia). Lupino = Lupinus species. User-requested 20 t/ha value.' 
  },
];

/**
 * Hilfsfunktion: Prüft ob ein Crop ein Expert-Extension ist
 * @param cropKey - Der key des Crops (z.B. "soia")
 * @returns true wenn es ein Expert-Extension ist (Orange Punkt)
 */
export function isExpertExtension(cropKey: string): boolean {
  return EUFD_EXPERT_EXTENSIONS.some(crop => crop.key === cropKey);
}

/**
 * Hilfsfunktion: Holt das Expert-Extension Crop
 * @param cropKey - Der key des Crops
 * @returns Das EufdCrop Objekt oder undefined
 */
export function getExpertExtension(cropKey: string): EufdCrop | undefined {
  return EUFD_EXPERT_EXTENSIONS.find(crop => crop.key === cropKey);
}

/**
 * Kombiniert EUFD2025-001 Catalog mit Expert Extensions
 * @param officialCatalog - Die offizielle EUFD-Liste
 * @returns Vollständiger Katalog (EUFD + Expert Extensions)
 */
export function getFullEufdCatalog(officialCatalog: EufdCrop[]): EufdCrop[] {
  return [...officialCatalog, ...EUFD_EXPERT_EXTENSIONS];
}
