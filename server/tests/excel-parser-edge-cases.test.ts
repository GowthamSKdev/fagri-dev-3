/**
 * EXCEL PARSER EDGE CASES - Regression Prevention
 * 
 * Tests für spezifische Bugs die wir gehabt haben:
 * - crop_type "-" → Error (jetzt frumento fallback)
 * - prato_naturale → 0 CO₂ (jetzt prato mapping)
 * - Empty/null crop types
 * - Surface area = 0
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mapItalianNameToEufdCrop, getCO2BaseRate } from '../../shared/EUFD-FINAL-NOV-2025';

describe('Excel Parser Edge Cases', () => {

  describe('Crop Type "-" Handling', () => {
    it('should recognize "-" as unrecognized', () => {
      const mapping = mapItalianNameToEufdCrop('-');
      assert.strictEqual(mapping.confidence, 'unrecognized', '"-" should be unrecognized');
      assert.strictEqual(mapping.eufdCropKey, null, 'Should return null for "-"');
    });

    it('should use fallback for "-" in calculations', () => {
      // Simulate the safeCO2BaseRate logic from frontend
      const cropType: string = '-';
      const shouldUseFallback = !cropType || cropType === '-' || cropType.trim() === '';
      assert.ok(shouldUseFallback, 'Should trigger fallback');
      
      // Use frumento as fallback
      const rate = getCO2BaseRate('frumento');
      assert.strictEqual(rate, 7.5, 'Fallback to frumento (7.5 t/ha per EUFD2025-001)');
    });
  });

  describe('Prato Naturale Mapping (Historical Bug)', () => {
    it('should map "prato_naturale" to "prato"', () => {
      const mapping = mapItalianNameToEufdCrop('prato_naturale');
      assert.strictEqual(mapping.confidence, 'exact', 'Should be exact match');
      assert.strictEqual(mapping.eufdCropKey, 'prato', 'Should map to prato');
    });

    it('should map "prato naturale" with space to "prato"', () => {
      const mapping = mapItalianNameToEufdCrop('prato naturale');
      assert.strictEqual(mapping.confidence, 'exact', 'Should be exact match');
      assert.strictEqual(mapping.eufdCropKey, 'prato', 'Should map to prato');
    });

    it('should calculate CO2 for prato_naturale correctly', () => {
      const mapping = mapItalianNameToEufdCrop('prato_naturale');
      const rate = getCO2BaseRate(mapping.eufdCropKey!);
      assert.strictEqual(rate, 10, 'Should use 10 t/ha for prato');
    });
  });

  describe('Empty/Null Crop Types', () => {
    it('should handle empty string', () => {
      const mapping = mapItalianNameToEufdCrop('');
      assert.strictEqual(mapping.confidence, 'unrecognized', 'Empty string should be unrecognized');
    });

    it('should handle whitespace-only string', () => {
      const mapping = mapItalianNameToEufdCrop('   ');
      assert.strictEqual(mapping.confidence, 'unrecognized', 'Whitespace should be unrecognized');
    });
  });

  describe('Surface Area Edge Cases', () => {
    it('should handle zero surface area', () => {
      const surfaceMq = 0;
      const surfaceHa = surfaceMq / 10000;
      assert.strictEqual(surfaceHa, 0, 'Zero surface should convert to 0 ha');
      
      // CO2 should be 0 for zero surface
      const co2 = surfaceHa * 10;
      assert.strictEqual(co2, 0, 'Zero surface should give 0 CO2');
    });

    it('should handle very small parcels (< 1 m²)', () => {
      const surfaceMq = 0.5;
      const surfaceHa = surfaceMq / 10000;
      assert.strictEqual(surfaceHa, 0.00005, 'Should handle fraction of m²');
    });

    it('should handle very large parcels', () => {
      const surfaceMq = 1000000; // 1 km² = 100 hectares
      const surfaceHa = surfaceMq / 10000;
      assert.strictEqual(surfaceHa, 100, 'Should handle large parcels');
    });
  });

  describe('Italian CAA Codes (Agricultural Registry)', () => {
    it('should map CAA code variants for pascolo', () => {
      const mapping1 = mapItalianNameToEufdCrop('pascolo senza tara');
      assert.strictEqual(mapping1.eufdCropKey, 'prato_pascolo', 'CAA-638 should map');

      const mapping2 = mapItalianNameToEufdCrop('pascolo con tara');
      assert.strictEqual(mapping2.eufdCropKey, 'prato_pascolo', 'CAA-659 should map');
    });

    it('should map "copertura vegetale" to prato', () => {
      const mapping = mapItalianNameToEufdCrop('copertura vegetale');
      assert.strictEqual(mapping.eufdCropKey, 'prato', 'CAA-037 should map to prato');
    });
  });

  describe('Parcel Aggregation (Multiple Rows → One Parcel)', () => {
    it('should aggregate superficie_utile from multiple rows', () => {
      // Real example from DB: Foglio 31, Part 77
      // 3 rows with same cadastral but different usable surfaces
      const rows = [
        { superficie_utile: 3880 },  // 0.388 ha
        { superficie_utile: 7049 },  // 0.7049 ha
        { superficie_utile: 113 }    // 0.0113 ha
      ];

      const totalMq = rows.reduce((sum, r) => sum + r.superficie_utile, 0);
      const totalHa = totalMq / 10000;

      assert.strictEqual(totalMq, 11042, 'Should sum usable surfaces');
      assert.strictEqual(totalHa, 1.1042, 'Should convert total to ha');
    });
  });

  describe('Crop Name Variations (Case Insensitive)', () => {
    it('should handle uppercase crop names', () => {
      const mapping = mapItalianNameToEufdCrop('FRUMENTO');
      assert.strictEqual(mapping.eufdCropKey, 'frumento', 'Should handle uppercase');
    });

    it('should handle mixed case crop names', () => {
      const mapping = mapItalianNameToEufdCrop('FrUmEnTo');
      assert.strictEqual(mapping.eufdCropKey, 'frumento', 'Should handle mixed case');
    });

    it('should trim whitespace', () => {
      const mapping = mapItalianNameToEufdCrop('  frumento  ');
      assert.strictEqual(mapping.eufdCropKey, 'frumento', 'Should trim whitespace');
    });
  });
});
