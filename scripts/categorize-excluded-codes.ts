/**
 * Automatic Categorization Script for 131 EXCLUDED Codes
 * Analyzes exclusionReason and description to assign correct reasonCode
 */

import { OCCUPATION_CODES } from '../shared/mappings/occupationCodes';

interface ExcludedCode {
  code: string;
  description: string;
  exclusionReason: string;
  suggestedReasonCode: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  reasoning: string;
}

function categorizeExcludedCodes(): ExcludedCode[] {
  const results: ExcludedCode[] = [];

  for (const [code, mapping] of Object.entries(OCCUPATION_CODES)) {
    // Skip codes without exclusionReason (these are INCLUDE codes)
    if (!mapping.exclusionReason) continue;

    const desc = mapping.description.toLowerCase();
    const reason = mapping.exclusionReason.toLowerCase();
    
    let reasonCode: string;
    let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
    let reasoning: string;

    // SPECIAL CASE: Code 824 Fico Domestico
    if (code === '824') {
      reasonCode = 'STRATEGIC_EXTENSION';
      confidence = 'HIGH';
      reasoning = 'FICO added to EUFD catalog as scientifically valid extension (0.05 t/plant)';
    }
    // ORNAMENTAL PLANTS (Fiori, Zierpflanzen)
    else if (
      desc.includes('rosa') || desc.includes('orchidea') || desc.includes('gerbera') ||
      desc.includes('crisantemo') || desc.includes('garofano') || desc.includes('lilium') ||
      desc.includes('poinsettia') || desc.includes('ranuncolo') || desc.includes('statice') ||
      desc.includes('alstroemeria') || desc.includes('anemone') || desc.includes('gladiolo') ||
      desc.includes('mimosa') || desc.includes('peonia') || desc.includes('strelitzia') ||
      desc.includes('giaggiolo') || desc.includes('gelsomino') || desc.includes('oleandro')
    ) {
      reasonCode = 'NON_AGR_ORNAMENTAL';
      confidence = 'HIGH';
      reasoning = 'Ornamental/decorative plant - not agricultural crop';
    }
    // WILD/MEDICINAL PLANTS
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
      confidence = 'HIGH';
      reasoning = 'Wild/medicinal plant - not cultivated agricultural crop';
    }
    // ADMINISTRATIVE/NON-CO2 RELEVANT
    else if (
      desc.includes('vivai') || desc.includes('superfici agricole ritirate') ||
      desc.includes('resinoliti') || desc.includes('valori ambientali')
    ) {
      reasonCode = 'NON_CO2_RELEVANT';
      confidence = 'HIGH';
      reasoning = 'Administrative code or nursery - no active CO2 sequestration';
    }
    // INDUSTRIAL PLANTS
    else if (desc.includes('lino') && code === '056') {
      reasonCode = 'NON_AGR_INDUSTRIAL';
      confidence = 'HIGH';
      reasoning = 'Industrial fiber plant';
    }
    else if (desc.includes('canapa') && code === '058') {
      reasonCode = 'NON_AGR_INDUSTRIAL';
      confidence = 'HIGH';
      reasoning = 'Industrial hemp plant';
    }
    // GENERIC FODDER
    else if (
      desc.includes('pastoni') || desc.includes('coltivazioni arboree per') ||
      desc.includes('ortive familiari') || desc.includes('frutteti familiari')
    ) {
      reasonCode = 'GENERIC_FODDER';
      confidence = 'HIGH';
      reasoning = 'Too generic or family garden - no specific CO2 value';
    }
    // SYNONYM (duplicate codes)
    else if (code === '024' && desc.includes('bietola')) {
      reasonCode = 'SYNONYM_NOT_PRIMARY';
      confidence = 'HIGH';
      reasoning = 'Synonym for primary barbabietola code';
    }
    else if (code === '134' && desc.includes('pomodoro')) {
      reasonCode = 'SYNONYM_NOT_PRIMARY';
      confidence = 'HIGH';
      reasoning = 'Synonym for primary pomodori code';
    }
    // BOTANICAL MISMATCH (exotic/tropical plants not in EUFD)
    else if (
      desc.includes('miscanthus') || desc.includes('corbezzolo') || desc.includes('sorbo') ||
      desc.includes('gelso') || desc.includes('goji') || desc.includes('gumquat') ||
      desc.includes('cannella') || desc.includes('acai') || desc.includes('amarena') ||
      desc.includes('kaki') || desc.includes('kiwi') && code === '472' ||
      desc.includes('amaranto') || desc.includes('grano saraceno') || desc.includes('lupino') && code === '609' ||
      desc.includes('teff') || desc.includes('grano del miracolo') || desc.includes('mango')
    ) {
      reasonCode = 'BOTANICAL_MISMATCH';
      confidence = 'HIGH';
      reasoning = 'No EUFD equivalent - botanical incompatibility';
    }
    // INDOOR/HOUSEPLANTS
    else if (
      desc.includes('aralia') || desc.includes('aspidistra') || desc.includes('calla') ||
      desc.includes('philodendron') || desc.includes('piante grasse') || desc.includes('ruscus') ||
      desc.includes('viburno') || desc.includes('pittosforo') || desc.includes('ginestra')
    ) {
      reasonCode = 'NON_AGR_ORNAMENTAL';
      confidence = 'MEDIUM';
      reasoning = 'Indoor/ornamental houseplant';
    }
    // AQUATIC PLANTS
    else if (desc.includes('acqua') || desc.includes('fettuia') || desc.includes('feticcia')) {
      reasonCode = 'NON_AGR_WILD';
      confidence = 'HIGH';
      reasoning = 'Aquatic/water plant - not agricultural';
    }
    // DEFAULT: BOTANICAL_MISMATCH
    else {
      reasonCode = 'BOTANICAL_MISMATCH';
      confidence = 'LOW';
      reasoning = 'No EUFD code available - default to botanical mismatch';
    }

    results.push({
      code,
      description: mapping.description,
      exclusionReason: mapping.exclusionReason,
      suggestedReasonCode: reasonCode,
      confidence,
      reasoning
    });
  }

  return results;
}

// Run categorization
const categorized = categorizeExcludedCodes();

console.log('🔍 AUTOMATIC CATEGORIZATION OF 131 EXCLUDED CODES\n');
console.log('='.repeat(100));

// Group by reasonCode
const grouped = categorized.reduce((acc, item) => {
  if (!acc[item.suggestedReasonCode]) acc[item.suggestedReasonCode] = [];
  acc[item.suggestedReasonCode].push(item);
  return acc;
}, {} as Record<string, ExcludedCode[]>);

// Print summary
console.log('\n📊 SUMMARY BY CATEGORY:\n');
Object.entries(grouped).forEach(([reasonCode, codes]) => {
  console.log(`${reasonCode}: ${codes.length} codes`);
});

console.log('\n' + '='.repeat(100));
console.log('\n📋 DETAILED CATEGORIZATION:\n');

Object.entries(grouped).forEach(([reasonCode, codes]) => {
  console.log(`\n${'='.repeat(100)}`);
  console.log(`${reasonCode} (${codes.length} codes)`);
  console.log('='.repeat(100));
  
  codes.forEach((item, index) => {
    const confidenceSymbol = item.confidence === 'HIGH' ? '✓' : item.confidence === 'MEDIUM' ? '~' : '?';
    console.log(`\n${index + 1}. [${confidenceSymbol}] Code ${item.code}: ${item.description}`);
    console.log(`   Reasoning: ${item.reasoning}`);
    if (item.confidence === 'LOW') {
      console.log(`   ⚠️  LOW CONFIDENCE - Please review manually`);
    }
  });
});

console.log('\n\n' + '='.repeat(100));
console.log('LEGEND:');
console.log('  ✓ = HIGH confidence (automatic assignment)');
console.log('  ~ = MEDIUM confidence (review recommended)');
console.log('  ? = LOW confidence (manual review required)');
console.log('='.repeat(100));
