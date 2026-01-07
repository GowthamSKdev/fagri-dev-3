export const contractTemplateData = {
  'dichiarazione-1': {
    contractType: 'dichiarazione-1',
    templateName: 'DICHIARAZIONE 1 - IMPEGNO RISPETTO PIANO COLTIVAZIONE',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE</h3>
      <p><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi a rispettare il piano di coltivazione agraria di tutte le colture indicate e per tutte le annualità previste nel progetto di compensazione ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL DICHIARANTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  'dichiarazione-2': {
    contractType: 'dichiarazione-2',
    templateName: 'DICHIARAZIONE 2 - IMPEGNO OSSERVANZA DAF CONVENZIONALE',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE</h3>
      <p><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi al rispetto ed all'osservanza del DAF (Disciplinare Agronomico Formalizzato) di FAGRI DIGITAL per le colture agrarie convenzionali relativamente al progetto di compensazione ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL DICHIARANTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  // [WEITERE TEMPLATES FOLGEN HIER]
  
  'missing-template': {
    contractType: 'missing-template',
    templateName: 'TEMPLATE PLACEHOLDER',
    templateVersion: '1.0',
    contentTemplate: `
      <div>
        <ul>
          <li>Non richiedere doppia certificazione per gli stessi Carbon Credits presso altri enti.</li>
        </ul>
        
        <div class="legal-section">
          <h4>CONSEGUENZE DELLA NON CONFORMITÀ</h4>
          <p>Il mancato rispetto degli standard comporterà la sospensione immediata del processo di certificazione e la possibile revoca dei certificati già emessi, con l'obbligo di restituzione dei benefici economici eventualmente percepiti.</p>
        </div>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'REGION', 'COMPANY_NAME'],
    isActive: false,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },
  
  'dichiarazione-3': {
    contractType: 'dichiarazione-3',
    templateName: 'DICHIARAZIONE 3 - IMPEGNO OSSERVANZA DAF BIOLOGICO',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE</h3>
      <p><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi al rispetto ed all'osservanza del DAF (Disciplinare Agronomico Formalizzato) di FAGRI DIGITAL per le colture agrarie biologiche relativamente al progetto di compensazione ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL DICHIARANTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  'dichiarazione-4': {
    contractType: 'dichiarazione-4',
    templateName: 'DICHIARAZIONE 4 - IMPEGNO RISPETTO NORMATIVE E STANDARDS',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE</h3>
      <p><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi al rispetto ed all'osservanza del Reg. Ue 2024/3012, della norma ISO 14064 1, 2 e 3, della norma UNI PdR emanata ed emananda e del rispetto delle Linee Guida e dello standard di FAGRI DIGITAL per la realizzazione di colture agrarie erbacee (frumento, orzo, mais, riso, segale, avena, farro, sorgo, miglio, colza, quinoa, oritcole e foraggere), colture agrarie arboree (vigneti, oliveti, frutteti, caffè e cacao) e colture agroforestali (boschi e foreste) per l'assorbimento della CO2 relativamente al progetto di compensazione ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL DICHIARANTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>
          <ul>
            <li>Di non avere rapporti di parentela o affinità con i membri del team di certificazione FAGRI;</li>
            <li>Di non avere partecipazioni societarie in conflitto con l'attività di certificazione;</li>
            <li>Di non aver ricevuto o promesso benefici indebiti per ottenere la certificazione;</li>
          </ul>
        </li>
        
        <li><strong>Unicità della certificazione</strong>
          <ul>
            <li>Che l'impianto <strong>{{PROJECT_TYPE}}</strong> di <strong>{{TOTAL_CAPACITY}} kW</strong> NON è oggetto di altre certificazioni Carbon Credits;</li>
            <li>Di non aver richiesto né di richiedere certificazioni parallele per lo stesso impianto;</li>
            <li>Di non aver ceduto i diritti di certificazione a terzi;</li>
          </ul>
        </li>
        
        <li><strong>Veridicità dei dati</strong>
          <ul>
            <li>Che tutti i dati forniti sono veritieri e verificabili;</li>
            <li>Che l'impianto esiste ed è funzionante come dichiarato;</li>
            <li>Che non sono state omesse informazioni rilevanti;</li>
          </ul>
        </li>
      </ol>
      
      <p><strong>IMPEGNO ALLA TRASPARENZA</strong></p>
      <p>Il dichiarante si impegna a comunicare tempestivamente ogni situazione che possa configurare un conflitto di interesse o una duplicazione di certificazione.</p>
      
      <div class="legal-section">
        <h4>SANZIONI</h4>
        <p>La falsa dichiarazione comporta l'immediata revoca della certificazione, il divieto di nuove certificazioni per 5 anni e l'obbligo di risarcimento dei danni causati a FAGRI DIGITAL e terzi.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'REGION', 'COMPANY_NAME', 'PROJECT_TYPE', 'TOTAL_CAPACITY'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  'dichiarazione-5': {
    contractType: 'dichiarazione-5',
    templateName: 'DICHIARAZIONE 5 - IMPEGNO RISPETTO VISITE ISPETTIVE',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE</h3>
      <p><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi al rispetto delle visite ispettive previste ed alla fornitura di collaborazione con i funzionari dell'ODC (Organismo di Certificazione) durante il periodo di validità del progetto ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL DICHIARANTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },

  // ODC Inspection Contracts (Phase 2 - after payment)
  'odc-inspection-payment': {
    contractType: 'odc-inspection-payment',
    templateName: 'CONTRATTO ISPEZIONE ODC - IMPEGNO VERSAMENTO COSTI',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>CONTRATTO DI ISPEZIONE ODC</h3>
      <p><em>Impegno al versamento dei costi di ispezione e certificazione</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>in qualità di rappresentante legale del progetto di Carbon Farming certificato da FAGRI DIGITAL secondo lo standard EUFD2025-001,</p>
      
      <h3 style="text-align: center;">SI IMPEGNA</h3>
      
      <p>Al versamento dei costi e delle competenze previste dall'ODC (Organismo di Certificazione) per le attività di:</p>
      
      <ul>
        <li>Ispezioni periodiche in campo durante il periodo di validità del progetto</li>
        <li>Verifiche documentali annuali</li>
        <li>Monitoraggio della conformità agli standard EUFD2025-001</li>
        <li>Rilascio delle certificazioni di conformità</li>
      </ul>
      
      <p>I costi delle ispezioni saranno comunicati annualmente dall'ODC e dovranno essere versati entro 30 giorni dalla richiesta.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL CONTRAENTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nel presente contratto verranno utilizzati unicamente per le finalità di ispezione e certificazione.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    createdBy: 'SYSTEM'
  },

  'odc-inspection-fagri': {
    contractType: 'odc-inspection-fagri',
    templateName: 'CONTRATTO ISPEZIONE ODC - IMPEGNO ONERI FAGRI DIGITAL',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>CONTRATTO DI ISPEZIONE ODC</h3>
      <p><em>Impegno al versamento degli oneri di istruttoria e certificazione</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>in qualità di rappresentante legale del progetto di Carbon Farming certificato,</p>
      
      <h3 style="text-align: center;">SI IMPEGNA</h3>
      
      <p>Al versamento a favore di FAGRI DIGITAL degli oneri di istruttoria per:</p>
      
      <ul>
        <li>Certificazione di conformità del progetto di compensazione ambientale</li>
        <li>Registrazione e mantenimento nel registro blockchain</li>
        <li>Emissione dei certificati di Carbon Credits</li>
        <li>Monitoraggio e reporting periodico</li>
      </ul>
      
      <p>Gli oneri saranno calcolati in base al volume di Carbon Credits certificati e alla complessità del progetto.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL CONTRAENTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nel presente contratto verranno utilizzati unicamente per le finalità di ispezione e certificazione.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },

  // ✅ REAKTIVIERT für Carbon Farming Phase 1
  'dichiarazione-6': {
    contractType: 'dichiarazione-6',
    templateName: 'DICHIARAZIONE 6 - IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE</h3>
      <p><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi al versamento dei costi e delle competenze spettanti all'O.D.C. (Organismo di Controllo) per le visite ispettive e le attività di certificazione previste nel progetto di compensazione ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL DICHIARANTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },

  'dichiarazione-7': {
    contractType: 'dichiarazione-7',
    templateName: 'DICHIARAZIONE 7 - IMPEGNO VERSAMENTO ONERI ISTRUTTORI',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE</h3>
      <p><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong><br>
      C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong><br>
      il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi al versamento degli oneri istruttori spettanti a FAGRI DIGITAL per le attività di gestione, monitoraggio e certificazione del progetto di compensazione ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      
      <div style="text-align: right; margin-top: 40px;">
        <p><strong>IL DICHIARANTE</strong></p>
        <p>_______________________</p>
      </div>
      
      <div style="margin-top: 30px; font-size: 10px;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  'richiesta-1': {
    contractType: 'richiesta-1',
    templateName: 'RICHIESTA 1 - CERTIFICAZIONE EX-ANTE',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>RICHIESTA FORMALE DI CERTIFICAZIONE EX-ANTE</h3>
      <p><em>Certificazione preventiva della produzione di Carbon Credits</em></p>
      
      <p>Spett.le FAGRI DIGITAL S.R.L.</p>
      <p>Ente Certificatore EUFD2025-001</p>
      
      <p>{{GENDER_IL_LA}} sottoscritto <strong>{{REPRESENTATIVE_NAME}}</strong>,
      {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> il <strong>{{BIRTH_DATE}}</strong>,
      residente in <strong>{{REGION}}</strong>,
      rappresentante legale di <strong>{{COMPANY_NAME}}</strong>,</p>
      
      <p><strong>RICHIEDE</strong></p>
      
      <p>la certificazione EX-ANTE dei Carbon Credits che saranno generati dall'impianto:</p>
      
      <div class="info-box">
        <p><strong>DATI IMPIANTO</strong></p>
        <ul>
          <li>Tipologia: <strong>{{PROJECT_TYPE}}</strong></li>
          <li>Potenza installata: <strong>{{TOTAL_CAPACITY}} kW</strong></li>
          <li>Data di connessione alla rete: <strong>{{INSTALLATION_DATE}}</strong></li>
          <li>Durata del progetto: <strong>8 anni</strong></li>
        </ul>
      </div>
      
      <p><strong>STIMA PRODUZIONE ANNUALE</strong></p>
      <p>Sulla base dei calcoli preliminari secondo lo standard EUFD2025-001:</p>
      <ul>
        <li>Produzione energetica stimata: ________ MWh/anno</li>
        <li>CO₂ evitata stimata: ________ tonnellate/anno</li>
        <li>Carbon Credits attesi: ________ crediti/anno</li>
      </ul>
      
      <p><strong>DOCUMENTAZIONE ALLEGATA</strong></p>
      <ol>
        <li>Progetto tecnico dell'impianto</li>
        <li>Autorizzazioni e concessioni</li>
        <li>Contratto di connessione alla rete</li>
        <li>Business plan energetico</li>
        <li>Valutazione di impatto ambientale</li>
      </ol>
      
      <p><strong>FINALITÀ DELLA CERTIFICAZIONE</strong></p>
      <p>I Carbon Credits certificati saranno destinati a:</p>
      <ul>
        <li>☐ Vendita sul mercato volontario</li>
        <li>☐ Compensazione emissioni aziendali</li>
        <li>☐ Progetti di sostenibilità territoriale</li>
      </ul>
      
      <div class="legal-section">
        <h4>VALIDITÀ</h4>
        <p>La certificazione EX-ANTE avrà validità di 12 mesi e dovrà essere confermata con certificazione EX-POST entro tale termine.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'REGION', 'COMPANY_NAME', 'PROJECT_TYPE', 'TOTAL_CAPACITY', 'INSTALLATION_DATE', 'PROJECT_DURATION'],
    isActive: false,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  'richiesta-2': {
    contractType: 'richiesta-2',
    templateName: 'RICHIESTA 2 - CERTIFICAZIONE EX-POST',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>RICHIESTA FORMALE DI CERTIFICAZIONE EX-POST</h3>
      <p><em>Certificazione consuntiva della produzione effettiva di Carbon Credits</em></p>
      
      <p>Spett.le FAGRI DIGITAL S.R.L.</p>
      
      <p>Con riferimento all'impianto <strong>{{PROJECT_TYPE}}</strong> di <strong>{{COMPANY_NAME}}</strong>,</p>
      
      <p><strong>SI RICHIEDE</strong></p>
      
      <p>la certificazione EX-POST dei Carbon Credits effettivamente generati nel periodo di riferimento.</p>
      
      <p><strong>DATI DI PRODUZIONE EFFETTIVA</strong></p>
      <p>Per il periodo dal __________ al __________:</p>
      <ul>
        <li>Energia prodotta (da contatore): __________ MWh</li>
        <li>Ore di funzionamento: __________ ore</li>
        <li>Efficienza media: __________ %</li>
        <li>Fermi impianto: __________ giorni</li>
      </ul>
      
      <p><strong>CALCOLO CARBON CREDITS</strong></p>
      <p>Secondo metodologia EUFD2025-001:</p>
      <ul>
        <li>CO₂ evitata lorda: __________ tonnellate</li>
        <li>Fattore di sicurezza (-2%): __________ tonnellate</li>
        <li>Fondo di Garanzia (-5%): __________ tonnellate</li>
        <li><strong>CO₂ certificabile netta: __________ tonnellate</strong></li>
      </ul>
      
      <p><strong>DOCUMENTAZIONE PROBATORIA</strong></p>
      <ol>
        <li>Letture contatori certificate dal GSE</li>
        <li>Fatture di vendita energia</li>
        <li>Report di manutenzione</li>
        <li>Registro interruzioni e guasti</li>
        <li>Attestazione di terza parte indipendente</li>
      </ol>
      
      <p><strong>DICHIARAZIONE DI CONFORMITÀ</strong></p>
      <p>Si dichiara che tutti i dati forniti sono:</p>
      <ul>
        <li>✓ Veritieri e verificabili</li>
        <li>✓ Non oggetto di altre certificazioni</li>
        <li>✓ Conformi agli standard ISO 14064</li>
        <li>✓ Tracciabili e documentati</li>
      </ul>
      
      <div class="legal-section">
        <h4>EMISSIONE CERTIFICATI</h4>
        <p>I certificati saranno emessi entro 30 giorni dalla verifica positiva e registrati su blockchain G8Chain con numerazione univoca e non modificabile.</p>
      </div>
    `,
    requiredFields: ['PROJECT_TYPE', 'COMPANY_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'REGION'],
    isActive: false,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  'richiesta-3': {
    contractType: 'richiesta-3',
    templateName: 'RICHIESTA 3 - REGISTRO PUBBLICO',
    templateVersion: '2.0',
    contentTemplate: `
      <h3>RICHIESTA DI PUBBLICAZIONE NEL REGISTRO PUBBLICO</h3>
      <p><em>Iscrizione dei Carbon Credits nel Registro Pubblico FAGRI</em></p>
      
      <p>Il sottoscritto <strong>{{REPRESENTATIVE_NAME}}</strong>,
      nato/a a <strong>{{BIRTH_PLACE}}</strong> il <strong>{{BIRTH_DATE}}</strong>,
      residente in <strong>{{REGION}}</strong>,
      per <strong>{{COMPANY_NAME}}</strong>,</p>
      
      <p><strong>RICHIEDE</strong></p>
      
      <p>l'iscrizione dei Carbon Credits certificati nel Registro Pubblico FAGRI per garantire:</p>
      
      <ol>
        <li><strong>Trasparenza totale</strong>
          <ul>
            <li>Pubblicazione dell'ammontare dei crediti certificati</li>
            <li>Tracciabilità completa della filiera di certificazione</li>
            <li>Accessibilità pubblica delle informazioni</li>
          </ul>
        </li>
        
        <li><strong>Prevenzione double counting</strong>
          <ul>
            <li>Registrazione univoca e immutabile</li>
            <li>Sistema anti-duplicazione blockchain</li>
            <li>Verifica in tempo reale dello stato dei crediti</li>
          </ul>
        </li>
        
        <li><strong>Valore di mercato</strong>
          <ul>
            <li>Quotazione ufficiale dei crediti</li>
            <li>Storico delle transazioni</li>
            <li>Rating di affidabilità del progetto</li>
          </ul>
        </li>
      </ol>
      
      <p><strong>DATI DA PUBBLICARE</strong></p>
      <div class="info-box">
        <ul>
          <li>Nome progetto: {{COMPANY_NAME}} - {{PROJECT_TYPE}}</li>
          <li>Capacità: {{TOTAL_CAPACITY}} kW</li>
          <li>Località: _____________</li>
          <li>Carbon Credits annuali: _________ tCO₂</li>
          <li>Periodo di validità: 8 anni</li>
        </ul>
      </div>
      
      <p><strong>MODALITÀ DI PUBBLICAZIONE</strong></p>
      <p>☐ Pubblicazione standard (dati essenziali)</p>
      <p>☐ Pubblicazione premium (con foto e descrizione dettagliata)</p>
      <p>☐ Pubblicazione showcase (con video e virtual tour)</p>
      
      <p><strong>AUTORIZZAZIONI</strong></p>
      <p>Il richiedente autorizza:</p>
      <ul>
        <li>La pubblicazione dei dati aziendali necessari</li>
        <li>L'utilizzo delle immagini dell'impianto</li>
        <li>La condivisione dei risultati di sostenibilità</li>
        <li>L'inclusione in report e statistiche aggregate</li>
      </ul>
      
      <div class="legal-section">
        <h4>DURATA E AGGIORNAMENTI</h4>
        <p>La pubblicazione nel Registro avrà durata pari al progetto. I dati saranno aggiornati annualmente con le certificazioni EX-POST.</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'REGION', 'COMPANY_NAME', 'PROJECT_TYPE', 'TOTAL_CAPACITY', 'PROJECT_DURATION'],
    isActive: false,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },
  
  'contratto-mandato': {
    contractType: 'contratto-mandato',
    templateName: 'CONTRATTO DI MANDATO ALL\'INCASSO SENZA RAPPRESENTANZA',
    templateVersion: '3.0',
    contentTemplate: `
      <h2 style="text-align: center;">CONTRATTO DI MANDATO ALL'INCASSO SENZA RAPPRESENTANZA</h2>
      
      <p style="text-align: center;"><strong>Tra</strong></p>
      
      <p>{{GENDER_IL_LA}} {{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong>, {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, C.F. <strong>{{REPRESENTATIVE_CF}}</strong> in qualità di Legale Rappresentante di <strong>{{COMPANY_NAME}}</strong> con sede in <strong>{{COMPANY_CITY}}</strong> (<strong>{{COMPANY_PROVINCE}}</strong>) alla <strong>{{COMPANY_STREET}}</strong> n° <strong>{{COMPANY_NUMBER}}</strong> cap <strong>{{COMPANY_CAP}}</strong> Codice Fiscale/Partita Iva <strong>{{COMPANY_CF_PIVA}}</strong> (di seguito Mandante)</p>
      
      <p style="text-align: center;"><strong>E</strong></p>
      
      <p><strong>FAGRI DIGITAL SRL</strong> con sede legale in Roma alla Via Isonzo n. 38, cap 00198, Partita Iva 17843431002, rappresentata dal sig. Gianfranco Grieci in qualità di Amministratore Unico (di seguito Mandatario).</p>
      
      <p>Si conviene e stipula quanto segue:</p>
      
      <p><strong>1. OGGETTO</strong></p>
      <p>{{GENDER_IL_LA}} {{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong> nella sua qualità di legale rappresentante della <strong>{{COMPANY_NAME}}</strong> conferisce alla società FAGRI DIGITAL SRL, la quale accetta, il mandato a compiere in suo nome ma per conto esclusivamente del Mandante, ai sensi dell'art. 1705 Cod. Civ., le seguenti attività:</p>
      
      <p>1. Pubblicazione sul Registro dei Crediti del Mandatario di:</p>
      <p style="margin-left: 20px;">1.1- Progetto di compensazione ambientale</p>
      <p style="margin-left: 20px;">1.2– Certificato di conformità al progetto di compensazione ambientale</p>
      <p style="margin-left: 20px;">1.3– Certificazione dell'Odc</p>
      <p style="margin-left: 20px;">1.4– Elenco dei carbon credits certificati</p>
      <p style="margin-left: 20px;">1.5- Valore economico periodico dei carbon credits certificati.</p>
      <p style="margin-left: 20px;">1.6– Cancellazione dal Registro dei Crediti in blockchain dei carbon credits certificati venduti.</p>
      
      <p>2. Determinazione del valore economico periodico e vendita dei carbon credits certificati del Mandante ai soggetti acquirenti direttamente o tramite collaboratori, intermediari e/o partners.</p>
      
      <p>3. Incasso da terzi delle vendite dei carbon credits certificati.</p>
      
      <p>4. Restituzione al Mandante degli incassi delle vendite dei carbon credits certificati al netto del compenso e delle spese necessarie a favore del Mandatario, come previsto al punto 5 del contratto.</p>
      
      <p>L'incarico oggetto del presente mandato dovrà essere adempiuto secondo le seguenti modalità:</p>
      
      <p style="margin-left: 20px;">- In piena autonomia gestionale ma con diligenza e nell'interesse del Mandante e con impegno di comunicare a quest'ultimo gli esiti e le risultanze della vendita dei carbon credits certificati.</p>
      
      <p><strong>2. OBBLIGHI DEL MANDANTE</strong></p>
      <p>Il mandante si obbliga a fornire al mandatario tutti i mezzi necessari per l'esecuzione del mandato, impegnandosi a pagare al mandatario il compenso e le spese necessarie per la blockchain come indicato all'articolo 5.</p>
      
      <p><strong>3. OBBLIGHI DEL MANDATARIO</strong></p>
      <p>Il mandatario si impegna ad agire con la diligenza del buon padre di famiglia (art. 1710 cod. civ.), agendo nel pieno rispetto delle limitazioni fissate dal presente accordo di mandato, nonché le eventuali indicazioni che in seguito il mandante riterrà necessario fornire.</p>
      <p>Nel contesto dell'esecuzione dell'incarico, il mandatario viene autorizzato ad eseguire tutti gli atti necessari per il compimento dell'incarico conferitoÈ. A tal fine il mandatario ha facoltà di farsi sostituire da una persona o soggetto di sua fiducia qualora ricorrano le seguenti circostanze:</p>
      <p style="margin-left: 20px;">1. Dinanzi alle Autorità competenti in Italia ed all'estero.</p>
      <p style="margin-left: 20px;">2. In caso di controversie sia in Italia che all'estero per giungere ad una conciliazione.</p>
      
      <p>In ogni caso il mandatario potrà avvalersi della collaborazione di dipendenti e collaboratori.</p>
      <p>Il Mandatario si impegna a fornire al Mandante, su richiesta di quest'ultimo, un rendiconto del proprio operato, entro 30 giorni dalla richiesta.</p>
      
      <p><strong>4. DURATA</strong></p>
      <p>Il presente mandato ha durata pari al periodo vigente del progetto di compensazione ambientale e per i 5 anni successivi, con decorrenza dalla data di stipula.</p>
      <p>Qualora alla scadenza del termine il mandatario non abbia svolto l'attività in oggetto il presente contratto si intenderà revocato.</p>
      
      <p><strong>5. COMPENSO</strong></p>
      <p>Il compenso per l'attività svolta dal mandatario è stabilito in euro con un importo economico pari al 10% (diecipercento) del valore di vendita a terzi di ogni singolo carbon credit certificato, oltre il rimborso delle spese necessarie per la blockchain pari ad € 30,00 (eurotrenta/00) all'anno. Il compenso e le spese verranno direttamente trattenute a monte dal Mandatario prima dell'erogazione al Mandante dei proventi derivanti dalla vendita di ogni singolo carbon credit certificato.</p>
      
      <p><strong>6. EROGAZIONE PROVENTI DELLA VENDITA</strong></p>
      <p>I proventi della vendita dei carbon credit certificati verranno erogati dal Mandatario in favore del Mandante, al netto del compenso di cui al punto 5, entro 30 (trenta) giorni dall'avvenuto in casso da terzi.</p>
      
      <p><strong>7. REVOCA DEL MANDATO E DIRITTO DI RECESSO</strong></p>
      <p>La violazione di uno degli obblighi sopra descritti di tutti quelli connessi all'esecuzione del presente accordo contrattuale, se non risolta tale violazione in un periodo di 90 giorni, potrà costituire giusta causa di revoca del mandato, tramite apposita comunicazione a mezzo PEC, salvo il risarcimento degli eventuali danni.</p>
      <p>A ciascuna delle parti del presente contratto viene altresì riconosciuto il diritto di recedere dal presente rapporto di mandato in qualsiasi momento, dopo il periodo vigente del progetto di compensazione ambientale, previa comunicazione scritta da fornire all'altra parte tramite PEC o raccomandata a.r. con un preavviso minimo di 60 gg.</p>
      
      <p><strong>8. COMUNICAZIONI RELATIVE AL MANDATO</strong></p>
      <p>1. Qualsiasi comunicazione relativa al presente Mandato sarà effettuata, da ciascuna delle Parti, a mezzo di Posta Elettronica Certificata (PEC) ai rispettivi Responsabili del Mandato appositamente nominati.</p>
      <p>2. Le predette comunicazioni avranno effetto dalla data di ricevuta di avvenuta consegna della comunicazione medesima.</p>
      <p>3. Le Parti nominano quale Responsabile dell'Mandato:</p>
      <p>per il Mandante:</p>
      <p>{{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong>;</p>
      <p>PEC: <strong>{{MANDANTE_PEC}}</strong>;</p>
      <p>per il Mandatario:</p>
      <p>Sig. Gianfranco Grieci; PEC: fagridigital@legalmail.it .</p>
      
      <p><strong>9. RISERVATEZZA</strong></p>
      <p>Le parti si impegnano e si obbligano, con il presente mandato, a mantenere strettamente riservate e a non divulgare a terzi, in alcun modo e forma, qualsiasi informazione, atto o dato di natura tecnica, economica, amministrativa e commerciale.</p>
      
      <p>Le parti si obbligano, inoltre, a non utilizzare le informazioni confidenziali per scopi diversi da quelli che formano oggetto del presente contratto.</p>
      
      <p><strong>10.PRIVACY</strong></p>
      <p>Le Parti, nell'ambito del trattamento dei dati effettuato in virtù dell'esecuzione del presente Mandato, si impegnano al rispetto di tutte le disposizioni contenute nel Regolamento (UE) n. 679/2016 e successive modificazioni e integrazioni, nonché nei provvedimenti legislativi e regolamentari emanati in materia dalle competenti Autorità nazionali ed europee. In particolare, tutti i dati personali scambiati fra le Parti nel corso dello svolgimento del presente mandato saranno trattati da ciascuna Parte:</p>
      <p>(i) per le sole finalità indicate nel medesimo Mandato ed in modo strumentale all'espletamento dello stesso,</p>
      <p>(ii) per adempiere ad eventuali obblighi di legge imposti dalla normativa nazionale, europea ovvero da prescrizioni del Garante per la protezione dei dati personali,</p>
      <p>(iii) con modalità manuali e/o automatizzate, secondo principi di liceità e correttezza ed in modo da tutelare la riservatezza e i diritti riconosciuti agli interessati, nel rispetto di adeguate misure di sicurezza e di protezione dei dati, anche sensibili, previste dalla richiamata normativa.</p>
      <p>Il mandante, quale Titolare del trattamento dei dati personali, nominerà il Mandatario quale Responsabile del trattamento ai sensi e per gli effetti dell'art. 28 del Regolamento (UE) n. 679/2016.</p>
      <p>Resta inteso che il mandatario non potrà chiedere alcun compenso ulteriore rispetto a quanto previsto nell'articolo 5 del presente Mandato per la nomina a Responsabile del trattamento e né potrà chiedere alcun compenso e nessun costo per l'adeguamento alla normativa in materia di protezione dei dati personali tempo per tempo vigente.</p>
      <p>Il Mandatario si impegna a manlevare e tenere indenne il Mandante da ogni e qualsiasi responsabilità derivante a comunque connessa alla violazione del Regolamento UE n. 679/2016, nonché di ogni ulteriore previsione normativa o regolamentare applicabile in materia, da parte del medesimo Mandatario, dei propri dipendenti o collaboratori ovvero dei soggetti terzi di cui si avvale per l'esecuzione del presente Mandato.</p>
      <p>Nel caso in cui il Mandatario, per l'esecuzione del presente Mandato, si avvalga di terze parti ubicate all'interno dell'Unione Europea o in altri Paesi extra UE, queste dovranno necessariamente essere autorizzate preventivamente per iscritto dal Mandante e assicurare un adeguato livello di protezione dei dati trattati ai sensi di quanto indicato nel Regolamento UE n. 679/2016.</p>
      
      <p><strong>11.LEGGE APPLICABILE</strong></p>
      <p>Per tutte le controversie sulla interpretazione ed esecuzione del presente contratto, sarà competente in via esclusiva il Foro di Roma.</p>
      <p>Per tutto quanto non disciplinato dalla presente scrittura si rinvia alle norme di legge in vigore.</p>
      
      <p style="margin-top: 40px;">________________ Lì ________</p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <p style="margin-top: 30px;"><strong>FIRME:</strong></p>
      <p>Mandante _________________________</p>
      <p>Mandatario _________________________</p>
    `,
    requiredFields: ['COMPANY_NAME', 'REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'REPRESENTATIVE_CF', 'COMPANY_PROVINCE', 'COMPANY_STREET', 'COMPANY_NUMBER', 'COMPANY_CAP', 'COMPANY_CF_PIVA', 'MANDANTE_PEC'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },

  'accordo-certificazione': {
    contractType: 'accordo-certificazione',
    templateName: 'ACCORDO DI CERTIFICAZIONE EUFD2025-001',
    templateVersion: '1.0',
    contentTemplate: `
      <h2 style="text-align: center;">ACCORDO DI CERTIFICAZIONE</h2>
      <h3 style="text-align: center;">Standard EUFD2025-001 per Carbon Farming</h3>
      
      <p><strong>ORGANISMO DI CERTIFICAZIONE:</strong><br>
      <strong>FAGRI DIGITAL S.R.L.</strong> - Ente accreditato per la certificazione Carbon Credits</p>
      
      <p><strong>RICHIEDENTE:</strong><br>
      <strong>{{COMPANY_NAME}}</strong> - Rappresentante: <strong>{{REPRESENTATIVE_NAME}}</strong></p>

      <h3>OGGETTO DELLA CERTIFICAZIONE</h3>
      <p>La certificazione riguarda il progetto Carbon Farming <strong>"{{PROJECT_NAME}}"</strong> per la quantificazione, verifica e certificazione dell'assorbimento di CO₂ attraverso pratiche agricole sostenibili.</p>

      <p><strong>Data:</strong> {{CURRENT_DATE}}</p>
    `,
    requiredFields: ['COMPANY_NAME', 'REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'PROJECT_NAME', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    createdBy: 'SYSTEM'
  },

  // ========================================
  // CARBON FARMING CONTRACTS - final-oktober2025
  // ========================================
  
  'cf-dichiarazione-1': {
    contractType: 'cf-dichiarazione-1',
    templateName: 'DICHIARAZIONE 1 - RISPETTO PIANO DI COLTIVAZIONE',
    templateVersion: '17 October Final',
    contentTemplate: `
      <div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;">
        <p>DICHIARAZIONE 1 - RISPETTO PIANO DI COLTIVAZIONE</p>
      </div>

      <h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3>
      <p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445 )</em></p>
      
      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p>
      <p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>)</p>
      <p>il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}}</strong> (<strong>{{PROVINCE}}</strong>) in via</p>
      <p><strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <h3 style="text-align: center;">DICHIARA</h3>
      
      <p>Di impegnarsi a rispettare il piano di coltivazione agraria di tutte le colture indicate e per tutte le annualità previste nel progetto di compensazione ambientale a cui la presente si allega.</p>
      
      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <div style="text-align: right; margin-top: 60px;">
        <p><strong>IL DICHIARANTE<sup>2</sup></strong></p>
        <p>_______________________</p>
        <p><strong>{{REPRESENTATIVE_NAME}}</strong></p>
      </div>
      
      <div style="margin-top: 60px; font-size: 10px; line-height: 1.4;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>

      <div style="page-break-before: always; margin-top: 40px;">
        <h4 style="text-align: center; color: #999;">DICHIARAZIONE 1 - RISPETTO PIANO DI COLTIVAZIONE</h4>
        <h3>NOTE</h3>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>
          Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.
        </p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-dichiarazione-2': {
    contractType: 'cf-dichiarazione-2',
    templateName: 'DICHIARAZIONE 2 - RISPETTO OSSERVANZA DAF CONVENZIONALE',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>DICHIARAZIONE 2 - RISPETTO OSSERVANZA DAF CONVENZIONALE</p></div><h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3><p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p><p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p><p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p><p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p><h3 style="text-align: center;">DICHIARA</h3><p>Di impegnarsi al rispetto ed all'osservanza del DAF (Disciplinare Agronomico Formalizzato) di FAGRI DIGITAL per le colture agrarie convenzionali relativamente al progetto di compensazione ambientale a cui la presente si allega.</p><p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p><p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p><div style="text-align: right; margin-top: 60px;"><p><strong>{{GENDER_IL_LA}} DICHIARANTE<sup>2</sup></strong></p><p>_______________________</p></div><div style="margin-top: 60px; font-size: 10px; line-height: 1.4;"><p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p></div><div style="page-break-before: always; margin-top: 40px;"><h4 style="text-align: center; color: #999;">DICHIARAZIONE 2 - RISPETTO OSSERVANZA DAF CONVENZIONALE</h4><h3>NOTE</h3><p style="font-size: 11px; line-height: 1.5;"><sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.</p><p style="font-size: 11px; line-height: 1.5;">Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.</p><p style="font-size: 11px; line-height: 1.5;"><sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-dichiarazione-3': {
    contractType: 'cf-dichiarazione-3',
    templateName: 'DICHIARAZIONE 3 - RISPETTO OSSERVANZA DAF BIOLOGICO',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>DICHIARAZIONE 3 - RISPETTO OSSERVANZA DAF BIOLOGICO</p></div><h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3><p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p><p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p><p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p><p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p><h3 style="text-align: center;">DICHIARA</h3><p>Di impegnarsi al rispetto ed all'osservanza del DAF (Disciplinare Agronomico Formalizzato) di FAGRI DIGITAL per le colture agrarie biologiche relativamente al progetto di compensazione ambientale a cui la presente si allega.</p><p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p><p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p><div style="text-align: right; margin-top: 60px;"><p><strong>{{GENDER_IL_LA}} DICHIARANTE<sup>2</sup></strong></p><p>_______________________</p></div><div style="margin-top: 60px; font-size: 10px; line-height: 1.4;"><p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p></div><div style="page-break-before: always; margin-top: 40px;"><h4 style="text-align: center; color: #999;">DICHIARAZIONE 3 - RISPETTO OSSERVANZA DAF BIOLOGICO</h4><h3>NOTE</h3><p style="font-size: 11px; line-height: 1.5;"><sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.</p><p style="font-size: 11px; line-height: 1.5;">Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.</p><p style="font-size: 11px; line-height: 1.5;"><sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-dichiarazione-4': {
    contractType: 'cf-dichiarazione-4',
    templateName: 'DICHIARAZIONE 4 - RISPETTO OSSERVANZA REGOLAMENTI E STANDARD',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>DICHIARAZIONE 4 - RISPETTO OSSERVANZA REGOLAMENTI E STANDARD</p></div><h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3><p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445 )</em></p><p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p><p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p><p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p><h3 style="text-align: center;">DICHIARA</h3><p>Di impegnarsi al rispetto ed all'osservanza del Reg. Ue 2024/3012, della norma ISO 14064 1, 2 e 3 e dello standard EUFD2025-001 di FAGRI DIGITAL per la realizzazione di colture agrarie erbacee, colture agrarie arboree e colture agroforestali (come da Allegato C del predetto standard) per l'assorbimento della CO2 relativamente al progetto di compensazione ambientale a cui la presente si allega.</p><p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p><p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p><div style="text-align: right; margin-top: 60px;"><p><strong>{{GENDER_IL_LA}} DICHIARANTE<sup>2</sup></strong></p><p>_______________________</p></div><div style="margin-top: 60px; font-size: 10px; line-height: 1.4;"><p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p></div><div style="page-break-before: always; margin-top: 40px;"><h4 style="text-align: center; color: #999;">DICHIARAZIONE 4 - RISPETTO OSSERVANZA REGOLAMENTI E STANDARD</h4><h3>NOTE</h3><p style="font-size: 11px; line-height: 1.5;"><sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.</p><p style="font-size: 11px; line-height: 1.5;">Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.</p><p style="font-size: 11px; line-height: 1.5;"><sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-dichiarazione-5': {
    contractType: 'cf-dichiarazione-5',
    templateName: 'DICHIARAZIONE 5 - IMPEGNO VISITE ISPETTIVE',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>DICHIARAZIONE 5 - IMPEGNO VISITE ISPETTIVE</p></div><h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3><p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445 )</em></p><p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p><p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p><p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p><h3 style="text-align: center;">DICHIARA</h3><p>Di impegnarsi ad accettare la visita ispettiva da effettuarsi nel luogo in cui si sviluppa il progetto di compensazione ambientale, con preavviso di 48 ore.</p><p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p><p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p><div style="text-align: right; margin-top: 60px;"><p><strong>{{GENDER_IL_LA}} DICHIARANTE<sup>2</sup></strong></p><p>_______________________</p></div><div style="margin-top: 60px; font-size: 10px; line-height: 1.4;"><p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p></div><div style="page-break-before: always; margin-top: 40px;"><h4 style="text-align: center; color: #999;">DICHIARAZIONE 5 - IMPEGNO VISITE ISPETTIVE</h4><h3>NOTE</h3><p style="font-size: 11px; line-height: 1.5;"><sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.</p><p style="font-size: 11px; line-height: 1.5;">Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.</p><p style="font-size: 11px; line-height: 1.5;"><sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-dichiarazione-6': {
    contractType: 'cf-dichiarazione-6',
    templateName: 'DICHIARAZIONE 6 - IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.',
    templateVersion: 'November 2025 Corrected',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>DICHIARAZIONE 6 – IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.</p></div><h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3><p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p><p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p><p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p><p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p><h3 style="text-align: center;">DICHIARA</h3><p>Di impegnarsi al versamento dei costi e delle competenze previste dall'ODC (Organismo di Certificazione) durante il periodo di validità del progetto ambientale a cui la presente si allega.</p><p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p><p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p><div style="text-align: right; margin-top: 60px;"><p><strong>{{GENDER_IL_LA}} DICHIARANTE<sup>2</sup></strong></p><p>_______________________</p></div><div style="margin-top: 60px; font-size: 10px; line-height: 1.4;"><p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p></div><div style="page-break-before: always; margin-top: 40px;"><h4 style="text-align: center; color: #999;">DICHIARAZIONE 6 – IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.</h4><h3>NOTE</h3><p style="font-size: 11px; line-height: 1.5;"><sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.</p><p style="font-size: 11px; line-height: 1.5;">Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.</p><p style="font-size: 11px; line-height: 1.5;"><sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-dichiarazione-7': {
    contractType: 'cf-dichiarazione-7',
    templateName: 'DICHIARAZIONE 7 - IMPEGNO VERSAMENTO ONERI ISTRUTTORI',
    templateVersion: 'November 2025 Corrected',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>DICHIARAZIONE 7 – IMPEGNO VERSAMENTO ONERI ISTRUTTORI</p></div><h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3><p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p><p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p><p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p><p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p><h3 style="text-align: center;">DICHIARA</h3><p>Di impegnarsi al versamento a favore di FAGRI DIGITAL degli oneri di istruttoria per la certificazione di conformità del progetto di compensazione ambientale a cui la presente si allega.</p><p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p><p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p><div style="text-align: right; margin-top: 60px;"><p><strong>{{GENDER_IL_LA}} DICHIARANTE<sup>2</sup></strong></p><p>_______________________</p></div><div style="margin-top: 60px; font-size: 10px; line-height: 1.4;"><p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p></div><div style="page-break-before: always; margin-top: 40px;"><h4 style="text-align: center; color: #999;">DICHIARAZIONE 7 – IMPEGNO VERSAMENTO ONERI ISTRUTTORI</h4><h3>NOTE</h3><p style="font-size: 11px; line-height: 1.5;"><sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.</p><p style="font-size: 11px; line-height: 1.5;">Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.</p><p style="font-size: 11px; line-height: 1.5;"><sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-dichiarazione-8': {
    contractType: 'cf-dichiarazione-8',
    templateName: 'DICHIARAZIONE 8 - TITOLARITA\' DEI TERRENI',
    templateVersion: 'November 2025',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>DICHIARAZIONE 8 – TITOLARITA' DEI TERRENI</p></div><h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3><p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p><p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p><p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p><p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p><h3 style="text-align: center;">DICHIARA</h3><p>di essere possessore ed utilizzatore come da specifici Atti registrati dei terreni sui quali verrà realizzato il progetto di compensazione ambientale a cui la presente si allega.</p><p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p><p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p><div style="text-align: right; margin-top: 60px;"><p><strong>{{GENDER_IL_LA}} DICHIARANTE<sup>2</sup></strong></p><p>_______________________</p></div><div style="margin-top: 60px; font-size: 10px; line-height: 1.4;"><p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p></div><div style="page-break-before: always; margin-top: 40px;"><h4 style="text-align: center; color: #999;">DICHIARAZIONE 8 – TITOLARITA' DEI TERRENI</h4><h3>NOTE</h3><p style="font-size: 11px; line-height: 1.5;"><sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.</p><p style="font-size: 11px; line-height: 1.5;">Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.</p><p style="font-size: 11px; line-height: 1.5;"><sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-richiesta-1': {
    contractType: 'cf-richiesta-1',
    templateName: 'RICHIESTA 1 - OTTENIMENTO CERTIFICAZIONE PROGETTO CARBON FARMING',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>RICHIESTA 1 - OTTENIMENTO CERTIFICAZIONE PROGETTO CARBON FARMING</p></div><div style="text-align: right; margin-bottom: 30px;"><p>Spett.le:</p><p><strong>FAGRI DIGITAL SRL</strong><br/>(Sistema di Certificazione)<br/>Via Isonzo n. 38<br/>00198 Roma</p></div><p><strong>Oggetto: Richiesta ottenimento della Certificazione di Conformità al Progetto Ambientale di Carbon Farming ai sensi del Reg. UE 2024/3012 e succ. mod. o integr.</strong></p><p>{{GENDER_IL_LA}} {{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong>, {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, C.F. <strong>{{REPRESENTATIVE_CF}}</strong>, recapito telefonico <strong>{{PHONE}}</strong> e indirizzo e-mail <strong>{{EMAIL}}</strong> in qualità di Legale Rappresentante di <strong>{{COMPANY_NAME}}</strong> con sede in <strong>{{COMPANY_CITY}}</strong> (<strong>{{COMPANY_PROVINCE}}</strong>) alla <strong>{{COMPANY_STREET}}</strong>, n° <strong>{{COMPANY_NUMBER}}</strong> cap <strong>{{COMPANY_CAP}}</strong>, Codice Fiscale/Partita Iva <strong>{{COMPANY_CF_PIVA}}</strong>, PEC <strong>{{COMPANY_PEC}}</strong></p><h3 style="text-align: center;">CHIEDE</h3><p>Di poter ottenere, previa istruttoria, la Certificazione di Conformità al Progetto Ambientale di Carbon Farming ai sensi del Reg. UE 2024/3012 e successive modifiche o integrazioni al fine anche di poter ottenere successivamente dall'ODC (Organismo di Certificazione) la certificazione dei carbon credits derivanti da tale progetto.</p><p>Dichiara sotto la propria responsabilità:</p><ul style="margin-left: 20px;"><li>di aver preso visione dello standard EUFD2025-001 di FAGRI DIGITAL per la realizzazione di colture agrarie erbacee, colture agrarie arboree e colture agroforestali (come dall'Allegato C del suddetto standard) per l'assorbimento della CO2.</li><li>Di aver preso visione e di osservare il relativo DAF (Disciplinare Agronomico Formalizzato) di FAGRI DIGITAL.</li></ul><p style="margin-top: 30px; font-style: italic; font-size: 11px;">Si informa che il trattamento dei dati personali avverrà ai soli fini istituzionali e normativi, così come previsto dal D. Lgs 196/2003 e successive mm e ii.</p><p style="margin-top: 50px;">Roma, lì ____/____/_______</p><div style="text-align: right; margin-top: 50px;"><p>Il Richiedente</p><p>_________________________________</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'REPRESENTATIVE_CF', 'PHONE', 'EMAIL', 'COMPANY_NAME', 'COMPANY_CITY', 'COMPANY_PROVINCE', 'COMPANY_STREET', 'COMPANY_NUMBER', 'COMPANY_CAP', 'COMPANY_CF_PIVA', 'COMPANY_PEC'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-richiesta-2': {
    contractType: 'cf-richiesta-2',
    templateName: 'RICHIESTA 2 - OTTENIMENTO CERTIFICAZIONE CARBON CREDITS',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>RICHIESTA 2 - OTTENIMENTO CERTIFICAZIONE CARBON CREDITS</p></div><div style="text-align: right; margin-bottom: 30px;"><p>Spett.le:</p><p><strong>FAGRI DIGITAL SRL</strong><br/>(Organismo di Certificazione)<br/>Via Isonzo n. 38<br/>00198 Roma</p></div><p><strong>Oggetto: Richiesta ottenimento della Certificazione dei Carbon Credits ai sensi del Reg. UE 2024/3012 e succ. mod. o integr.</strong></p><p>{{GENDER_IL_LA}} {{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong>, {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, C.F. <strong>{{REPRESENTATIVE_CF}}</strong>, recapito telefonico <strong>{{PHONE}}</strong> e indirizzo e-mail <strong>{{EMAIL}}</strong> in qualità di Legale Rappresentante di <strong>{{COMPANY_NAME}}</strong> con sede in <strong>{{COMPANY_CITY}}</strong> (<strong>{{COMPANY_PROVINCE}}</strong>) alla <strong>{{COMPANY_STREET}}</strong>, n° <strong>{{COMPANY_NUMBER}}</strong> cap <strong>{{COMPANY_CAP}}</strong>, Codice Fiscale/Partita Iva <strong>{{COMPANY_CF_PIVA}}</strong>, PEC <strong>{{COMPANY_PEC}}</strong></p><h3 style="text-align: center;">CHIEDE</h3><p>Di poter ottenere, previa istruttoria, la Certificazione dei Carbon Credits derivanti dal Progetto Ambientale di Carbon Farming già certificato conforme ai sensi del Reg. UE 2024/3012 e successive modifiche o integrazioni.</p><p>Dichiara sotto la propria responsabilità:</p><ul style="margin-left: 20px;"><li>di essere in possesso del Certificato di Conformità al Progetto Ambientale di Carbon Farming.</li><li>Di rispettare tutte le condizioni previste dallo standard EUFD2025-001 di FAGRI DIGITAL.</li></ul><p style="margin-top: 30px; font-style: italic; font-size: 11px;">Si informa che il trattamento dei dati personali avverrà ai soli fini istituzionali e normativi, così come previsto dal D. Lgs 196/2003 e successive mm e ii.</p><p style="margin-top: 50px;">Roma, lì ____/____/_______</p><div style="text-align: right; margin-top: 50px;"><p>Il Richiedente</p><p>_________________________________</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'REPRESENTATIVE_CF', 'PHONE', 'EMAIL', 'COMPANY_NAME', 'COMPANY_CITY', 'COMPANY_PROVINCE', 'COMPANY_STREET', 'COMPANY_NUMBER', 'COMPANY_CAP', 'COMPANY_CF_PIVA', 'COMPANY_PEC'],
    isActive: true,
    phase: 'phase_2',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-richiesta-3': {
    contractType: 'cf-richiesta-3',
    templateName: 'RICHIESTA 3 - PUBBLICAZIONE CARBON CREDITS SU REGISTRO',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `<div style="text-align: center; color: #999; font-size: 11px; margin-bottom: 20px;"><p>RICHIESTA 3 - PUBBLICAZIONE CARBON CREDITS SU REGISTRO</p></div><div style="text-align: right; margin-bottom: 30px;"><p>Spett.le:</p><p><strong>FAGRI DIGITAL SRL</strong><br/>(Organismo di Certificazione)<br/>Via Isonzo n. 38<br/>00198 Roma</p></div><p><strong>Oggetto: Richiesta pubblicazione dei Carbon Credits sul Registro Pubblico ai sensi del Reg. UE 2024/3012 e succ. mod. o integr.</strong></p><p>{{GENDER_IL_LA}} {{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong>, {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, C.F. <strong>{{REPRESENTATIVE_CF}}</strong>, recapito telefonico <strong>{{PHONE}}</strong> e indirizzo e-mail <strong>{{EMAIL}}</strong> in qualità di Legale Rappresentante di <strong>{{COMPANY_NAME}}</strong> con sede in <strong>{{COMPANY_CITY}}</strong> (<strong>{{COMPANY_PROVINCE}}</strong>) alla <strong>{{COMPANY_STREET}}</strong>, n° <strong>{{COMPANY_NUMBER}}</strong> cap <strong>{{COMPANY_CAP}}</strong>, Codice Fiscale/Partita Iva <strong>{{COMPANY_CF_PIVA}}</strong>, PEC <strong>{{COMPANY_PEC}}</strong></p><h3 style="text-align: center;">CHIEDE</h3><p>Di poter ottenere la pubblicazione dei Carbon Credits certificati sul Registro Pubblico in blockchain ai sensi del Reg. UE 2024/3012 e successive modifiche o integrazioni.</p><p>Dichiara sotto la propria responsabilità:</p><ul style="margin-left: 20px;"><li>di essere in possesso del Certificato dei Carbon Credits.</li><li>Di rispettare tutte le condizioni previste dallo standard EUFD2025-001 di FAGRI DIGITAL per la pubblicazione sul registro.</li></ul><p style="margin-top: 30px; font-style: italic; font-size: 11px;">Si informa che il trattamento dei dati personali avverrà ai soli fini istituzionali e normativi, così come previsto dal D. Lgs 196/2003 e successive mm e ii.</p><p style="margin-top: 50px;">Roma, lì ____/____/_______</p><div style="text-align: right; margin-top: 50px;"><p>Il Richiedente</p><p>_________________________________</p></div>`,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'REPRESENTATIVE_CF', 'PHONE', 'EMAIL', 'COMPANY_NAME', 'COMPANY_CITY', 'COMPANY_PROVINCE', 'COMPANY_STREET', 'COMPANY_NUMBER', 'COMPANY_CAP', 'COMPANY_CF_PIVA', 'COMPANY_PEC'],
    isActive: true,
    phase: 'phase_3',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  'cf-mandato': {
    contractType: 'cf-mandato',
    templateName: 'CONTRATTO DI MANDATO ALL\'INCASSO SENZA RAPPRESENTANZA',
    templateVersion: 'November 2025 Unified',
    contentTemplate: `
      <h2 style="text-align: center;">CONTRATTO DI MANDATO ALL'INCASSO SENZA RAPPRESENTANZA</h2>
      
      <p style="text-align: center;"><strong>Tra</strong></p>
      
      <p>{{GENDER_IL_LA}} {{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong>, {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong> (<strong>{{BIRTH_PROVINCE}}</strong>), il <strong>{{BIRTH_DATE}}</strong>, C.F. <strong>{{REPRESENTATIVE_CF}}</strong> in qualità di Legale Rappresentante di <strong>{{COMPANY_NAME}}</strong> con sede in <strong>{{COMPANY_CITY}}</strong> (<strong>{{COMPANY_PROVINCE}}</strong>) alla <strong>{{COMPANY_STREET}}</strong>, n° <strong>{{COMPANY_NUMBER}}</strong> cap <strong>{{COMPANY_CAP}}</strong>, Codice Fiscale/Partita Iva <strong>{{COMPANY_CF_PIVA}}</strong> (di seguito Mandante)</p>

      <p style="text-align: center;"><strong>e</strong></p>
      
      <p><strong>FAGRI DIGITAL SRL</strong> con sede legale in Roma alla Via Isonzo n. 38, cap 00198, Partita Iva 17843431002, rappresentata dal sig. Gianfranco Grieci in qualità di Amministratore Unico (di seguito Mandatario).</p>
      
      <p>Si conviene e stipula quanto segue:</p>
      
      <p><strong>1. OGGETTO</strong></p>
      <p>{{GENDER_IL_LA}} {{GENDER_SIG}} <strong>{{REPRESENTATIVE_NAME}}</strong> nella sua qualità di legale rappresentante della <strong>{{COMPANY_NAME}}</strong> conferisce alla società FAGRI DIGITAL SRL, la quale accetta, il mandato a compiere in suo nome ma per conto esclusivamente del Mandante, ai sensi dell'art. 1705 Cod. Civ., le seguenti attività:</p>
      
      <p>1. Pubblicazione sul Registro dei Crediti del Mandatario di:</p>
      <p style="margin-left: 20px;">1.1- Progetto di compensazione ambientale</p>
      <p style="margin-left: 20px;">1.2– Certificato di conformità al progetto di compensazione ambientale</p>
      <p style="margin-left: 20px;">1.3– Certificazione dell'Odc</p>
      <p style="margin-left: 20px;">1.4– Elenco dei carbon credits certificati</p>
      <p style="margin-left: 20px;">1.5- Valore economico periodico dei carbon credits certificati.</p>
      <p style="margin-left: 20px;">1.6– Cancellazione dal Registro dei Crediti in blockchain dei carbon credits certificati venduti.</p>
      
      <p>2. Determinazione del valore economico periodico e vendita dei carbon credits certificati del Mandante ai soggetti acquirenti direttamente o tramite collaboratori, intermediari e/o partners.</p>
      
      <p>3. Incasso da terzi delle vendite dei carbon credits certificati.</p>
      
      <p>4. Restituzione al Mandante degli incassi delle vendite dei carbon credits certificati al netto del compenso e delle spese necessarie a favore del Mandatario, come previsto al punto 5 del contratto.</p>
      
      <p>L'incarico oggetto del presente mandato dovrà essere adempiuto secondo le seguenti modalità:</p>
      
      <p style="margin-left: 20px;">- In piena autonomia gestionale ma con diligenza e nell'interesse del Mandante e con impegno di comunicare a quest'ultimo gli esiti e le risultanze della vendita dei carbon credits certificati.</p>
      
      <p><strong>2. OBBLIGHI DEL MANDANTE</strong></p>
      <p>Il mandante si obbliga a fornire al mandatario tutti i mezzi necessari per l'esecuzione del mandato, impegnandosi a pagare al mandatario il compenso e le spese necessarie per la blockchain come indicato all'articolo 5.</p>
      
      <p><strong>3. OBBLIGHI DEL MANDATARIO</strong></p>
      <p>Il mandatario si impegna ad agire con la diligenza del buon padre di famiglia (art. 1710 cod. civ.), agendo nel pieno rispetto delle limitazioni fissate dal presente accordo di mandato, nonché le eventuali indicazioni che in seguito il mandante riterrà necessario fornire.</p>
      <p>Nel contesto dell'esecuzione dell'incarico, il mandatario viene autorizzato ad eseguire tutti gli atti necessari per il compimento dell'incarico conferito. A tal fine il mandatario ha facoltà di farsi sostituire da una persona o soggetto di sua fiducia qualora ricorrano le seguenti circostanze:</p>
      <p style="margin-left: 20px;">1. Dinanzi alle Autorità competenti in Italia ed all'estero.</p>
      <p style="margin-left: 20px;">2. In caso di controversie sia in Italia che all'estero per giungere ad una conciliazione.</p>
      
      <p>In ogni caso il mandatario potrà avvalersi della collaborazione di dipendenti e collaboratori.</p>
      <p>Il Mandatario si impegna a fornire al Mandante, su richiesta di quest'ultimo, un rendiconto del proprio operato, entro 30 giorni dalla richiesta.</p>
      
      <p><strong>4. DURATA</strong></p>
      <p>Il presente mandato ha durata pari al periodo vigente del progetto di compensazione ambientale e per i 5 anni successivi, con decorrenza dalla data di stipula.</p>
      <p>Qualora alla scadenza del termine il mandatario non abbia svolto l'attività in oggetto il presente contratto si intenderà revocato.</p>
      
      <p><strong>5. COMPENSO</strong></p>
      <p>Il compenso per l'attività svolta dal mandatario è stabilito in euro con un importo economico pari al 10% (diecipercento) del valore di vendita a terzi di ogni singolo carbon credit certificato, oltre il rimborso delle spese necessarie per la blockchain pari ad € 30,00 (eurotrenta/00) all'anno. Il compenso e le spese verranno direttamente trattenute a monte dal Mandatario prima dell'erogazione al Mandante dei proventi derivanti dalla vendita di ogni singolo carbon credit certificato.</p>
      
      <p><strong>6. EROGAZIONE PROVENTI DELLA VENDITA</strong></p>
      <p>I proventi della vendita dei carbon credit certificati verranno erogati dal Mandatario in favore del Mandante, al netto del compenso di cui al punto 5, entro 30 (trenta) giorni dall'avvenuto incasso da terzi.</p>
      
      <p><strong>7. REVOCA DEL MANDATO E DIRITTO DI RECESSO</strong></p>
      <p>La violazione di uno degli obblighi sopra descritti di tutti quelli connessi all'esecuzione del presente accordo contrattuale, se non risolta tale violazione in un periodo di 90 giorni, potrà costituire giusta causa di revoca del mandato, tramite apposita comunicazione a mezzo PEC, salvo il risarcimento degli eventuali danni.</p>
      <p>A ciascuna delle parti del presente contratto viene altresì riconosciuto il diritto di recedere dal presente rapporto di mandato in qualsiasi momento, dopo il periodo vigente del progetto di compensazione ambientale, previa comunicazione scritta da fornire all'altra parte tramite PEC o raccomandata a.r. con un preavviso minimo di 60 gg.</p>
      
      <p><strong>8. COMUNICAZIONI RELATIVE AL MANDATO</strong></p>
      <p>1. Qualsiasi comunicazione relativa al presente Mandato sarà effettuata, da ciascuna delle Parti, a mezzo di Posta Elettronica Certificata (PEC) ai rispettivi Responsabili del Mandato appositamente nominati.</p>
      <p>2. Le predette comunicazioni avranno effetto dalla data di ricevuta di avvenuta consegna della comunicazione medesima.</p>
      <p>3. Le Parti nominano quale Responsabile dell'Mandato:</p>
      <p>per il Mandante:</p>
      <p>Sig./Sig.ra <strong>{{REPRESENTATIVE_NAME}}</strong>;</p>
      <p>PEC: <strong>{{MANDANTE_PEC}}</strong>,</p>
      <p>per il Mandatario:</p>
      <p>Sig. Gianfranco Grieci; PEC: fagridigital@legalmail.it .</p>
      
      <p><strong>9. RISERVATEZZA</strong></p>
      <p>Le parti si impegnano e si obbligano, con il presente mandato, a mantenere strettamente riservate e a non divulgare a terzi, in alcun modo e forma, qualsiasi informazione, atto o dato di natura tecnica, economica, amministrativa e commerciale.</p>
      <p>Le parti si obbligano, inoltre, a non utilizzare le informazioni confidenziali per scopi diversi da quelli che formano oggetto del presente contratto.</p>
      
      <p><strong>10. PRIVACY</strong></p>
      <p>Le Parti, nell'ambito del trattamento dei dati effettuato in virtù dell'esecuzione del presente Mandato, si impegnano al rispetto di tutte le disposizioni contenute nel Regolamento (UE) n. 679/2016 e successive modificazioni e integrazioni, nonché nei provvedimenti legislativi e regolamentari emanati in materia dalle competenti Autorità nazionali ed europee.</p>
      
      <p><strong>11. LEGGE APPLICABILE</strong></p>
      <p>Per tutte le controversie sulla interpretazione ed esecuzione del presente contratto, sarà competente in via esclusiva il Foro di Roma.</p>
      <p>Per tutto quanto non disciplinato dalla presente scrittura si rinvia alle norme di legge in vigore.</p>
      
      <p style="margin-top: 40px;">________________ Lì ________</p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <p style="margin-top: 30px;"><strong>FIRME:</strong></p>
      <p>Mandante _________________________</p>
      <p>Mandatario _________________________</p>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'REPRESENTATIVE_CF', 'COMPANY_NAME', 'COMPANY_CITY', 'COMPANY_PROVINCE', 'COMPANY_STREET', 'COMPANY_NUMBER', 'COMPANY_CAP', 'COMPANY_CF_PIVA', 'MANDANTE_PEC'],
    isActive: true,
    phase: 'phase_2',
    projectType: 'carbon_farming',
    createdBy: 'SYSTEM'
  },

  // ==========================================
  // RENEWABLE ENERGY CONTRACTS (RE-* PREFIX)
  // ==========================================
  
  're-dichiarazione-1': {
    contractType: 're-dichiarazione-1',
    templateName: 'DICHIARAZIONE 1 - RISPETTO PERIODO TEMPORALE',
    templateVersion: 'RE final 2025 october',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>DICHIARAZIONE 1 – RISPETTO PERIODO TEMPORALE</h4>
      </div>

      <h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3>
      <p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <br>

      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p>
      <p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong></p>
      <p>il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <br>

      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <br>

      <h3 style="text-align: center;">DICHIARA</h3>
      
      <br>

      <p>Di impegnarsi a rispettare il periodo temporale di validità del progetto di riduzione o eliminazione della CO2 dall'atmosfera a cui la presente si allega.</p>
      
      <br>
      <br>

      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <br>
      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>IL DICHIARANTE<sup>2</sup></strong></p>
        <p>_______________________</p>
      </div>
      
      <br>
      <br>
      <br>

      <div style="margin-top: 60px; font-size: 10px; line-height: 1.4;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>

      <div style="page-break-before: always; margin-top: 40px;">
        <div style="text-align: center; color: #999; margin-bottom: 30px;">
          <h4>DICHIARAZIONE 1 – RISPETTO PERIODO TEMPORALE</h4>
        </div>

        <h3>NOTE</h3>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>
          Si possono autocertificare, tra l'altro, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.
        </p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  },

  're-dichiarazione-2': {
    contractType: 're-dichiarazione-2',
    templateName: 'DICHIARAZIONE 2 - RISPETTO OSSERVANZA REGOLAMENTI E STANDARD',
    templateVersion: 'RE final 2025 october',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>DICHIARAZIONE 2 – RISPETTO OSSERVANZA REGOLAMENTI E STANDARD</h4>
      </div>

      <h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3>
      <p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <br>

      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p>
      <p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong></p>
      <p>il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <br>

      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <br>

      <h3 style="text-align: center;">DICHIARA</h3>
      
      <br>

      <p>Di impegnarsi al rispetto ed all'osservanza del Reg. Ue 2024/3012, della norma ISO 14064 1, 2 e 3 e dello standard EUFD2025-001 di FAGRI DIGITAL per la realizzazione di progetti di riduzione o eliminazione della CO2 da fonti rinnovabili (come da Allegato C del predetto standard) relativamente al progetto a cui la presente si allega.</p>
      
      <br>
      <br>

      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <br>
      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>IL DICHIARANTE<sup>2</sup></strong></p>
        <p>_______________________</p>
      </div>
      
      <br>
      <br>
      <br>

      <div style="margin-top: 60px; font-size: 10px; line-height: 1.4;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>

      <div style="page-break-before: always; margin-top: 40px;">
        <div style="text-align: center; color: #999; margin-bottom: 30px;">
          <h4>DICHIARAZIONE 2 – RISPETTO OSSERVANZA REGOLAMENTI E STANDARD</h4>
        </div>

        <h3>NOTE</h3>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>
          Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.
        </p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  },

  're-dichiarazione-3': {
    contractType: 're-dichiarazione-3',
    templateName: 'DICHIARAZIONE 3 - IMPEGNO VISITE ISPETTIVE',
    templateVersion: '17-Oktober-2025',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>DICHIARAZIONE 3 – IMPEGNO VISITE ISPETTIVE</h4>
      </div>

      <h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3>
      <p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <br>

      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p>
      <p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong></p>
      <p>il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <br>

      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <br>

      <h3 style="text-align: center;">DICHIARA</h3>
      
      <br>

      <p>Di impegnarsi al rispetto delle visite ispettive previste ed alla fornitura di collaborazione con i funzionari dell'ODC (Organismo di Certificazione) durante il periodo di validità del progetto da fonti rinnovabili a cui la presente si allega.</p>
      
      <br>
      <br>

      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <br>
      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>IL DICHIARANTE<sup>2</sup></strong></p>
        <p>_______________________</p>
      </div>
      
      <br>
      <br>
      <br>

      <div style="margin-top: 60px; font-size: 10px; line-height: 1.4;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>

      <div style="page-break-before: always; margin-top: 40px;">
        <div style="text-align: center; color: #999; margin-bottom: 30px;">
          <h4>DICHIARAZIONE 3 – IMPEGNO VISITE ISPETTIVE</h4>
        </div>

        <h3>NOTE</h3>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>
          Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.
        </p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  },

  're-dichiarazione-4': {
    contractType: 're-dichiarazione-4',
    templateName: 'DICHIARAZIONE 4 - IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.',
    templateVersion: '17-Oktober-2025',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>DICHIARAZIONE 4 – IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.</h4>
      </div>

      <h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3>
      <p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <br>

      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p>
      <p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong></p>
      <p>il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <br>

      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <br>

      <h3 style="text-align: center;">DICHIARA</h3>
      
      <br>

      <p>Di impegnarsi al versamento dei costi e delle competenze previste dall'ODC (Organismo di Certificazione) durante il periodo di validità del progetto da fonti rinnovabili a cui la presente si allega.</p>
      
      <br>
      <br>

      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <br>
      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>IL DICHIARANTE<sup>2</sup></strong></p>
        <p>_______________________</p>
      </div>
      
      <br>
      <br>
      <br>

      <div style="margin-top: 60px; font-size: 10px; line-height: 1.4;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>

      <div style="page-break-before: always; margin-top: 40px;">
        <div style="text-align: center; color: #999; margin-bottom: 30px;">
          <h4>DICHIARAZIONE 4 – IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.</h4>
        </div>

        <h3>NOTE</h3>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>
          Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.
        </p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  },

  're-dichiarazione-5': {
    contractType: 're-dichiarazione-5',
    templateName: 'DICHIARAZIONE 5 - IMPEGNO VERSAMENTO ONERI ISTRUTTORI',
    templateVersion: '17-Oktober-2025',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>DICHIARAZIONE 5 – IMPEGNO VERSAMENTO ONERI ISTRUTTORI</h4>
      </div>

      <h3 style="text-align: center;">DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONE<sup>1</sup></h3>
      <p style="text-align: center;"><em>(art. 46 D.P.R. 28 dicembre 2000 n. 445)</em></p>
      
      <br>

      <p>{{GENDER_SOTTOSCRITTO}} <strong>{{REPRESENTATIVE_NAME}}</strong></p>
      <p>C.F. <strong>{{CODICE_FISCALE}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}} ({{BIRTH_PROVINCE}})</strong></p>
      <p>il <strong>{{BIRTH_DATE}}</strong> e residente a <strong>{{CITY}} ({{PROVINCE}})</strong> in via <strong>{{STREET}}</strong> n° <strong>{{STREET_NUMBER}}</strong> di cittadinanza <strong>{{CITIZENSHIP}}</strong>,</p>
      
      <br>

      <p>consapevole che chiunque rilascia dichiarazioni mendaci è punito ai sensi del codice penale e delle leggi speciali in materia, ai sensi e per gli effetti dell'art. 46 del D.P.R. n. 445/2000</p>
      
      <br>

      <h3 style="text-align: center;">DICHIARA</h3>
      
      <br>

      <p>Di impegnarsi al versamento a favore di FAGRI DIGITAL degli oneri di istruttoria per la certificazione di conformità del progetto da fonti rinnovabili di non immissione di CO2 in atmosfera a cui la presente si allega.</p>
      
      <br>
      <br>

      <p><strong>{{CITY}}</strong> Lì <strong>{{CURRENT_DATE}}</strong></p>
      <p style="margin-left: 20px;">(Luogo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (data)</p>
      
      <br>
      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>IL DICHIARANTE<sup>2</sup></strong></p>
        <p>_______________________</p>
      </div>
      
      <br>
      <br>
      <br>

      <div style="margin-top: 60px; font-size: 10px; line-height: 1.4;">
        <p>Ai sensi del Regolamento UE 2016/679 s'informa che i dati e le informazioni raccolti nella presente dichiarazione verranno utilizzati unicamente per le finalità per le quali sono state acquisiti.</p>
      </div>

      <div style="page-break-before: always; margin-top: 40px;">
        <div style="text-align: center; color: #999; margin-bottom: 30px;">
          <h4>DICHIARAZIONE 5 – IMPEGNO VERSAMENTO ONERI ISTRUTTORI</h4>
        </div>

        <h3>NOTE</h3>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>1</sup> La dichiarazione sostitutiva di certificazione può concernere stati, qualità personali o fatti, può dichiarare fatti, stati o qualità personali contenuti in pubblici elenchi o registri.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          Tale dichiarazione può riguardare anche stati, qualità personali e fatti relativi ad altri soggetti di cui il dichiarante abbia diretta conoscenza.<br>
          Si possono autocertificare, ad esempio, la data e il luogo di nascita, la residenza, la cittadinanza, il godimento dei diritti civili e politici, lo stato civile, lo stato di famiglia, il titolo di studio conseguito, l'appartenenza ad ordini professionali, lo stato di disoccupazione, ecc.
        </p>
        
        <p style="font-size: 11px; line-height: 1.5;">
          <sup>2</sup> La dichiarazione può essere sottoscritta in presenza del dipendente addetto esibendo un documento d'identità, oppure può essere inviata già sottoscritta a mezzo posta, fax o per via telematica unitamente a copia fotostatica non autenticata di un valido documento di identità o di riconoscimento del sottoscrittore.
        </p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'CODICE_FISCALE', 'BIRTH_PLACE', 'BIRTH_PROVINCE', 'BIRTH_DATE', 'CITY', 'PROVINCE', 'STREET', 'STREET_NUMBER', 'CITIZENSHIP', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  },

  're-richiesta-1': {
    contractType: 're-richiesta-1',
    templateName: 'RICHIESTA 1 - OTTENIMENTO CERTIFICAZIONE PROGETTO DA FONTI RINNOVABILI',
    templateVersion: '17-Oktober-2025',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>RICHIESTA 1 – OTTENIMENTO CERTIFICAZIONE PROGETTO DA FONTI RINNOVABILI</h4>
      </div>

      <div style="text-align: right; margin-bottom: 40px;">
        <p>Spett.le:</p>
        <p><strong>FAGRI DIGITAL SRL</strong><br>
        (Sistema di Certificazione)<br>
        Via Isonzo n. 38<br>
        00198 Roma</p>
      </div>

      <p><strong>Oggetto: Richiesta ottenimento della Certificazione di Conformità al Progetto da fonti rinnovabili anche ai sensi del Reg. UE 2024/3012 e succ. mod. o integr.</strong></p>

      <br>

      <p>{{GENDER_LA_IL}} sottoscritto <strong>{{REPRESENTATIVE_NAME}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong></p>
      <p>Il <strong>{{BIRTH_DATE}}</strong>, residente in <strong>{{CITY}}</strong></p>
      <p>Via/Piazza <strong>{{STREET}} {{STREET_NUMBER}}</strong> n° civico <strong>{{STREET_NUMBER}}</strong></p>
      <p>Recapito telefonico e indirizzo e-mail <strong>{{EMAIL}}</strong> in</p>
      <p>nome e per conto di (sé stesso o ente/associazione/comitato etc) <strong>{{COMPANY_NAME}}</strong></p>

      <br>

      <h3 style="text-align: center;">CHIEDE</h3>

      <br>

      <p>Di poter ottenere, previa istruttoria, la Certificazione di Conformità al Progetto di non immissione di CO2 in atmosfera da fonti rinnovabili ai sensi anche del Reg. UE 2024/3012 e successive modifiche o integrazioni al fine anche di poter ottenere successivamente dall'ODC (Organismo di Certificazione) la certificazione dei carbon credits derivanti da tale progetto.</p>

      <p>Dichiara sotto la propria responsabilità:</p>

      <ul>
        <li>di aver preso visione e di osservare lo standard EUFD2025-001 di FAGRI DIGITAL per la installazione di impianti di energia da fonti rinnovabili (energia eolica, energia solare, energia idroelettrica, energia da biomasse, energia geotermica, energia marina ed energia idrogeno) per la riduzione o eliminazione di CO2 (come da Allegato C del predetto standard).</li>
      </ul>

      <p style="font-style: italic; font-size: 11px;">Si informa che il trattamento dei dati personali avverrà ai soli fini istituzionali e normativi, così come previsto dal D. Lgs 196/2003 e successive mm e ii.</p>

      <br>
      <br>

      <p>Roma, lì <strong>{{CURRENT_DATE}}</strong></p>

      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>Il Richiedente</strong></p>
        <p>_______________________</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'CITY', 'STREET', 'STREET_NUMBER', 'EMAIL', 'COMPANY_NAME', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_1',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  },

  're-richiesta-2': {
    contractType: 're-richiesta-2',
    templateName: 'RICHIESTA 2 - OTTENIMENTO CERTIFICAZIONE CARBON CREDITS',
    templateVersion: '17-Oktober-2025',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>RICHIESTA 2 – OTTENIMENTO CERTIFICAZIONE CARBON CREDITS</h4>
      </div>

      <div style="text-align: right; margin-bottom: 40px;">
        <p>Spett.le:</p>
        <p><strong>Suolo e Salute</strong><br>
        (Organismo di Certificazione)<br>
        Via Cairoli n. 1<br>
        40121 Bologna (BO)</p>
      </div>

      <p><strong>Oggetto: Richiesta ottenimento della Certificazione dei Carbon Credits in Conformità al Progetto da fonti rinnovabili anche ai sensi del Reg. UE 2024/3012 e succ. mod. o integr.</strong></p>

      <br>

      <p>{{GENDER_LA_IL}} sottoscritto <strong>{{REPRESENTATIVE_NAME}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong></p>
      <p>Il <strong>{{BIRTH_DATE}}</strong>, residente in <strong>{{CITY}}</strong></p>
      <p>Via/Piazza <strong>{{STREET}}</strong> n° civico <strong>{{STREET_NUMBER}}</strong></p>
      <p>Recapito telefonico e indirizzo e-mail <strong>{{EMAIL}}</strong> in</p>
      <p>nome e per conto di (sé stesso o ente/associazione/comitato etc) <strong>{{COMPANY_NAME}}</strong></p>

      <br>

      <h3 style="text-align: center;">CHIEDE</h3>

      <br>

      <p>Di poter ottenere, previa istruttoria, la Certificazione dei Carbon Credits in Conformità al Progetto da fonti rinnovabili anche ai sensi del Reg. UE 2024/3012 e successive modifiche o integrazioni.</p>

      <p>Dichiara sotto la propria responsabilità:</p>

      <ul>
        <li>Di aver preso visione e di osservare lo standard EUFD2025-001 di FAGRI DIGITAL per l'installazione di impianti di energia da fonti rinnovabili (energia eolica, energia solare, energia idroelettrica, energia da biomasse, energia geotermica, energia marina ed energia idrogeno) per la riduzione o eliminazione di CO2 (come da Allegato C del predetto standard).</li>
      </ul>

      <p style="font-style: italic; font-size: 11px;">Si informa che il trattamento dei dati personali avverrà ai soli fini istituzionali e normativi, così come previsto dal D. Lgs 196/2003 e successive mm e ii.</p>

      <br>
      <br>

      <p>Roma, lì <strong>{{CURRENT_DATE}}</strong></p>

      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>Il Richiedente</strong></p>
        <p>_______________________</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'CITY', 'STREET', 'STREET_NUMBER', 'EMAIL', 'COMPANY_NAME', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_2',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  },

  're-richiesta-3': {
    contractType: 're-richiesta-3',
    templateName: 'RICHIESTA 3 - PUBBLICAZIONE CARBON CREDITS SU REGISTRO',
    templateVersion: '17-Oktober-2025',
    contentTemplate: `
      <div style="text-align: center; color: #999; margin-bottom: 30px;">
        <h4>RICHIESTA 3 – PUBBLICAZIONE CARBON CREDITS SU REGISTRO</h4>
      </div>

      <div style="text-align: right; margin-bottom: 40px;">
        <p>Spett.le:</p>
        <p><strong>FAGRI DIGITAL SRL</strong><br>
        (Sistema di Certificazione)<br>
        Via Isonzo n. 38<br>
        00198 Roma</p>
      </div>

      <p><strong>Oggetto: Richiesta pubblicazione carbon credits certificati e relativi allegati su Registro Pubblico come da REG. UE 2024/3012 e succ. modif. ed integraz.</strong></p>

      <br>

      <p>{{GENDER_LA_IL}} sottoscritto <strong>{{REPRESENTATIVE_NAME}}</strong> {{GENDER_NATO}} a <strong>{{BIRTH_PLACE}}</strong></p>
      <p>Il <strong>{{BIRTH_DATE}}</strong>, residente in <strong>{{CITY}}</strong></p>
      <p>Via/Piazza <strong>{{STREET}}</strong> n° civico <strong>{{STREET_NUMBER}}</strong></p>
      <p>Recapito telefonico e indirizzo e-mail <strong>{{EMAIL}}</strong> in</p>
      <p>nome e per conto di (sé stesso o ente/associazione/comitato etc) <strong>{{COMPANY_NAME}}</strong></p>

      <br>

      <h3 style="text-align: center;">CHIEDE</h3>

      <br>

      <p>Di poter pubblicare, previa istruttoria con esito positivo della certificazione dei carbon credits, i carbon credits certificati ed i relativi allegati sul vostro Registro Pubblico dei Carbon Credits come previsto dal Reg. UE 2024/3012 e successive modifiche o integrazioni ai fini della promozione e vendita a terzi.</p>

      <br>

      <p style="font-style: italic; font-size: 11px;">Si informa che il trattamento dei dati personali avverrà ai soli fini istituzionali e normativi, così come previsto dal D. Lgs 196/2003 e successive mm e ii.</p>

      <br>
      <br>

      <p>Roma, lì <strong>{{CURRENT_DATE}}</strong></p>

      <br>

      <div style="text-align: right; margin-top: 60px;">
        <p><strong>Il Richiedente</strong></p>
        <p>_______________________</p>
      </div>
    `,
    requiredFields: ['REPRESENTATIVE_NAME', 'BIRTH_PLACE', 'BIRTH_DATE', 'CITY', 'STREET', 'STREET_NUMBER', 'EMAIL', 'COMPANY_NAME', 'CURRENT_DATE'],
    isActive: true,
    phase: 'phase_3',
    projectType: 'renewable_energy',
    createdBy: 'SYSTEM'
  }
};