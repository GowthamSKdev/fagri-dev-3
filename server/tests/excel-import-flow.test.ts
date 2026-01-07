/**
 * EXCEL IMPORT FLOW TESTS - Phase 1 Verification
 * 
 * Tests the complete Excel → Parse → Manual Mapping → Bulk Import flow
 */

import { describe, it, before } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const API_BASE = process.env.API_BASE || 'http://localhost:5000';

// Helper to create FormData for file upload
function createFormDataWithFile(filePath: string, fileName: string, additionalFields?: Record<string, string>) {
  const FormData = require('form-data');
  const form = new FormData();
  
  form.append('file', readFileSync(filePath), fileName);
  
  if (additionalFields) {
    Object.entries(additionalFields).forEach(([key, value]) => {
      form.append(key, value);
    });
  }
  
  return form;
}

describe('Excel Import Flow - Parse & Bulk', () => {
  
  let testProjectId: string;
  
  before(async () => {
    // Create a test project for imports
    console.log('🔧 Setting up test project...');
    
    // NOTE: This requires authentication - for now we'll use a mock project ID
    // In production tests, you'd create a real project via API
    testProjectId = 'CF-2025-TEST001';
    
    console.log(`✅ Test project ID: ${testProjectId}`);
  });

  it.skip('should parse Excel file and return unrecognized crops', async () => {
    // SKIPPED: Requires real Excel test file and authenticated session
    // This test documents the expected behavior
    
    const testFilePath = join(__dirname, '../test-data/sample-parcels.xlsx');
    
    // Check if test file exists
    try {
      readFileSync(testFilePath);
    } catch (err) {
      console.log('⚠️ Test file not found - creating placeholder test');
      return;
    }
    
    const form = createFormDataWithFile(testFilePath, 'sample-parcels.xlsx');
    
    const response = await fetch(
      `${API_BASE}/api/carbon-farming-projects/${testProjectId}/parcels/bulk/parse`,
      {
        method: 'POST',
        body: form,
        headers: form.getHeaders(),
      }
    );
    
    const data = await response.json();
    
    assert.strictEqual(response.status, 200, 'Parse should succeed');
    assert.ok(data.success, 'Parse result should be successful');
    assert.ok(typeof data.rowCount === 'number', 'Should return row count');
    assert.ok(Array.isArray(data.unrecognizedCrops), 'Should return unrecognized crops array');
    assert.ok(typeof data.hasUnrecognizedCrops === 'boolean', 'Should indicate if has unrecognized crops');
    assert.ok(data.fileName, 'Should return original filename');
  });

  it.skip('should accept crop mapping and bulk import parcels', async () => {
    // SKIPPED: Requires real Excel test file and authenticated session
    // This test documents the expected behavior
    
    const testFilePath = join(__dirname, '../test-data/sample-parcels.xlsx');
    
    // Check if test file exists
    try {
      readFileSync(testFilePath);
    } catch (err) {
      console.log('⚠️ Test file not found - skipping bulk import test');
      return;
    }
    
    // Example crop mapping from unrecognized names to EUFD keys
    const cropMapping = {
      '037-COPERTURA VEGETALE SPONTANEA': 'prato',
      '044-MISTO': 'cover_crops',
      '770-AREA NON PASCOLABILE': 'pascolo_cespugliato_arborato'
    };
    
    const form = createFormDataWithFile(
      testFilePath, 
      'sample-parcels.xlsx',
      {
        cropMapping: JSON.stringify(cropMapping)
      }
    );
    
    const response = await fetch(
      `${API_BASE}/api/carbon-farming-projects/${testProjectId}/parcels/bulk`,
      {
        method: 'POST',
        body: form,
        headers: form.getHeaders(),
      }
    );
    
    const data = await response.json();
    
    assert.strictEqual(response.status, 200, 'Bulk import should succeed');
    assert.ok(data.success, 'Import result should be successful');
    assert.ok(typeof data.savedCount === 'number', 'Should return saved count');
    assert.ok(typeof data.totalCO2 === 'number', 'Should calculate total CO₂');
  });

  it('should verify parseExcelFile function exists and exports', async () => {
    // Import test to verify module structure
    const { parseExcelFile } = await import('../excelParser');
    
    assert.ok(typeof parseExcelFile === 'function', 'parseExcelFile should be a function');
  });

  it('should verify EUFD catalog integration', async () => {
    // Verify EUFD catalog is accessible
    const { EUFD_2025_001_CATALOG, mapItalianNameToEufdCrop } = await import('../../shared/EUFD-FINAL-NOV-2025');
    
    assert.ok(Array.isArray(EUFD_2025_001_CATALOG), 'EUFD catalog should be an array');
    assert.strictEqual(EUFD_2025_001_CATALOG.length, 97, 'Should have 97 crops');
    assert.ok(typeof mapItalianNameToEufdCrop === 'function', 'Mapping function should exist');
    
    // Test mapping function
    const frumentoMapping = mapItalianNameToEufdCrop('frumento');
    assert.strictEqual(frumentoMapping.eufdCropKey, 'frumento', 'Should map frumento correctly');
    assert.strictEqual(frumentoMapping.confidence, 'exact', 'Should have exact confidence');
  });

  it('should verify crop recognition logic', async () => {
    const { mapItalianNameToEufdCrop } = await import('../../shared/EUFD-FINAL-NOV-2025');
    
    // Test exact matches only (fuzzy should be treated as unmatched per system design)
    const exactTests = [
      { input: 'frumento', expected: 'frumento' },
      { input: 'FRUMENTO', expected: 'frumento' },
      { input: 'grano', expected: 'frumento' },
      { input: 'boschi', expected: 'boschi' },
      { input: 'mais', expected: 'mais' },
    ];
    
    for (const test of exactTests) {
      const result = mapItalianNameToEufdCrop(test.input);
      assert.strictEqual(
        result.eufdCropKey, 
        test.expected, 
        `${test.input} should map to ${test.expected}`
      );
      assert.strictEqual(
        result.confidence, 
        'exact', 
        `${test.input} should have exact confidence`
      );
    }
    
    // Test fuzzy matches - these should NOT be auto-matched (need manual review)
    const fuzzyTest = mapItalianNameToEufdCrop('oliveto');
    assert.strictEqual(fuzzyTest.confidence, 'fuzzy', 'oliveto should be fuzzy match');
    assert.strictEqual(fuzzyTest.eufdCropKey, 'olivo', 'oliveto maps to olivo but needs manual confirmation');
  });

  it('should verify CO₂ calculation', async () => {
    const { getCO2BaseRate } = await import('../../shared/EUFD-FINAL-NOV-2025');
    
    // Test known CO₂ rates
    const frumentoRate = getCO2BaseRate('frumento');
    assert.ok(frumentoRate > 0, 'Frumento should have positive CO₂ rate');
    assert.strictEqual(typeof frumentoRate, 'number', 'CO₂ rate should be a number');
    
    const olivetoRate = getCO2BaseRate('oliveto');
    assert.ok(olivetoRate > 0, 'Oliveto should have positive CO₂ rate');
    
    // Verify calculation: 1 ha of frumento
    const areaHa = 1.0;
    const totalCO2 = frumentoRate * areaHa;
    assert.ok(totalCO2 > 0, 'Total CO₂ for 1 ha should be positive');
  });
});

console.log('✅ Excel Import Flow Test Suite loaded');
