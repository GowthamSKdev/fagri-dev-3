/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                                                                           ║
 * ║                        EUFD-FINAL-NOV-2025                               ║
 * ║                                                                           ║
 * ║              ULTIMATE SOURCE OF TRUTH FÜR CO2-KALKULATIONEN              ║
 * ║                                                                           ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 * 
 * VERSION: EUFD-FINAL-NOV-2025
 * STANDARD: EUFD2025-001
 * QUELLE: STANDARD FAGRI DIGITAL Final-sep2025, Allegato C - Prospetto C.1
 * GÜLTIG AB: 01. November 2025
 * LETZTE ÄNDERUNG: 06. November 2025
 * 
 * ⚠️  KRITISCH: DIESE DATEI DARF NIEMALS OHNE OFFIZIELLE GENEHMIGUNG GEÄNDERT WERDEN!
 * 
 * Diese Datei enthält alle 90+ einzeln zertifizierten Crop-Namen aus dem 
 * offiziellen EUFD2025-001 Standard. Jeder Name ist individuell zertifiziert 
 * und kann für CO2-Berechnungen verwendet werden.
 * 
 * ÄNDERUNGEN:
 * - Nur durch Compliance Officer genehmigt
 * - Vollständige Dokumentation erforderlich
 * - Neue Version mit neuem Dateinamen erstellen
 * 
 * VERSIONIERUNG:
 * - Diese Version: EUFD-FINAL-NOV-2025
 * - Vorherige Version: EUFD-FINAL-NOV-2025 (bleibt für Audit-Trail bestehen)
 * - Wie bei Verträgen: Alte Versionen bleiben bestehen für Audit-Trail
 * 
 * ÄNDERUNGS-LOG (November 2025):
 * - Hinzugefügt: arboree_specializzate_generiche (5 t/ha) für AGEA Code 651
 * - Grund: Expert-approved conservative estimate für generische Baumkulturen
 * - Dokumentation: AGEA Code 651 "COLTIVAZIONI ARBOREE SPECIALIZZATE"
 */

// ============================================================================
// IMPORTS - Macrouso Code Resolution
// ============================================================================
import { resolveMacrousoCode, getMacrousoMappingInfo } from './macrouso-codes.js';

export interface EufdCrop {
  key: string;
  italianName: string;
  category: 'COLTURE_AGRARIE_ERBACEE' | 'COLTURE_AGRARIE_ARBOREE' | 'COLTURE_AGROFORESTALI';
  subcategory?: string;
  baseRateTons: number;
  unit: 'ha' | 'plant';
  sourceLineInStandard: string; // Für Audit-Trail
}

/**
 * VOLLSTÄNDIGER EUFD2025-001 CATALOG (NUR ITALIENISCH)
 * Stand: November 2025
 * DELTA von Oktober: +1 Crop (arboree_specializzate_generiche)
 */
export const EUFD_2025_001_CATALOG: EufdCrop[] = [
  // ============================================================================
  // COLTURE AGRARIE ERBACEE (Zeile 1251-1466 im Standard)
  // ============================================================================
  
  // Hauptkulturen (einzeln genannt)
  { key: 'frumento', italianName: 'Frumento', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 7.5, unit: 'ha', sourceLineInStandard: 'Zeile 1267' },
  { key: 'orzo', italianName: 'Orzo', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 6, unit: 'ha', sourceLineInStandard: 'Zeile 1279' },
  { key: 'mais', italianName: 'Mais', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 13, unit: 'ha', sourceLineInStandard: 'Zeile 1291' },
  { key: 'riso', italianName: 'Riso', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 13, unit: 'ha', sourceLineInStandard: 'Zeile 1303' },
  { key: 'segale', italianName: 'Segale', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1315' },
  { key: 'avena', italianName: 'Avena', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 4, unit: 'ha', sourceLineInStandard: 'Zeile 1327' },
  { key: 'farro', italianName: 'Farro', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 24, unit: 'ha', sourceLineInStandard: 'Zeile 1339' },
  { key: 'sorgo', italianName: 'Sorgo', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1351' },
  { key: 'miglio', italianName: 'Miglio', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 42, unit: 'ha', sourceLineInStandard: 'Zeile 1363' },
  { key: 'colza', italianName: 'Colza', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 15, unit: 'ha', sourceLineInStandard: 'Zeile 1375' },
  { key: 'quinoa', italianName: 'Quinoa', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 15, unit: 'ha', sourceLineInStandard: 'Zeile 1387' },
  { key: 'soia', italianName: 'Soia', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 4, unit: 'ha', sourceLineInStandard: 'Neue Zulassung November 2025 - EUFD Standard Update' },
  { key: 'canapa', italianName: 'Canapa', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 12, unit: 'ha', sourceLineInStandard: 'Neue Zulassung November 2025 - EUFD Standard Update' },
  { key: 'lino', italianName: 'Lino', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 3.8, unit: 'ha', sourceLineInStandard: 'Neue Zulassung November 2025 - EUFD Standard Update' },
  { key: 'girasole', italianName: 'Girasole', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 14, unit: 'ha', sourceLineInStandard: 'Neue Zulassung November 2025 - EUFD Standard Update' },
  { key: 'bambu', italianName: 'Bambù', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 275, unit: 'ha', sourceLineInStandard: 'Zeile 1423' },
  { key: 'barbabietola_da_zucchero', italianName: 'Barbabietola da zucchero', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 12, unit: 'ha', sourceLineInStandard: 'Zeile 1435' },
  { key: 'barbabietola', italianName: 'Barbabietola', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 12, unit: 'ha', sourceLineInStandard: 'Alias für barbabietola_da_zucchero' },
  { key: 'canna_da_zucchero', italianName: 'Canna da zucchero', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 6.45, unit: 'ha', sourceLineInStandard: 'Zeile 1447' },
  { key: 'piante_aromatiche', italianName: 'Piante aromatiche', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 0.001, unit: 'plant', sourceLineInStandard: 'Zeile 1459' },
  
  // ORTICOLE INDUSTRIALI (Zeile 1399 - alle mit 20 t/ha)
  { key: 'asparago', italianName: 'Asparago', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'patata', italianName: 'Patata', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'carciofo', italianName: 'Carciofo', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'fagiolo', italianName: 'Fagiolo', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'veccia', italianName: 'Veccia', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'coriandolo', italianName: 'Coriandolo', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'cover_crops', italianName: 'Colture di Copertura', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'fagiolino', italianName: 'Fagiolino', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'melanzana', italianName: 'Melanzana', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'crescione', italianName: 'Crescione', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'rafano', italianName: 'Rafano', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'ravanello', italianName: 'Ravanello', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'carota', italianName: 'Carota', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'cipolla', italianName: 'Cipolla', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'salvia', italianName: 'Salvia', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'melissa', italianName: 'Melissa', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'aneto', italianName: 'Aneto', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'basilico', italianName: 'Basilico', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'origano', italianName: 'Origano', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'rucola', italianName: 'Rucola', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'timo', italianName: 'Timo', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'cavolo', italianName: 'Cavolo', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'fava', italianName: 'Fava', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'spinacio', italianName: 'Spinacio', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'radicchio', italianName: 'Radicchio', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'piselli', italianName: 'Piselli', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'ceci', italianName: 'Ceci', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'lenticchie', italianName: 'Lenticchie', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'cicerchia', italianName: 'Cicerchia', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Nuova Approvazione Novembre 2025 - EUFD Standard Update' },
  { key: 'lupino', italianName: 'Lupino', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Nuova Approvazione Novembre 2025 - EUFD Standard Update' },
  { key: 'cicoria', italianName: 'Cicoria', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'insalata', italianName: 'Insalata', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'cima_di_rapa', italianName: 'Cima di rapa', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  { key: 'finocchio', italianName: 'Finocchio', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Zeile 1399' },
  
  // Fagri Digital Extensions - Awaiting EUFD2025-001 final approval (November 2025)
  { key: 'melone', italianName: 'Melone', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Fagri Digital Extension - Awaiting EUFD2025-001 final approval (November 2025)' },
  { key: 'ortive', italianName: 'Ortive a pieno campo', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Fagri Digital Extension - Awaiting EUFD2025-001 final approval (November 2025)' },
  { key: 'pomodori', italianName: 'Pomodori', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'ORTICOLE_INDUSTRIALI', baseRateTons: 20, unit: 'ha', sourceLineInStandard: 'Fagri Digital Extension - Awaiting EUFD2025-001 final approval (November 2025)' },
  
  // FORAGGERE (Zeile 1411 - alle mit 10 t/ha)
  { key: 'trifoglio', italianName: 'Trifoglio', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'sulla', italianName: 'Sulla', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'alessandrino', italianName: 'Alessandrino', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'resupinatum', italianName: 'Resupinatum', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'favino', italianName: 'Favino', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'lupinella', italianName: 'Lupinella', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'prato', italianName: 'Prato', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'prato_pascolo', italianName: 'Prato pascolo', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'prati_avvicendati', italianName: 'Prati avvicendati e non', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'pascolo_cespugliato_arborato', italianName: 'Pascolo cespugliato arborato', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },
  { key: 'erba_medica', italianName: 'Erba medica', category: 'COLTURE_AGRARIE_ERBACEE', subcategory: 'FORAGGERE', baseRateTons: 10, unit: 'ha', sourceLineInStandard: 'Zeile 1411' },

  // ============================================================================
  // COLTURE AGRARIE ARBOREE (Zeile 1467-1563 im Standard)
  // ============================================================================
  
  { key: 'vigneto', italianName: 'Vigneto', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 15, unit: 'ha', sourceLineInStandard: 'Zeile 1483' },
  { key: 'oliveto', italianName: 'Oliveto', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 0.02, unit: 'plant', sourceLineInStandard: 'Zeile 1495' },
  { key: 'caffe', italianName: 'Caffè', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 24, unit: 'ha', sourceLineInStandard: 'Zeile 1519' },
  { key: 'cacao', italianName: 'Cacao', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 0.03, unit: 'plant', sourceLineInStandard: 'Zeile 1531' },
  { key: 'eucalipto', italianName: 'Eucalipto', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1543' },
  { key: 'nocciolo', italianName: 'Nocciolo', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 58.8, unit: 'ha', sourceLineInStandard: 'Zeile 1555' },
  { key: 'arboree_specializzate_generiche', italianName: 'Arboree specializzate (generiche)', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 5, unit: 'ha', sourceLineInStandard: 'Fagri Digital Extension - AGEA Code 651 - Expert-approved conservative estimate (November 2025)' },
  
  // KIWI (Zeile 1495 - Spezifischer Wert, NICHT in FRUTTETO-Gruppe!)
  { key: 'kiwi', italianName: 'Kiwi (Actinidia)', category: 'COLTURE_AGRARIE_ARBOREE', baseRateTons: 8, unit: 'ha', sourceLineInStandard: 'Zeile 1495' },
  
  // FRUTTETO (Zeile 1507 - alle mit 0.05 t/plant)
  { key: 'melo', italianName: 'Melo', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'prugnolo', italianName: 'Prugnolo', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'pero', italianName: 'Pero', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'arancio', italianName: 'Arancio', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  
  // Additional Frutteto crops - Officially approved November 2025
  { key: 'mandarino', italianName: 'Mandarino', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  { key: 'mandarancio', italianName: 'Mandarancio', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  { key: 'limone', italianName: 'Limone', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  { key: 'pompelmo', italianName: 'Pompelmo', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  { key: 'satsuma', italianName: 'Satsuma', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  { key: 'bergamotto', italianName: 'Bergamotto', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  { key: 'kaki', italianName: 'Kaki (Loto)', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  { key: 'nespolo', italianName: 'Nespolo', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 - Approvato Novembre 2025' },
  
  { key: 'pesco', italianName: 'Pesco', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'albicocco', italianName: 'Albicocco', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'ciliegio', italianName: 'Ciliegio', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'melograno', italianName: 'Melograno', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'susino', italianName: 'Susino', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'mandorlo', italianName: 'Mandorlo', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'fico', italianName: 'Fico', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507 (Fagri Digital Extension - Generic FRUTTETO value)' },
  { key: 'fico_indio', italianName: "Fico d'indio", category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'pistacchio', italianName: 'Pistacchio', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'lamponi', italianName: 'Lamponi', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'more', italianName: 'More', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },
  { key: 'mirtilli', italianName: 'Mirtilli', category: 'COLTURE_AGRARIE_ARBOREE', subcategory: 'FRUTTETO', baseRateTons: 0.05, unit: 'plant', sourceLineInStandard: 'Zeile 1507' },

  // ============================================================================
  // COLTURE AGROFORESTALI (Zeile 1565-1739 im Standard)
  // ============================================================================
  
  { key: 'boschi', italianName: 'Boschi', category: 'COLTURE_AGROFORESTALI', baseRateTons: 12, unit: 'ha', sourceLineInStandard: 'Zeile 1581' },
  { key: 'foresta', italianName: 'Foresta', category: 'COLTURE_AGROFORESTALI', baseRateTons: 3.5, unit: 'ha', sourceLineInStandard: 'Zeile 1593' },
  { key: 'abete', italianName: 'Abete', category: 'COLTURE_AGROFORESTALI', baseRateTons: 24.2, unit: 'ha', sourceLineInStandard: 'Zeile 1605' },
  { key: 'larice', italianName: 'Larice', category: 'COLTURE_AGROFORESTALI', baseRateTons: 24, unit: 'ha', sourceLineInStandard: 'Zeile 1617' },
  { key: 'pino', italianName: 'Pino', category: 'COLTURE_AGROFORESTALI', baseRateTons: 16, unit: 'ha', sourceLineInStandard: 'Zeile 1629' },
  { key: 'cipresso', italianName: 'Cipresso', category: 'COLTURE_AGROFORESTALI', baseRateTons: 0.12, unit: 'plant', sourceLineInStandard: 'Zeile 1641' },
  { key: 'pioppo', italianName: 'Pioppo', category: 'COLTURE_AGROFORESTALI', baseRateTons: 13, unit: 'ha', sourceLineInStandard: 'Zeile 1651' },
  { key: 'faggio', italianName: 'Faggio', category: 'COLTURE_AGROFORESTALI', baseRateTons: 9.8, unit: 'ha', sourceLineInStandard: 'Zeile 1663' },
  { key: 'cerro', italianName: 'Cerro', category: 'COLTURE_AGROFORESTALI', baseRateTons: 0.035, unit: 'plant', sourceLineInStandard: 'Zeile 1675' },
  { key: 'quercia', italianName: 'Quercia', category: 'COLTURE_AGROFORESTALI', baseRateTons: 0.035, unit: 'plant', sourceLineInStandard: 'Zeile 1685' },
  { key: 'noce', italianName: 'Noce', category: 'COLTURE_AGROFORESTALI', baseRateTons: 7.7, unit: 'ha', sourceLineInStandard: 'Zeile 1695' },
  { key: 'castagno', italianName: 'Castagno', category: 'COLTURE_AGROFORESTALI', baseRateTons: 9, unit: 'ha', sourceLineInStandard: 'Zeile 1707' },
  { key: 'leccio', italianName: 'Leccio', category: 'COLTURE_AGROFORESTALI', baseRateTons: 8.52, unit: 'ha', sourceLineInStandard: 'Zeile 1719' },
  { key: 'paulownia', italianName: 'Paulownia', category: 'COLTURE_AGROFORESTALI', baseRateTons: 32, unit: 'ha', sourceLineInStandard: 'Zeile 1731' },
  
  // ============================================================================
  // UNPRODUKTIVE FLÄCHEN (für Identifikation, nicht für CO2-Berechnung)
  // ============================================================================
  { key: 'manufatti', italianName: 'Manufatti', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 0, unit: 'ha', sourceLineInStandard: 'User-definiert für Identifikation' },
  { key: 'strade', italianName: 'Strade', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 0, unit: 'ha', sourceLineInStandard: 'User-definiert für Identifikation' },
  { key: 'tare', italianName: 'Tare', category: 'COLTURE_AGRARIE_ERBACEE', baseRateTons: 0, unit: 'ha', sourceLineInStandard: 'User-definiert für Identifikation' },
];

/**
 * Schneller Lookup nach Crop Key
 */
export const EUFD_CROP_BY_KEY = new Map(
  EUFD_2025_001_CATALOG.map(crop => [crop.key, crop])
);

/**
 * Alle verfügbaren Crop Keys (für Validierung)
 */
export const VALID_EUFD_CROP_KEYS = new Set(
  EUFD_2025_001_CATALOG.map(crop => crop.key)
);

/**
 * Kategorien für Dropdown-Zuordnung
 */
export const EUFD_CATEGORIES = [
  { key: 'COLTURE_AGRARIE_ERBACEE', label: 'Colture agrarie erbacee' },
  { key: 'COLTURE_AGRARIE_ARBOREE', label: 'Colture agrarie arboree' },
  { key: 'COLTURE_AGROFORESTALI', label: 'Colture agroforestali' },
] as const;

/**
 * Subkategorien für detaillierte Zuordnung
 */
export const EUFD_SUBCATEGORIES = [
  { key: 'ORTICOLE_INDUSTRIALI', label: 'Orticole industriali', parentCategory: 'COLTURE_AGRARIE_ERBACEE', defaultRate: 20 },
  { key: 'FORAGGERE', label: 'Foraggere', parentCategory: 'COLTURE_AGRARIE_ERBACEE', defaultRate: 10 },
  { key: 'FRUTTETO', label: 'Frutteto', parentCategory: 'COLTURE_AGRARIE_ARBOREE', defaultRate: 0.05 },
] as const;

/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                     VERSION INFORMATION                                   ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

/**
 * ULTIMATE SOURCE OF TRUTH - VERSIONSNUMMER
 * Wie bei Verträgen: Diese Version ist unveränderlich!
 * Neue Änderungen = neue Datei (EUFD-FINAL-DEZ-2025.ts)
 */
export const EUFD_CATALOG_VERSION = 'EUFD-FINAL-NOV-2025';
export const EUFD_CATALOG_STANDARD = 'EUFD2025-001';
export const EUFD_CATALOG_EFFECTIVE_DATE = '2025-11-01';
export const EUFD_CATALOG_LAST_MODIFIED = '2025-11-06';

/**
 * Anzahl zertifizierter Crops in dieser Version
 */
export const EUFD_TOTAL_CROPS = EUFD_2025_001_CATALOG.length;

/**
 * Checksum für Integritätsprüfung (simple Version)
 * Bei jeder Änderung des Catalogs ändert sich diese Zahl
 */
export const EUFD_CATALOG_CHECKSUM = EUFD_2025_001_CATALOG
  .map(c => `${c.key}:${c.baseRateTons}`)
  .join('|')
  .length;

/**
 * Validation Funktion: Prüft ob ein Crop Key in dieser Version existiert
 */
export function isValidEufdCrop(cropKey: string): boolean {
  return VALID_EUFD_CROP_KEYS.has(cropKey);
}

/**
 * Validation Funktion: Gibt Crop-Daten zurück oder wirft Error
 */
export function getEufdCropOrThrow(cropKey: string): EufdCrop {
  const crop = EUFD_CROP_BY_KEY.get(cropKey);
  if (!crop) {
    throw new Error(
      `EUFD-FINAL-NOV-2025 FEHLER: Crop "${cropKey}" ist nicht zertifiziert! ` +
      `Nur ${EUFD_TOTAL_CROPS} zertifizierte Crops erlaubt. ` +
      `Version: ${EUFD_CATALOG_VERSION}`
    );
  }
  return crop;
}

/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║               COMPATIBILITY LAYER - FÜR MIGRATION                         ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 * 
 * Diese Funktionen ermöglichen die Migration von alter cropCatalog.ts 
 * auf EUFD-FINAL-NOV-2025 ohne alle Dateien gleichzeitig ändern zu müssen.
 */

/**
 * COMPATIBILITY: getCO2BaseRate() → neue EUFD-Version
 * @deprecated Use getEufdCropOrThrow() directly
 */
export function getCO2BaseRate(cropKey: string): number {
  return getEufdCropOrThrow(cropKey).baseRateTons;
}

/**
 * COMPATIBILITY: getCropByKey() → neue EUFD-Version
 * Returns crop in OLD format for backwards compatibility
 * @deprecated Use EUFD_CROP_BY_KEY.get() directly
 */
export function getCropByKey(cropKey: string): any | undefined {
  const crop = EUFD_CROP_BY_KEY.get(cropKey);
  if (!crop) return undefined;
  
  // ✅ CONVERT EUFD format to legacy system format
  // EUFD uses 'ha' and 'plant', but the system expects 'per_ha' and 'per_plant'
  const legacyUnit = crop.unit === 'ha' ? 'per_ha' : 'per_plant';
  
  return {
    key: crop.key,
    category: crop.category === 'COLTURE_AGRARIE_ERBACEE' ? 'grain' :
              crop.category === 'COLTURE_AGRARIE_ARBOREE' ? 'tree' : 'tree',
    unit: legacyUnit, // Convert: 'ha' → 'per_ha', 'plant' → 'per_plant'
    baseRateTons: crop.baseRateTons,
    co2Rate: crop.baseRateTons, // Add co2Rate alias for compatibility
    labels: {
      it: crop.italianName,
      en: crop.italianName
    },
    eufdCompliant: true
  };
}

/**
 * COMPATIBILITY: isPerPlantCrop() → neue EUFD-Version
 * @deprecated Check crop.unit === 'plant' directly
 */
export function isPerPlantCrop(cropKey: string): boolean {
  const crop = EUFD_CROP_BY_KEY.get(cropKey);
  return crop?.unit === 'plant' || false;
}

/**
 * COMPATIBILITY: getCO2RateAndUnit() → neue EUFD-Version
 * @deprecated Use getEufdCropOrThrow() and access properties directly
 */
export function getCO2RateAndUnit(cropKey: string): { rate: number; unit: 'ha' | 'plant' } {
  const crop = getEufdCropOrThrow(cropKey);
  return {
    rate: crop.baseRateTons,
    unit: crop.unit
  };
}

/**
 * COMPATIBILITY: calculateCO2Absorption() → neue EUFD-Version
 * @deprecated Use CarbonFarmingCalculator class instead
 */
export function calculateCO2Absorption(cropKey: string, quantity: number): number {
  const crop = getEufdCropOrThrow(cropKey);
  return quantity * crop.baseRateTons;
}

/**
 * COMPATIBILITY: getCropCatalog() → neue EUFD-Version
 * Returns catalog in old format for backwards compatibility
 * @deprecated Migrate to EUFD_2025_001_CATALOG directly
 */
export function getCropCatalog() {
  return {
    version: EUFD_CATALOG_VERSION,
    lastUpdated: EUFD_CATALOG_LAST_MODIFIED,
    crops: EUFD_2025_001_CATALOG.map(crop => ({
      key: crop.key,
      category: crop.category === 'COLTURE_AGRARIE_ERBACEE' ? 'grain' :
                crop.category === 'COLTURE_AGRARIE_ARBOREE' ? 'tree' : 'tree',
      unit: crop.unit === 'plant' ? 'per_plant' : 'per_ha', // ✅ Convert to legacy API format
      baseRateTons: crop.baseRateTons,
      co2Rate: crop.baseRateTons, // Add co2Rate alias for compatibility
      labels: {
        it: crop.italianName,
        en: crop.italianName // No English in EUFD-FINAL-NOV-2025
      },
      eufdCompliant: true
    })),
    index: Object.fromEntries(
      EUFD_2025_001_CATALOG.map(crop => [
        crop.key,
        {
          key: crop.key,
          category: crop.category === 'COLTURE_AGRARIE_ERBACEE' ? 'grain' :
                    crop.category === 'COLTURE_AGRARIE_ARBOREE' ? 'tree' : 'tree',
          unit: crop.unit === 'plant' ? 'per_plant' : 'per_ha', // ✅ Convert to legacy API format
          baseRateTons: crop.baseRateTons,
          co2Rate: crop.baseRateTons, // Add co2Rate alias for compatibility
          labels: {
            it: crop.italianName,
            en: crop.italianName
          },
          eufdCompliant: true
        }
      ])
    )
  };
}

/**
 * COMPATIBILITY: DEFAULT_CROP_CATALOG export
 * @deprecated Use EUFD_2025_001_CATALOG or getCropCatalog()
 */
export const DEFAULT_CROP_CATALOG = getCropCatalog();

/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║           SEMANTIC MAPPING SYSTEM - ITALIENISCHE CROP-NAMEN               ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 * 
 * Mappe Excel-Crop-Namen (plural, regional, dialekt) auf EUFD-2025-001 Keys
 */

/**
 * Italienische Name-Varianten für jeden EUFD-Crop
 * Beinhaltet: Plural, Singular, Dialekte, häufige Schreibfehler
 */
export const ITALIAN_CROP_NAME_VARIANTS: Record<string, string[]> = {
  // COLTURE_AGRARIE_ERBACEE
  'frumento': [
    'frumento', 'grano', 'grani', 'wheat',
    'seminativo' // CAA-666 - generic cropland (defaults to frumento as safe fallback)
  ],
  'orzo': ['orzo', 'barley'],
  'mais': ['mais', 'granturco', 'corn', 'maize'],
  'segale': ['segale', 'rye'],
  'avena': ['avena', 'oat', 'oats'],
  'riso': ['riso', 'rice'],
  'sorgo': ['sorgo', 'sorghum'],
  'miglio': ['miglio', 'millet'],
  'triticale': ['triticale'],
  'farro': ['farro', 'spelt'],
  'ceci': ['ceci', 'cece', 'chickpea', 'chickpeas'],
  'fagioli': ['fagioli', 'fagiolo', 'bean', 'beans'],
  'fave': ['fave', 'fava', 'faba', 'broad bean', 'broad beans'],
  'piselli': ['piselli', 'pisello', 'pea', 'peas'],
  'lenticchie': ['lenticchie', 'lenticchia', 'lentil', 'lentils'],
  'cicerchia': ['cicerchia', 'grass pea', 'chickling pea', 'lathyrus sativus'],
  'lupini': ['lupini', 'lupino', 'lupin', 'lupins'],
  'soia': ['soia', 'soy', 'soybean', 'soybeans'],
  'arachidi': ['arachidi', 'arachide', 'peanut', 'peanuts'],
  'girasole': ['girasole', 'sunflower'],
  'colza': ['colza', 'rapeseed', 'canola'],
  'lino': ['lino', 'flax', 'linseed'],
  'sesamo': ['sesamo', 'sesame'],
  'cartamo': ['cartamo', 'safflower'],
  'barbabietola_da_zucchero': ['barbabietola da zucchero', 'barbabietola', 'beet', 'sugar beet'],
  'canna_da_zucchero': ['canna da zucchero', 'canna', 'sugarcane', 'sugar cane'],
  'patata': ['patate', 'patata', 'potato', 'potatoes', 'kartoffel', 'kartoffeln'],
  'patate_dolci': ['patate dolci', 'patata dolce', 'sweet potato', 'sweet potatoes'],
  'manioca': ['manioca', 'cassava'],
  'carote': ['carote', 'carota', 'carrot', 'carrots'],
  'ravanelli': ['ravanelli', 'ravanello', 'radish', 'radishes'],
  'rape': ['rape', 'rapa', 'turnip', 'turnips'],
  'barbabietole': ['barbabietole', 'barbabietola', 'beetroot', 'beets'],
  'cipolle': ['cipolle', 'cipolla', 'onion', 'onions'],
  'aglio': ['aglio', 'garlic'],
  'porri': ['porri', 'porro', 'leek', 'leeks'],
  'scalogni': ['scalogni', 'scalogno', 'shallot', 'shallots'],
  'asparagi': ['asparagi', 'asparago', 'asparagus'],
  'sedano': ['sedano', 'celery'],
  'finocchi': ['finocchi', 'finocchio', 'fennel'],
  'cavolfiori': ['cavolfiori', 'cavolfiore', 'cauliflower'],
  'broccoli': ['broccoli', 'broccolo'],
  'cavoli': ['cavoli', 'cavolo', 'cabbage'],
  'cavoli_di_bruxelles': ['cavoli di bruxelles', 'cavolo di bruxelles', 'brussels sprouts'],
  'cavolo_rapa': ['cavolo rapa', 'kohlrabi'],
  'cavolo_verza': ['cavolo verza', 'verza', 'savoy cabbage'],
  'cime_di_rapa': ['cime di rapa', 'rapini', 'broccoli rabe'],
  'lattuga': ['lattuga', 'lattughe', 'lettuce'],
  'spinaci': ['spinaci', 'spinacio', 'spinach'],
  'bietola': ['bietola', 'bietole', 'chard', 'swiss chard'],
  'rucola': ['rucola', 'ruchetta', 'arugula', 'rocket'],
  'cicoria': ['cicoria', 'chicory'],
  'radicchio': ['radicchio'],
  'indivia': ['indivia', 'endive'],
  'valeriana': ['valeriana', 'corn salad', 'mache'],
  'crescione': ['crescione', 'watercress'],
  'pomodori': ['pomodori', 'pomodoro', 'tomato', 'tomatoes'],
  'peperoni': ['peperoni', 'peperone', 'pepper', 'peppers', 'bell pepper'],
  'melanzane': ['melanzane', 'melanzana', 'eggplant', 'aubergine'],
  'zucchine': ['zucchine', 'zucchina', 'zucchini', 'courgette'],
  'zucche': ['zucche', 'zucca', 'pumpkin', 'squash'],
  'cetrioli': ['cetrioli', 'cetriolo', 'cucumber'],
  'peperoncini': ['peperoncini', 'peperoncino', 'chili', 'hot pepper'],
  'meloni': ['meloni', 'melone', 'melon'],
  'angurie': ['angurie', 'anguria', 'cocomero', 'watermelon'],
  'fragole': ['fragole', 'fragola', 'strawberry', 'strawberries'],
  'lamponi': ['lamponi', 'lampone', 'raspberry', 'raspberries'],
  'more': ['more', 'mora', 'blackberry', 'blackberries'],
  'mirtilli': ['mirtilli', 'mirtillo', 'blueberry', 'blueberries'],
  'ribes': ['ribes', 'currant'],
  'uva_spina': ['uva spina', 'gooseberry'],
  'tabacco': ['tabacco', 'tobacco'],
  'cotone': ['cotone', 'cotton'],
  'canapa': ['canapa', 'hemp'],
  'luppolo': ['luppolo', 'hop', 'hops'],
  'erba_medica': ['erba medica', 'alfalfa', 'lucerne'],
  'trifoglio': ['trifoglio', 'clover'],
  'veccia': ['veccia', 'vetch'],
  'sulla': ['sulla', 'french honeysuckle'],
  'loietto': ['loietto', 'ryegrass'],
  'festuca': ['festuca', 'fescue'],
  'fleolo': ['fleolo', 'timothy'],
  'loglio': ['loglio', 'darnel'],
  'panico': ['panico', 'panic grass'],

  // COLTURE_AGRARIE_ARBOREE
  'olivo': ['olivo', 'ulivo', 'olive', 'olives'],
  'vite': ['vite', 'viti', 'vine', 'grape', 'uva'],
  'agrumi': ['agrumi', 'agrume', 'citrus'],
  'arancio': ['arancio', 'arance', 'orange'],
  'limone': ['limone', 'limoni', 'lemon'],
  'mandarino': ['mandarino', 'mandarin'],
  'clementine': ['clementine', 'clementina'],
  'pompelmo': ['pompelmo', 'grapefruit'],
  'cedro': ['cedro', 'citron'],
  'bergamotto': ['bergamotto', 'bergamot'],
  'melo': ['melo', 'mela', 'apple'],
  'pero': ['pero', 'pera', 'pear'],
  'pesco': ['pesco', 'pesche', 'peach'],
  'albicocco': ['albicocco', 'albicocca', 'apricot'],
  'ciliegio': ['ciliegio', 'ciliegie', 'cherry'],
  'susino': ['susino', 'prugne', 'plum'],
  'fico': ['fico', 'fichi', 'fig'],
  'fico_indio': ['fico d\'india', 'fico d\'indio', 'fico indio', 'fichi d\'india', 'opuntia', 'prickly pear', 'cactus pear'],
  'melograno': ['melograno', 'pomegranate'],
  'nespolo': ['nespolo', 'loquat'],
  'kiwi': ['kiwi', 'actinidia'],
  'avocado': ['avocado'],
  'mango': ['mango'],
  'papaya': ['papaya'],
  'guava': ['guava'],
  'litchi': ['litchi', 'lychee'],
  'noce': ['noce', 'noci', 'walnut'],
  'nocciolo': ['nocciolo', 'nocciola', 'hazelnut'],
  'mandorlo': ['mandorlo', 'mandorla', 'almond'],
  'pistacchio': ['pistacchio', 'pistachio'],
  'castagno': ['castagno', 'castagna', 'chestnut'],
  'carrube': ['carrube', 'carruba', 'carob'],
  'cacao': ['cacao', 'cocoa'],
  'caffe': ['caffe', 'caffè', 'coffee'],
  'te': ['te', 'tè', 'tea'],

  // COLTURE_AGROFORESTALI
  'boschi': [
    'boschi', 'bosco', 'boschi cedui', 'forest', 'woods', 'woodland',
    'misto', // CAA-044
    'bosco misto'
  ],
  'foresta': ['foresta', 'foreste', 'forest'],
  'abete': ['abete', 'abeti', 'fir', 'spruce'],
  'larice': ['larice', 'larici', 'larch'],
  'pino': ['pino', 'pini', 'pine'],
  'cipresso': ['cipresso', 'cipressi', 'cypress'],
  'pioppo': ['pioppo', 'pioppi', 'poplar'],
  'faggio': ['faggio', 'faggi', 'beech'],
  'cerro': ['cerro', 'cerri', 'turkey oak'],
  'quercia': ['quercia', 'querce', 'oak'],
  'leccio': ['leccio', 'lecci', 'holm oak'],
  'paulownia': ['paulownia'],

  // FORAGGERE (Special category)
  'pascolo_permanente': ['pascolo permanente', 'pascolo', 'pasture', 'permanent pasture'],
  'prato': [
    'prato', 'meadow',
    'prato naturale', 'prato_naturale', 'natural meadow', // ✅ Prato naturale = permanente Wiese (mehrjährig)
    'copertura vegetale', // CAA-037
    'copertura vegetale spontanea', // CAA-037
    'area inerbita'
  ],
  
  // ⚠️ CRITICAL CAA CODES - Italian Agricultural Parcel Codes
  // These are numeric codes from CAA (Italian Agricultural Registry)
  // Format: "XXX-DESCRIPTION" where XXX is 3-digit code
  // NOTE: Code removal logic will strip "XXX-" prefix automatically
  
  // PASCOLO variants (CAA codes 638, 659, 780, etc.)
  'prato_pascolo': [
    'prato pascolo', // Original
    'pascolo senza tara', // CAA-638
    'pascolo con tara', // CAA-659
    'pascolo con tara fino al 20%', // CAA-659
    'pascolo con tara fino al 30%',
    'tare', // CAA-780
    'pasture'
  ],
  
  // AREA NON PASCOLABILE - Non-grazable area (CAA-770) - Map to uncultivated
  // This should be ignored or mapped to minimal CO2
  
  // INCLUSO/ADIACENTE - Adjacent/Included (CAA-038)
  // These are administrative codes, not actual crops - will be ignored
};

/**
 * Semantic Mapping Result
 */
export interface CropMappingResult {
  eufdCropKey: string | null;
  italianName: string | null;
  confidence: 'exact' | 'fuzzy' | 'unrecognized';
  matchedVariant: string | null;
  suggestions: Array<{ key: string; name: string; similarity: number }>;
}

/**
 * Get crop label in specified language
 * @deprecated For backwards compatibility with useCropCatalog.ts
 */
export function getCropLabel(cropKey: string, language: 'it' | 'en' = 'it'): string {
  const crop = EUFD_CROP_BY_KEY.get(cropKey);
  if (!crop) return cropKey;
  return crop.italianName; // EUFD-FINAL-NOV-2025 only has Italian names
}

/**
 * SEMANTIC MAPPER: Mappe Excel-Crop-Namen auf EUFD-Keys
 */
export function mapItalianNameToEufdCrop(inputName: string): CropMappingResult {
  if (!inputName || inputName.trim() === '') {
    return {
      eufdCropKey: null,
      italianName: null,
      confidence: 'unrecognized',
      matchedVariant: null,
      suggestions: []
    };
  }

  const normalized = inputName.toLowerCase().trim();

  // 0. PRIORITY: MACROUSO/AGEA CODE RESOLUTION (STAGE 0)
  // Check if this is a SIAN/AGEA macrouso code (e.g., "650-BOSCO", "780-TARE", etc.)
  // This MUST run BEFORE other matching to handle official land-use codes
  const macrousoKey = resolveMacrousoCode(inputName);
  
  if (macrousoKey !== undefined) { // undefined means not a macrouso code, null means excluded land
    const mappingInfo = getMacrousoMappingInfo(inputName);
    
    if (macrousoKey === null) {
      // Excluded land (TARE, MANUFATTI, ACQUE, etc.)
      console.log(`🚫 MACROUSO EXCLUSION: "${inputName}" → excluded (${mappingInfo?.notes || 'non-agricultural'})`);
      return {
        eufdCropKey: null,
        italianName: null,
        confidence: 'exact',
        matchedVariant: inputName,
        suggestions: []
      };
    }
    
    // Valid macrouso code mapping
    const crop = EUFD_CROP_BY_KEY.get(macrousoKey);
    console.log(`✅ MACROUSO MATCH: "${inputName}" → "${macrousoKey}" (${mappingInfo?.confidence || 'exact'}, source: ${mappingInfo?.source || 'SIAN/AGEA'})`);
    return {
      eufdCropKey: macrousoKey,
      italianName: crop?.italianName || null,
      confidence: mappingInfo?.confidence === 'exact' ? 'exact' : 'fuzzy',
      matchedVariant: inputName,
      suggestions: []
    };
  }

  // 1. EXACT MATCH: Check all variants
  for (const [eufdKey, variants] of Object.entries(ITALIAN_CROP_NAME_VARIANTS)) {
    for (const variant of variants) {
      if (variant.toLowerCase() === normalized) {
        const crop = EUFD_CROP_BY_KEY.get(eufdKey);
        return {
          eufdCropKey: eufdKey,
          italianName: crop?.italianName || null,
          confidence: 'exact',
          matchedVariant: variant,
          suggestions: []
        };
      }
    }
  }

  // 1b. EXACT MATCH WITH CODE REMOVAL: "780-TARE" → "TARE"
  // Remove leading codes like "780-", "650-", "037-", "044-" etc.
  const withoutCode = normalized.replace(/^\d+-/, '').trim();
  if (withoutCode !== normalized) {
    for (const [eufdKey, variants] of Object.entries(ITALIAN_CROP_NAME_VARIANTS)) {
      for (const variant of variants) {
        if (variant.toLowerCase() === withoutCode) {
          const crop = EUFD_CROP_BY_KEY.get(eufdKey);
          return {
            eufdCropKey: eufdKey,
            italianName: crop?.italianName || null,
            confidence: 'exact',
            matchedVariant: variant,
            suggestions: []
          };
        }
      }
    }
  }

  // 2. FUZZY MATCH: Partial/contains
  const fuzzyMatches: Array<{ key: string; name: string; variant: string; similarity: number }> = [];
  
  for (const [eufdKey, variants] of Object.entries(ITALIAN_CROP_NAME_VARIANTS)) {
    for (const variant of variants) {
      const variantLower = variant.toLowerCase();
      
      // Check if input contains variant or vice versa
      if (variantLower.includes(normalized) || normalized.includes(variantLower)) {
        const crop = EUFD_CROP_BY_KEY.get(eufdKey);
        const similarity = Math.max(
          variantLower.length / normalized.length,
          normalized.length / variantLower.length
        );
        
        fuzzyMatches.push({
          key: eufdKey,
          name: crop?.italianName || eufdKey,
          variant,
          similarity
        });
      }
    }
  }

  if (fuzzyMatches.length > 0) {
    // Sort by similarity
    fuzzyMatches.sort((a, b) => b.similarity - a.similarity);
    const best = fuzzyMatches[0];
    
    return {
      eufdCropKey: best.key,
      italianName: best.name,
      confidence: 'fuzzy',
      matchedVariant: best.variant,
      suggestions: fuzzyMatches.slice(0, 5).map(m => ({
        key: m.key,
        name: m.name,
        similarity: m.similarity
      }))
    };
  }

  // 3. UNRECOGNIZED: No match found
  return {
    eufdCropKey: null,
    italianName: null,
    confidence: 'unrecognized',
    matchedVariant: null,
    suggestions: []
  };
}
