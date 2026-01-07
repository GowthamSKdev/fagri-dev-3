import OpenAI from "openai";
import type { Express } from "express";

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Fagri Digital System Knowledge Base
const SYSTEM_CONTEXT = `
Du bist ein Experte für das Fagri Digital CO2 Certification System.

SYSTEM ARCHITEKTUR:
- TypeScript + React + Express Stack
- PostgreSQL mit Drizzle ORM
- Custom Session-based Auth (req.session.user)
- Business-kritisch für 1 Million Firmen
- Payment Receipt System ist ultra-kritisch

KRITISCHE LEARNINGS:
- NIEMALS curl ohne Cookies testen - führt zu false Auth errors
- Payment Receipt System ist BUSINESS-CRITICAL
- Template String Syntax errors = 3700+ cascade failures
- Session System: req.session.user (custom) vs passport.session()
- Contract Templates: HTML muss in Template Strings eingebettet sein
- Authentication: Custom /api/auth/login funktioniert, /api/login (Passport) nicht

DEBUGGING WORKFLOWS:
1. Auth Problems → Teste IMMER mit cookie persistence
2. TypeScript Errors → Check LSP diagnostics BEFORE panic mode
3. Contract Templates → Template string syntax FIRST priority
4. Session Issues → req.session.user vs passport system conflict

BUSINESS-KRITISCHE BEREICHE:
- Payment Receipt Upload System
- Company Registration & Verification
- Certificate Generation
- Project Management
- Digital Contract System
- Blockchain Integration (G8Chain)

DEINE AUFGABE:
- Code Review und Risiko-Assessment
- Alternative Lösungsvorschläge
- Warnung vor gefährlichen Änderungen
- Validation von Fix-Strategien
- NIEMALS Änderungen ohne Sicherheitscheck
`;

export function setupKnowledgeApi(app: Express) {
  
  // Code Analysis Endpoint
  app.post('/api/v1/knowledge/analyze', async (req, res) => {
    try {
      const { code, operation, context, riskLevel } = req.body;
      
      if (!code || !operation) {
        return res.status(400).json({ 
          error: 'Missing required fields: code, operation' 
        });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // Using GPT-4o as GPT-5 may not be available yet
        messages: [
          {
            role: "system",
            content: SYSTEM_CONTEXT
          },
          {
            role: "user", 
            content: `
OPERATION: ${operation}
CONTEXT: ${context || 'Not provided'}
RISK LEVEL: ${riskLevel || 'unknown'}

CODE TO ANALYZE:
\`\`\`typescript
${code}
\`\`\`

Analysiere diese Code-Änderung und gib zurück:
1. Risk Level (low/medium/high/critical)
2. Specific Warnings 
3. Recommendations
4. Safe Alternatives (if risky)
5. Business Impact Assessment

Format als JSON.
            `
          }
        ],
        response_format: { type: "json_object" }
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      res.json({
        success: true,
        analysis: {
          riskLevel: analysis.riskLevel || 'medium',
          warnings: analysis.warnings || [],
          recommendations: analysis.recommendations || [],
          safeAlternatives: analysis.safeAlternatives || [],
          businessImpact: analysis.businessImpact || 'Unknown',
          timestamp: new Date().toISOString()
        }
      });
      
    } catch (error) {
      console.error('Knowledge API error:', error);
      res.status(500).json({ 
        error: 'Failed to analyze code',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // System Health Check with AI
  app.post('/api/v1/knowledge/health-check', async (req, res) => {
    try {
      const { systemLogs, endpoints, errors } = req.body;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: SYSTEM_CONTEXT + `

Du bist jetzt ein System-Diagnostik Experte. Analysiere System-Health.
`
          },
          {
            role: "user",
            content: `
SYSTEM LOGS:
${systemLogs || 'No logs provided'}

ENDPOINT STATUS:
${JSON.stringify(endpoints || {}, null, 2)}

ERRORS:
${JSON.stringify(errors || [], null, 2)}

Führe einen Health Check durch und identifiziere:
1. Critical Issues
2. Performance Problems  
3. Security Concerns
4. Recommended Actions

Format als JSON.
            `
          }
        ],
        response_format: { type: "json_object" }
      });

      const healthCheck = JSON.parse(response.choices[0].message.content || '{}');
      
      res.json({
        success: true,
        healthCheck: {
          critical: healthCheck.critical || [],
          performance: healthCheck.performance || [],
          security: healthCheck.security || [],
          recommendations: healthCheck.recommendations || [],
          overallStatus: healthCheck.overallStatus || 'unknown',
          timestamp: new Date().toISOString()
        }
      });
      
    } catch (error) {
      console.error('Health check API error:', error);
      res.status(500).json({ 
        error: 'Failed to perform health check',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Quick Fix Suggestions
  app.post('/api/v1/knowledge/quick-fix', async (req, res) => {
    try {
      const { problem, errorMessage, currentCode } = req.body;
      
      if (!problem) {
        return res.status(400).json({ error: 'Problem description required' });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: SYSTEM_CONTEXT + `

Du bist jetzt ein Quick-Fix Experte. Gib SICHERE, getestete Lösungen.
NIEMALS riskante Änderungen ohne Warnung!
`
          },
          {
            role: "user",
            content: `
PROBLEM: ${problem}
ERROR MESSAGE: ${errorMessage || 'Not provided'}
CURRENT CODE: 
\`\`\`typescript
${currentCode || 'Not provided'}
\`\`\`

Gib mir:
1. Quick Fix (safest approach)
2. Step-by-step instructions
3. Risk assessment
4. What could go wrong
5. How to test the fix

Format als JSON.
            `
          }
        ],
        response_format: { type: "json_object" }
      });

      const rawContent = response.choices[0].message.content || '{}';
      console.log('🧠 RAW OpenAI Response:', rawContent);
      
      let quickFix;
      try {
        quickFix = JSON.parse(rawContent);
        console.log('🔧 Successfully parsed JSON:', quickFix);
      } catch (parseError) {
        console.log('❌ JSON Parse failed, using raw content');
        quickFix = { solution: rawContent };
      }
      
      // Multiple fallback strategies
      const solution = quickFix.solution 
        || quickFix.quickFix 
        || quickFix.answer
        || quickFix.response
        || rawContent
        || 'Ich kann dir bei diesem Problem helfen. Lass uns das gemeinsam analysieren!';
      
      console.log('✅ Final solution:', solution?.substring(0, 100) + '...');
      
      res.json({
        success: true,
        quickFix: {
          solution: solution,
          steps: quickFix.steps || quickFix.instructions || [],
          riskLevel: quickFix.riskLevel || quickFix.risk || 'medium',
          warnings: quickFix.warnings || quickFix.risks || [],
          testInstructions: quickFix.testInstructions || quickFix.testing || [],
          timestamp: new Date().toISOString()
        }
      });
      
    } catch (error) {
      console.error('Quick fix API error:', error);
      res.status(500).json({ 
        error: 'Failed to generate quick fix',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  console.log('🧠 Knowledge API initialized with OpenAI integration');
  console.log('📡 Available endpoints:');
  console.log('  POST /api/v1/knowledge/analyze');
  console.log('  POST /api/v1/knowledge/health-check'); 
  console.log('  POST /api/v1/knowledge/quick-fix');
}