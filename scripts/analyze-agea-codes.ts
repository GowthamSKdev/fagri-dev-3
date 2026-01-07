import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

interface AGEACodeRow {
  file: string;
  occupation_code?: string;
  occupation_desc?: string;
  destinazione_code?: string;
  destinazione_desc?: string;
  qualita_code?: string;
  qualita_desc?: string;
  [key: string]: any;
}

interface CodeAnalysis {
  code: string;
  descriptions: Set<string>;
  appears_in_columns: Set<string>;
  appears_in_files: Set<string>;
  frequency: number;
  crop_associations: Set<string>;
}

const CODE_ANALYSIS = new Map<string, CodeAnalysis>();
const ALL_ROWS: AGEACodeRow[] = [];

// Helper: Extract 3-digit code from various formats
function extractCode(value: any): string | null {
  if (!value) return null;
  const str = String(value).trim();
  const match = str.match(/^\d{1,4}/);
  return match ? match[0] : null;
}

// Helper: Normalize column names
function normalizeColumnName(name: string): string {
  return name.toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[àáâã]/g, 'a')
    .replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i');
}

// Helper: Find occupation/destinazione/qualita columns
function findColumns(headers: string[]): {
  occupation_code?: number;
  occupation_desc?: number;
  destinazione_code?: number;
  destinazione_desc?: number;
  qualita_code?: number;
  qualita_desc?: number;
} {
  const normalized = headers.map(normalizeColumnName);
  
  return {
    occupation_code: normalized.findIndex(h => 
      h.includes('occupazione') && h.includes('codice')
    ),
    occupation_desc: normalized.findIndex(h => 
      h.includes('occupazione') && h.includes('descrizione')
    ),
    destinazione_code: normalized.findIndex(h => 
      h.includes('destinazione') && h.includes('codice')
    ),
    destinazione_desc: normalized.findIndex(h => 
      h.includes('destinazione') && h.includes('descrizione')
    ),
    qualita_code: normalized.findIndex(h => 
      h.includes('qualita') && h.includes('codice')
    ),
    qualita_desc: normalized.findIndex(h => 
      h.includes('qualita') && h.includes('descrizione')
    ),
  };
}

// Track code usage
function trackCode(
  code: string, 
  description: string, 
  column: string, 
  fileName: string,
  cropHint?: string
) {
  if (!CODE_ANALYSIS.has(code)) {
    CODE_ANALYSIS.set(code, {
      code,
      descriptions: new Set(),
      appears_in_columns: new Set(),
      appears_in_files: new Set(),
      frequency: 0,
      crop_associations: new Set(),
    });
  }
  
  const analysis = CODE_ANALYSIS.get(code)!;
  if (description) analysis.descriptions.add(description);
  analysis.appears_in_columns.add(column);
  analysis.appears_in_files.add(fileName);
  analysis.frequency++;
  if (cropHint) analysis.crop_associations.add(cropHint);
}

// Analyze single Excel file
function analyzeExcelFile(filePath: string) {
  const fileName = path.basename(filePath);
  console.log(`\n📂 Analyzing: ${fileName}`);
  
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    if (data.length < 2) {
      console.log(`  ⚠️  Empty or invalid sheet`);
      return;
    }
    
    const headers = data[0] as string[];
    const columns = findColumns(headers);
    
    console.log(`  Found columns:`, {
      occupation: columns.occupation_code !== -1 ? '✅' : '❌',
      destinazione: columns.destinazione_code !== -1 ? '✅' : '❌',
      qualita: columns.qualita_code !== -1 ? '✅' : '❌',
    });
    
    let rowCount = 0;
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;
      
      const rowData: AGEACodeRow = { file: fileName };
      
      // Extract occupation
      if (columns.occupation_code !== undefined && columns.occupation_code !== -1) {
        const code = extractCode(row[columns.occupation_code]);
        const desc = row[columns.occupation_desc!] || '';
        if (code) {
          rowData.occupation_code = code;
          rowData.occupation_desc = String(desc);
          trackCode(code, String(desc), 'OCCUPATION', fileName);
        }
      }
      
      // Extract destinazione
      if (columns.destinazione_code !== undefined && columns.destinazione_code !== -1) {
        const code = extractCode(row[columns.destinazione_code]);
        const desc = row[columns.destinazione_desc!] || '';
        if (code) {
          rowData.destinazione_code = code;
          rowData.destinazione_desc = String(desc);
          trackCode(code, String(desc), 'DESTINAZIONE', fileName);
        }
      }
      
      // Extract qualita
      if (columns.qualita_code !== undefined && columns.qualita_code !== -1) {
        const code = extractCode(row[columns.qualita_code]);
        const desc = row[columns.qualita_desc!] || '';
        if (code) {
          rowData.qualita_code = code;
          rowData.qualita_desc = String(desc);
          trackCode(code, String(desc), 'QUALITA', fileName);
        }
      }
      
      if (Object.keys(rowData).length > 1) {
        ALL_ROWS.push(rowData);
        rowCount++;
      }
    }
    
    console.log(`  ✅ Extracted ${rowCount} rows`);
  } catch (error: any) {
    console.error(`  ❌ Error: ${error.message}`);
  }
}

// Main analysis
async function main() {
  console.log('🚀 AGEA CODE COMPREHENSIVE ANALYSIS\n');
  console.log('=' .repeat(80));
  
  const attachedDir = path.join(process.cwd(), 'attached_assets');
  const excelFiles = fs.readdirSync(attachedDir)
    .filter(f => f.endsWith('.xlsx') || f.endsWith('.xls'))
    .map(f => path.join(attachedDir, f));
  
  console.log(`\n📊 Found ${excelFiles.length} Excel files\n`);
  
  // Analyze all files
  for (const file of excelFiles) {
    analyzeExcelFile(file);
  }
  
  console.log('\n' + '='.repeat(80));
  console.log(`\n✅ ANALYSIS COMPLETE!`);
  console.log(`   Total rows processed: ${ALL_ROWS.length}`);
  console.log(`   Unique codes found: ${CODE_ANALYSIS.size}`);
  
  // Generate reports
  console.log('\n📊 GENERATING REPORTS...\n');
  
  // Report 1: All codes sorted by frequency
  const sortedCodes = Array.from(CODE_ANALYSIS.values())
    .sort((a, b) => b.frequency - a.frequency);
  
  console.log('TOP 50 MOST FREQUENT CODES:');
  console.log('-'.repeat(120));
  console.log('Code  | Freq  | Columns           | Descriptions');
  console.log('-'.repeat(120));
  
  for (const analysis of sortedCodes.slice(0, 50)) {
    const columns = Array.from(analysis.appears_in_columns).join(', ');
    const descs = Array.from(analysis.descriptions).slice(0, 2).join(' / ');
    console.log(
      `${analysis.code.padEnd(5)} | ${String(analysis.frequency).padEnd(5)} | ${columns.padEnd(17)} | ${descs.slice(0, 60)}`
    );
  }
  
  // Report 2: Codes by column
  const occupationCodes = sortedCodes.filter(a => 
    a.appears_in_columns.has('OCCUPATION')
  );
  const destinazioneCodes = sortedCodes.filter(a => 
    a.appears_in_columns.has('DESTINAZIONE')
  );
  const qualitaCodes = sortedCodes.filter(a => 
    a.appears_in_columns.has('QUALITA')
  );
  
  console.log(`\n\n📋 CODES BY COLUMN:`);
  console.log(`   OCCUPATION: ${occupationCodes.length} unique codes`);
  console.log(`   DESTINAZIONE: ${destinazioneCodes.length} unique codes`);
  console.log(`   QUALITA: ${qualitaCodes.length} unique codes`);
  
  // Report 3: Multi-column codes (appear in multiple columns)
  const multiColumnCodes = sortedCodes.filter(a => 
    a.appears_in_columns.size > 1
  );
  
  console.log(`\n\n⚠️  CODES APPEARING IN MULTIPLE COLUMNS (${multiColumnCodes.length}):`);
  console.log('-'.repeat(120));
  
  for (const analysis of multiColumnCodes.slice(0, 30)) {
    const columns = Array.from(analysis.appears_in_columns).join(' + ');
    const descs = Array.from(analysis.descriptions).slice(0, 2).join(' / ');
    console.log(`${analysis.code.padEnd(5)} in [${columns}] - ${descs.slice(0, 70)}`);
  }
  
  // Export to JSON
  const output = {
    summary: {
      total_rows: ALL_ROWS.length,
      unique_codes: CODE_ANALYSIS.size,
      occupation_codes: occupationCodes.length,
      destinazione_codes: destinazioneCodes.length,
      qualita_codes: qualitaCodes.length,
      multi_column_codes: multiColumnCodes.length,
    },
    codes: Array.from(CODE_ANALYSIS.entries()).map(([code, analysis]) => ({
      code,
      frequency: analysis.frequency,
      descriptions: Array.from(analysis.descriptions),
      columns: Array.from(analysis.appears_in_columns),
      files: Array.from(analysis.appears_in_files),
    })),
    sample_rows: ALL_ROWS.slice(0, 100),
  };
  
  const outputPath = '/tmp/agea_analysis_complete.json';
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
  console.log(`\n✅ Complete analysis exported to: ${outputPath}`);
  
  // Report 4: DESTINAZIONE codes analysis
  console.log(`\n\n🎯 DESTINAZIONE CODES DETAILED ANALYSIS:`);
  console.log('-'.repeat(120));
  console.log('Code  | Freq  | Description');
  console.log('-'.repeat(120));
  
  const topDestinazione = destinazioneCodes.slice(0, 50);
  for (const analysis of topDestinazione) {
    const desc = Array.from(analysis.descriptions)[0] || 'N/A';
    console.log(`${analysis.code.padEnd(5)} | ${String(analysis.frequency).padEnd(5)} | ${desc.slice(0, 80)}`);
  }
}

main().catch(console.error);
