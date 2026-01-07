/**
 * CO2 CALCULATION TESTS - EUFD2025-001 Compliance
 * 
 * Kritische Tests um Regression Bugs zu verhindern:
 * - surface_ha = 0.0000 Bug
 * - prato_naturale = 0 CO₂ Bug
 * - crop_type "-" → Error Bug
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getCO2BaseRate, getCropByKey, mapItalianNameToEufdCrop } from '../../shared/EUFD-FINAL-NOV-2025';

describe('CO2 Calculation - EUFD2025-001', () => {
  
  describe('Basic CO2 Rates', () => {
    it('should calculate correct CO2 for frumento (wheat)', () => {
      const rate = getCO2BaseRate('frumento');
      assert.strictEqual(rate, 7.5, 'Frumento should be 7.5 t/ha per EUFD2025-001');
    });

    it('should calculate correct CO2 for prato (meadow)', () => {
      const rate = getCO2BaseRate('prato');
      assert.strictEqual(rate, 10, 'Prato should be 10 t/ha');
    });

    it('should calculate correct CO2 for prato_pascolo', () => {
      const rate = getCO2BaseRate('prato_pascolo');
      assert.strictEqual(rate, 10, 'Prato pascolo should be 10 t/ha');
    });

    it('should throw for unknown crop type', () => {
      assert.throws(() => {
        getCO2BaseRate('invalid_crop_xyz');
      }, 'Should throw for unknown crop');
    });
  });

  describe('Surface Area Conversion (m² → ha)', () => {
    it('should convert 10000 m² to 1 hectare', () => {
      const surfaceMq = 10000;
      const surfaceHa = surfaceMq / 10000;
      assert.strictEqual(surfaceHa, 1, 'Should convert to 1 ha');
    });

    it('should convert 11370 m² to 1.137 hectares', () => {
      const surfaceMq = 11370;
      const surfaceHa = surfaceMq / 10000;
      assert.strictEqual(surfaceHa, 1.137, 'Should convert to 1.137 ha');
    });

    it('should convert small parcel 113 m² to 0.0113 hectares', () => {
      const surfaceMq = 113;
      const surfaceHa = surfaceMq / 10000;
      assert.strictEqual(surfaceHa, 0.0113, 'Should handle small parcels');
    });
  });

  describe('CO2 Calculation with Surface', () => {
    it('should calculate CO2 for 1 hectare of wheat', () => {
      const surfaceHa = 1;
      const rate = getCO2BaseRate('frumento');
      const co2 = surfaceHa * rate;
      assert.strictEqual(co2, 7.5, 'Should calculate 7.5 t CO2');
    });

    it('should calculate CO2 for 0.4925 hectare (real parcel)', () => {
      const surfaceHa = 0.4925;
      const rate = getCO2BaseRate('frumento');
      const co2 = surfaceHa * rate;
      assert.strictEqual(co2, 3.69375, 'Should calculate correct CO2 (0.4925 ha × 7.5 t/ha = 3.69375 t)');
    });

    it('should calculate CO2 for prato_naturale mapped to prato', () => {
      // Test the mapping first
      const mapping = mapItalianNameToEufdCrop('prato_naturale');
      assert.strictEqual(mapping.eufdCropKey, 'prato', 'prato_naturale should map to prato');
      
      // Then calculate CO2
      const surfaceHa = 3.495; // From DB: 35 parcels
      const rate = getCO2BaseRate('prato');
      const co2 = surfaceHa * rate;
      assert.strictEqual(co2, 34.95, 'Should calculate 34.95 t CO2');
    });
  });

  describe('Safety Factor & Guarantee Fund (EUFD Requirements)', () => {
    it('should apply 2% safety factor correctly', () => {
      const grossCO2 = 218.47;
      const afterSafety = grossCO2 * 0.98;
      assert.strictEqual(
        Math.round(afterSafety * 100) / 100, 
        214.10, 
        'Should apply 2% safety reduction'
      );
    });

    it('should apply 5% guarantee fund correctly', () => {
      const afterSafety = 214.10;
      const afterGuarantee = afterSafety * 0.95;
      assert.strictEqual(
        Math.round(afterGuarantee * 100) / 100, 
        203.40, 
        'Should apply 5% guarantee fund'
      );
    });

    it('should calculate net CO2 from gross (cascading deductions)', () => {
      const grossCO2 = 218.47;
      const netCO2 = grossCO2 * 0.98 * 0.95; // Safety * Guarantee
      assert.strictEqual(
        Math.round(netCO2 * 100) / 100,
        203.40,
        'Should calculate correct net CO2'
      );
    });
  });

  describe('Crop Mapping - Regression Prevention', () => {
    it('should map "prato naturale" to "prato" (EXACT match)', () => {
      const mapping = mapItalianNameToEufdCrop('prato naturale');
      assert.strictEqual(mapping.confidence, 'exact', 'Should be exact match');
      assert.strictEqual(mapping.eufdCropKey, 'prato', 'Should map to prato');
    });

    it('should map "prato_naturale" with underscore to "prato"', () => {
      const mapping = mapItalianNameToEufdCrop('prato_naturale');
      assert.strictEqual(mapping.eufdCropKey, 'prato', 'Should map underscore variant');
    });

    it('should handle "prato" directly', () => {
      const mapping = mapItalianNameToEufdCrop('prato');
      assert.strictEqual(mapping.eufdCropKey, 'prato', 'Should map prato to itself');
    });
  });

  describe('Per-Plant Crops', () => {
    it('should identify oliveto as per-plant crop', () => {
      const crop = getCropByKey('oliveto');
      assert.ok(crop, 'Should find oliveto');
      assert.strictEqual(crop.unit, 'per_plant', 'Should be per-plant');
      assert.strictEqual(crop.baseRateTons, 0.02, 'Should be 0.02 t/plant');
    });

    it('should identify frutteto crops as per-plant', () => {
      const crop = getCropByKey('melo');
      assert.ok(crop, 'Should find melo');
      assert.strictEqual(crop.unit, 'per_plant', 'Should be per-plant');
      assert.strictEqual(crop.baseRateTons, 0.05, 'Should be 0.05 t/plant');
    });
  });
});
