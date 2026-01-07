/**
 * Export Final 115 EXCLUDE Codes with reasonCode assignments
 * For user approval before implementation
 */

import { OCCUPATION_CODES } from '../shared/mappings/occupationCodes';
import { writeFileSync } from 'fs';

interface FinalExclude {
  code: string;
  description: string;
  reasonCode: string;
  originalReason: string;
}

function exportFinal115Excludes(): void {
  const excludes: FinalExclude[] = [];

  for (const [code, mapping] of Object.entries(OCCUPATION_CODES)) {
    if (!mapping.exclusionReason) continue;

    const desc = mapping.description.toLowerCase();
    const reason = mapping.exclusionReason.toLowerCase();
    
    let reasonCode: string;

    // Apply same logic as categorize-excluded-codes.ts
    if (code === '824') {
      reasonCode = 'STRATEGIC_EXTENSION';
    }
    else if (
      desc.includes('rosa') || desc.includes('orchidea') || desc.includes('gerbera') ||
      desc.includes('crisantemo') || desc.includes('garofano') || desc.includes('lilium') ||
      desc.includes('poinsettia') || desc.includes('ranuncolo') || desc.includes('statice') ||
      desc.includes('alstroemeria') || desc.includes('anemone') || desc.includes('gladiolo') ||
      desc.includes('mimosa') || desc.includes('peonia') || desc.includes('strelitzia') ||
      desc.includes('giaggiolo') || desc.includes('gelsomino') || desc.includes('oleandro')
    ) {
      reasonCode = 'NON_AGR_ORNAMENTAL';
    }
    else if (
      desc.includes('papavero') || desc.includes('luppolo') || desc.includes('nasturzio') ||
      desc.includes('tartufo') || desc.includes('funghi') || desc.includes('anice') ||
      desc.includes('aconitum') || desc.includes('adonis') || desc.includes('visnaga') ||
      desc.includes('belladonna') || desc.includes('bryonia') || desc.includes('cicuta') ||
      desc.includes('mughetto') || desc.includes('datura') || desc.includes('stramonio') ||
      desc.includes('digitalis') || desc.includes('elleboro') || desc.includes('giusquiamo') ||
      desc.includes('mandragora') || desc.includes('ignatia') || desc.includes('vero bianco') ||
      desc.includes('pervinca') || desc.includes('efedra') || desc.includes('ergot') ||
      desc.includes('bocca di leone') || desc.includes('altea') || desc.includes('artemisia') ||
      desc.includes('bardana') || desc.includes('borragine') || desc.includes('felce') ||
      desc.includes('ventola') || desc.includes('moco')
    ) {
      reasonCode = 'NON_AGR_WILD';
    }
    else if (
      desc.includes('vivai') || desc.includes('superfici agricole ritirate') ||
      desc.includes('resinoliti') || desc.includes('valori ambientali')
    ) {
      reasonCode = 'NON_CO2_RELEVANT';
    }
    else if (desc.includes('lino') && code === '056') {
      reasonCode = 'NON_AGR_INDUSTRIAL';
    }
    else if (desc.includes('canapa') && code === '058') {
      reasonCode = 'NON_AGR_INDUSTRIAL';
    }
    else if (
      desc.includes('pastoni') || desc.includes('coltivazioni arboree per') ||
      desc.includes('ortive familiari') || desc.includes('frutteti familiari')
    ) {
      reasonCode = 'GENERIC_FODDER';
    }
    else if (code === '024' && desc.includes('bietola')) {
      reasonCode = 'SYNONYM_NOT_PRIMARY';
    }
    else if (code === '134' && desc.includes('pomodoro')) {
      reasonCode = 'SYNONYM_NOT_PRIMARY';
    }
    else if (
      desc.includes('miscanthus') || desc.includes('corbezzolo') || desc.includes('sorbo') ||
      desc.includes('gelso') || desc.includes('goji') || desc.includes('gumquat') ||
      desc.includes('cannella') || desc.includes('acai') || desc.includes('amarena') ||
      desc.includes('kaki') || desc.includes('kiwi') && code === '472' ||
      desc.includes('amaranto') || desc.includes('grano saraceno') || desc.includes('lupino') && code === '609' ||
      desc.includes('teff') || desc.includes('grano del miracolo') || desc.includes('mango')
    ) {
      reasonCode = 'BOTANICAL_MISMATCH';
    }
    else if (
      desc.includes('aralia') || desc.includes('aspidistra') || desc.includes('calla') ||
      desc.includes('philodendron') || desc.includes('piante grasse') || desc.includes('ruscus') ||
      desc.includes('viburno') || desc.includes('pittosforo') || desc.includes('ginestra')
    ) {
      reasonCode = 'NON_AGR_ORNAMENTAL';
    }
    else if (desc.includes('acqua') || desc.includes('fettuia') || desc.includes('feticcia')) {
      reasonCode = 'NON_AGR_WILD';
    }
    else {
      reasonCode = 'BOTANICAL_MISMATCH';
    }

    excludes.push({
      code,
      description: mapping.description,
      reasonCode,
      originalReason: mapping.exclusionReason
    });
  }

  // Group by reasonCode
  const grouped = excludes.reduce((acc, item) => {
    if (!acc[item.reasonCode]) acc[item.reasonCode] = [];
    acc[item.reasonCode].push(item);
    return acc;
  }, {} as Record<string, FinalExclude[]>);

  // Create formatted output
  let output = '# FINAL 115 EXCLUDE CODES - FOR USER APPROVAL\n\n';
  output += `Total: ${excludes.length} codes\n\n`;
  output += '## SUMMARY BY CATEGORY\n\n';
  
  Object.entries(grouped).forEach(([reasonCode, codes]) => {
    output += `- **${reasonCode}**: ${codes.length} codes\n`;
  });

  output += '\n## DETAILED LIST\n\n';

  Object.entries(grouped).forEach(([reasonCode, codes]) => {
    output += `\n### ${reasonCode} (${codes.length} codes)\n\n`;
    codes.forEach((item, index) => {
      output += `${index + 1}. **Code ${item.code}**: ${item.description}\n`;
      output += `   - Original reason: "${item.originalReason}"\n\n`;
    });
  });

  // Write to file
  writeFileSync('FINAL-115-EXCLUDES.md', output, 'utf-8');
  
  // Also export as JSON
  writeFileSync('FINAL-115-EXCLUDES.json', JSON.stringify(excludes, null, 2), 'utf-8');
  
  console.log(`✅ Exported ${excludes.length} EXCLUDE codes to:`);
  console.log('   - FINAL-115-EXCLUDES.md (human-readable)');
  console.log('   - FINAL-115-EXCLUDES.json (machine-readable)');
  console.log('\nSUMMARY:');
  Object.entries(grouped).forEach(([reasonCode, codes]) => {
    console.log(`  ${reasonCode}: ${codes.length} codes`);
  });
}

exportFinal115Excludes();
