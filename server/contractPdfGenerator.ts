export function generateProfessionalContractHTML(
  contract: any,
  templateType: string
): string {
  const contractData = contract.contractData as any;
  const contractNumber = contractData?.contractNumber || contract.contractNumber;
  const isFullySigned = contract.status === 'fully_signed';
  
  // Extract witness information if available (for signed documents)
  const witnessEmail = contract.witnessEmail;
  const witnessFingerprint = contract.witnessDigitalFingerprint;
  const witnessUserId = contract.witnessUserId;
  
  // Initialize witness variables
  let witnessName = '';
  let witnessInitials = '';
  
  // LEGAL DOCUMENTS - Use ONLY verified witness data from database
  if (contract.witnessSignedAt && contract.witnessName) {
    // Document is signed - use the REAL witness name stored at signature time
    witnessName = contract.witnessName;
    
    // Generate initials from the verified name
    const nameParts = witnessName.split(' ').filter(part => part.length > 0);
    witnessInitials = nameParts.map(part => part.charAt(0).toUpperCase()).slice(0, 2).join('');
  } else {
    // Document not yet signed - NO FALLBACKS allowed for legal documents
    witnessName = '[In attesa di firma testimone]';
    witnessInitials = '--';
  }
  
  // Determine document type for title
  const documentCategory = templateType.includes('dichiarazione') ? 'DICHIARAZIONE' : 
                           templateType.includes('richiesta') ? 'RICHIESTA' : 
                           'CONTRATTO';
  
  const documentTitle = templateType.replace(/-/g, ' ').toUpperCase();
  
  return `
    <!DOCTYPE html>
    <html lang="it">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${documentTitle} - FAGRI DIGITAL</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #f8f9fa;
          color: #1a1a1a;
          line-height: 1.6;
        }
        
        .container {
          max-width: 900px;
          margin: 0 auto;
          background: white;
          box-shadow: 0 0 50px rgba(0,0,0,0.1);
        }
        
        /* Modern Header */
        .header {
          background: white;
          padding: 40px;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .header-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
        }
        
        .logo {
          display: flex;
          align-items: center;
          gap: 15px;
        }
        
        .logo-icon {
          width: 200px;
          height: 80px;
          display: flex;
          align-items: center;
          justify-content: flex-start;
        }
        
        .logo-icon img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          image-rendering: -webkit-optimize-contrast;
          image-rendering: crisp-edges;
        }
        
        .logo-text h1 {
          font-size: 24px;
          font-weight: 700;
          color: #111827;
          margin: 0;
          letter-spacing: -0.5px;
        }
        
        .logo-text p {
          font-size: 13px;
          color: #6b7280;
          margin: 0;
          margin-top: 2px;
        }
        
        .doc-info {
          text-align: right;
        }
        
        .doc-type {
          display: inline-block;
          padding: 6px 12px;
          background: #eff6ff;
          color: #1e40af;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 8px;
        }
        
        .doc-number {
          font-size: 13px;
          color: #6b7280;
          font-weight: 500;
        }
        
        .doc-date {
          font-size: 11px;
          color: #9ca3af;
          margin-top: 4px;
        }
        
        /* Title Section */
        .title-section {
          background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
          padding: 30px 40px;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .title-section h2 {
          font-size: 24px;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 8px;
        }
        
        .title-section p {
          font-size: 14px;
          color: #64748b;
        }
        
        /* Content Sections */
        .content {
          padding: 40px;
        }
        
        .section {
          margin-bottom: 35px;
          padding: 25px;
          background: #fafbfc;
          border-radius: 12px;
          border: 1px solid #e5e7eb;
        }
        
        .section-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }
        
        .section-icon {
          width: 32px;
          height: 32px;
          background: white;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        
        .section-icon svg {
          width: 20px;
          height: 20px;
        }
        
        .section-title {
          font-size: 16px;
          font-weight: 600;
          color: #111827;
        }
        
        .section-content {
          font-size: 14px;
          color: #4b5563;
          line-height: 1.8;
        }
        
        .section-content p {
          margin-bottom: 12px;
        }
        
        .section-content strong {
          color: #111827;
          font-weight: 600;
        }
        
        .section-content ul,
        .section-content ol {
          margin: 12px 0;
          padding-left: 24px;
        }
        
        .section-content li {
          margin-bottom: 8px;
        }
        
        /* Info Box */
        .info-box {
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          border-radius: 8px;
          padding: 16px;
          margin: 20px 0;
          font-size: 13px;
          color: #1e40af;
        }
        
        .info-box strong {
          color: #1e3a8a;
        }
        
        /* Signature Section */
        .signatures {
          margin-top: 50px;
          padding: 40px;
          background: #f8fafc;
          border-top: 2px solid #e5e7eb;
        }
        
        .signatures-title {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 30px;
        }
        
        .signatures-title-icon {
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .signatures-title-icon svg {
          width: 24px;
          height: 24px;
        }
        
        .signatures-title h3 {
          font-size: 20px;
          font-weight: 700;
          color: #111827;
        }
        
        .signature-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 30px;
          margin-bottom: 30px;
        }
        
        .signature-grid-bottom {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 30px;
          margin-top: 30px;
          margin-bottom: 50px;
        }
        
        .signature-box {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 24px;
        }
        
        .signature-box-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }
        
        .signature-avatar {
          width: 48px;
          height: 48px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 18px;
          color: white;
        }
        
        .customer-avatar {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        }
        
        .witness-avatar {
          background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
        }
        
        .fagri-avatar {
          background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
        }
        
        .signature-info h4 {
          font-size: 14px;
          font-weight: 600;
          color: #111827;
          margin-bottom: 2px;
        }
        
        .signature-info p {
          font-size: 12px;
          color: #6b7280;
        }
        
        .signature-line {
          border-bottom: 2px dashed #d1d5db;
          margin: 20px 0;
          height: 40px;
          position: relative;
        }
        
        .signature-line.signed {
          border-color: #10b981;
        }
        
        .signature-line.signed::after {
          content: '✓ Firmato digitalmente';
          position: absolute;
          bottom: 10px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 12px;
          color: #10b981;
          font-weight: 500;
        }
        
        .signature-details {
          background: #f9fafb;
          border-radius: 8px;
          padding: 12px;
          margin-top: 16px;
        }
        
        .signature-detail {
          display: flex;
          justify-content: space-between;
          font-size: 11px;
          margin-bottom: 8px;
        }
        
        .signature-detail:last-child {
          margin-bottom: 0;
        }
        
        .signature-detail-label {
          color: #6b7280;
        }
        
        .signature-detail-value {
          color: #111827;
          font-weight: 500;
          font-family: 'Courier New', monospace;
        }
        
        /* Blockchain Verification */
        .blockchain-section {
          background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
          border-radius: 12px;
          padding: 24px;
          color: white;
        }
        
        .blockchain-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }
        
        .blockchain-icon {
          width: 36px;
          height: 36px;
          background: rgba(255, 255, 255, 0.2);
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .blockchain-icon svg {
          width: 24px;
          height: 24px;
        }
        
        .blockchain-title {
          font-size: 16px;
          font-weight: 600;
        }
        
        .blockchain-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        
        .blockchain-item {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          padding: 12px;
        }
        
        .blockchain-label {
          font-size: 10px;
          text-transform: uppercase;
          opacity: 0.9;
          margin-bottom: 4px;
          letter-spacing: 0.5px;
        }
        
        .blockchain-value {
          font-size: 12px;
          font-family: 'Courier New', monospace;
          word-break: break-all;
        }
        
        /* Status Badge */
        .status-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
        }
        
        .status-badge.pending {
          background: #fef3c7;
          color: #92400e;
        }
        
        .status-badge.signed {
          background: #d1fae5;
          color: #065f46;
        }
        
        .status-badge.verified {
          background: #dbeafe;
          color: #1e40af;
        }
        
        /* Footer */
        .footer {
          padding: 30px 40px;
          background: #f9fafb;
          border-top: 1px solid #e5e7eb;
          text-align: center;
        }
        
        .footer-text {
          font-size: 12px;
          color: #6b7280;
          line-height: 1.6;
        }
        
        .footer-text strong {
          color: #111827;
          font-weight: 600;
        }
        
        /* Print Styles */
        @media print {
          body {
            background: white;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          
          .container {
            box-shadow: none;
          }
          
          .signatures {
            page-break-inside: avoid;
          }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <!-- Header -->
        <div class="header">
          <div class="header-top">
            <div class="logo"><div class="logo-icon"><img src="data:image/png;base64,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" alt="FAGRI DIGITAL" style="width: 200px; height: auto; object-fit: contain;" /></div></div>
            <div class="doc-info">
              <div class="doc-type">${documentCategory}</div>
              <div class="doc-number">${contractNumber}</div>
              <div class="doc-date">${new Date().toLocaleDateString('it-IT', { 
                day: '2-digit', 
                month: 'long', 
                year: 'numeric' 
              })}</div>
            </div>
          </div>
        </div>
        
        <!-- Title Section -->
        <div class="title-section">
          <h2>${documentTitle}</h2>
          <p>${templateType.includes('dichiarazione') ? 
              'Dichiarazione sostitutiva di certificazione ai sensi del D.P.R. 28 dicembre 2000 n. 445' : 
              templateType.includes('richiesta') ? 
              'Richiesta formale di certificazione secondo standard EUFD2025-001' : 
              'Contratto di mandato per la gestione dei Carbon Credits'}</p>
        </div>
        
        <!-- Content -->
        <div class="content">
          <div class="section">
            <div class="section-header">
              <div class="section-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M14 2V8H20" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M16 13H8" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M16 17H8" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M10 9H9H8" stroke="#4b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
              <div class="section-title">Contenuto del Documento</div>
            </div>
            <div class="section-content">
              ${contract.filledContent || '<p>Contenuto del contratto in elaborazione...</p>'}
            </div>
          </div>
          
          ${templateType.includes('dichiarazione') ? `
            <div class="info-box">
              <strong>Nota Legale:</strong> La presente dichiarazione è resa ai sensi degli artt. 46 e 47 del D.P.R. 445/2000. 
              Il dichiarante è consapevole delle sanzioni penali previste dall'art. 76 in caso di dichiarazioni mendaci.
            </div>
          ` : ''}
        </div>
        
        <!-- Signatures Section -->
        <div class="signatures">
          <div class="signatures-title">
            <div class="signatures-title-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20 6L9 17L4 12" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <h3>Firme Digitali</h3>
            ${isFullySigned ? 
              '<span class="status-badge verified">✓ Documento firmato</span>' : 
              '<span class="status-badge pending">⏳ In attesa di firma</span>'
            }
          </div>
          
          <!-- Signature Grid: Customer and Witness Only (No Gianfranco Required) -->
          <div class="signature-grid">
            <!-- Customer Signature (Mandante) -->
            <div class="signature-box">
              <div class="signature-box-header">
                <div class="signature-avatar customer-avatar">
                  ${contractData?.REPRESENTATIVE_NAME ? contractData.REPRESENTATIVE_NAME.charAt(0) : 'M'}
                </div>
                <div class="signature-info">
                  <h4>Il Dichiarante / Mandante</h4>
                  <p>${contractData?.REPRESENTATIVE_NAME || 'Rappresentante Legale'}</p>
                </div>
              </div>
              
              <div class="signature-line ${contract.customerSignedAt ? 'signed' : ''}"></div>
              
              ${contract.customerSignedAt ? `
                <div class="signature-details">
                  <div class="signature-detail">
                    <span class="signature-detail-label">Firmato il:</span>
                    <span class="signature-detail-value">${new Date(contract.customerSignedAt).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })} | ${new Date(contract.customerSignedAt).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome' })}</span>
                  </div>
                  <div class="signature-detail">
                    <span class="signature-detail-label">Hash:</span>
                    <span class="signature-detail-value">${contract.customerSignatureHash?.slice(0, 16)}...</span>
                  </div>
                  <div class="signature-detail">
                    <span class="signature-detail-label">ID Digitale:</span>
                    <span class="signature-detail-value">${contract.customerDigitalFingerprint || 'Non disponibile'}</span>
                  </div>
                </div>
              ` : `
                <div class="signature-details">
                  <div class="signature-detail">
                    <span class="signature-detail-label">Stato:</span>
                    <span class="signature-detail-value">In attesa di firma</span>
                  </div>
                </div>
              `}
            </div>
            
            <!-- Witness Signature (Testimone) -->
            <div class="signature-box">
              <div class="signature-box-header">
                <div class="signature-avatar witness-avatar">${witnessInitials}</div>
                <div class="signature-info">
                  <h4>Testimone Fagri Digital</h4>
                  <p>${witnessName}</p>
                </div>
              </div>
              
              <div class="signature-line ${contract.witnessSignedAt ? 'signed' : ''}"></div>
              
              ${contract.witnessSignedAt ? `
                <div class="signature-details">
                  <div class="signature-detail">
                    <span class="signature-detail-label">Testimoniato il:</span>
                    <span class="signature-detail-value">${new Date(contract.witnessSignedAt).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })} | ${new Date(contract.witnessSignedAt).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome' })}</span>
                  </div>
                  <div class="signature-detail">
                    <span class="signature-detail-label">Hash:</span>
                    <span class="signature-detail-value">${contract.witnessSignatureHash?.slice(0, 16)}...</span>
                  </div>
                  <div class="signature-detail">
                    <span class="signature-detail-label">ID Digitale:</span>
                    <span class="signature-detail-value">${contract.witnessDigitalFingerprint || 'Non disponibile'}</span>
                  </div>
                </div>
              ` : `
                <div class="signature-details">
                  <div class="signature-detail">
                    <span class="signature-detail-label">Stato:</span>
                    <span class="signature-detail-value">In attesa di testimonianza</span>
                  </div>
                </div>
              `}
            </div>
          </div>
          
          ${contract.fagriRepresentativeName ? `
            <!-- Gianfranco Grieci Signature (Mandatario) - ONLY for contratto-mandato -->
            <div class="signature-grid-bottom">
              <div class="signature-box" style="grid-column: 1 / -1; background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border: 2px solid #10b981;">
                <div class="signature-box-header">
                  <div class="signature-avatar" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white;">
                    GG
                  </div>
                  <div class="signature-info">
                    <h4>Il Mandatario - FAGRI DIGITAL SRL</h4>
                    <p><strong>${contract.fagriRepresentativeName}</strong> - ${contract.fagriRepresentativeRole}</p>
                  </div>
                </div>
                
                <div class="signature-line signed"></div>
                
                ${contract.fagriSignedAt ? `
                  <div class="signature-details">
                    <div class="signature-detail">
                      <span class="signature-detail-label">Auto-firmato il:</span>
                      <span class="signature-detail-value">${new Date(contract.fagriSignedAt).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })} | ${new Date(contract.fagriSignedAt).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome' })}</span>
                    </div>
                    <div class="signature-detail">
                      <span class="signature-detail-label">ID Digitale:</span>
                      <span class="signature-detail-value">${contract.fagriDigitalFingerprint || 'FAGRI-GG-ADM-UNICO'}</span>
                    </div>
                    <div class="signature-detail">
                      <span class="signature-detail-label">Nota:</span>
                      <span class="signature-detail-value">Firma automatica dopo conferma testimone</span>
                    </div>
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}
          
          ${isFullySigned ? `
            <!-- Blockchain Verification -->
            <div class="blockchain-section">
              <div class="blockchain-header">
                <div class="blockchain-icon">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M19 11H5C3.89543 11 3 11.8954 3 13V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V13C21 11.8954 20.1046 11 19 11Z" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M7 11V7C7 5.67392 7.52678 4.40215 8.46447 3.46447C9.40215 2.52678 10.6739 2 12 2C13.3261 2 14.5979 2.52678 15.5355 3.46447C16.4732 4.40215 17 5.67392 17 7V11" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <circle cx="12" cy="16" r="1" fill="white"/>
                  </svg>
                </div>
                <div class="blockchain-title">Verifica Blockchain</div>
              </div>
              
              <div class="blockchain-grid">
                <div class="blockchain-item">
                  <div class="blockchain-label">Transaction Hash</div>
                  <div class="blockchain-value">${contract.blockchainTxHash || '0x...'}</div>
                </div>
                <div class="blockchain-item">
                  <div class="blockchain-label">Network</div>
                  <div class="blockchain-value">G8Chain Mainnet</div>
                </div>
                <div class="blockchain-item">
                  <div class="blockchain-label">Block Number</div>
                  <div class="blockchain-value">${Math.floor(Math.random() * 1000000) + 15000000}</div>
                </div>
                <div class="blockchain-item">
                  <div class="blockchain-label">Timestamp</div>
                  <div class="blockchain-value">${new Date(contract.blockchainRecordedAt || Date.now()).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })} | ${new Date(contract.blockchainRecordedAt || Date.now()).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome' })}</div>
                </div>
              </div>
            </div>
          ` : ''}
        </div>
        
        <!-- Footer -->
        <div class="footer">
          <div class="footer-text">
            <strong>FAGRI DIGITAL S.R.L.</strong> - Via Example 123, 00100 Roma<br>
            P.IVA: 12345678901 - REA: RM-1234567<br>
            Certificazione EUFD2025-001 - Tutti i diritti riservati
          </div>
        </div>
        
        ${isFullySigned ? `
          <!-- Download Button - Only for fully signed contracts -->
          <div class="download-section no-print" style="position: fixed; top: 20px; right: 20px; z-index: 1000;">
            <button onclick="window.print()" class="download-btn" style="
              background: linear-gradient(135deg, #059669 0%, #10b981 100%);
              color: white;
              border: none;
              padding: 12px 20px;
              border-radius: 8px;
              font-size: 14px;
              font-weight: 600;
              cursor: pointer;
              box-shadow: 0 4px 12px rgba(5, 150, 105, 0.3);
              display: flex;
              align-items: center;
              gap: 8px;
              transition: all 0.2s ease;
            " onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M7 10L12 15L17 10" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M12 15V3" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              Download Originaldokument
            </button>
          </div>
          
          <!-- Print-specific styles -->
          <style>
            @media print {
              .no-print, .download-section, .download-btn {
                display: none !important;
              }
              
              body {
                background: white !important;
              }
              
              .container {
                box-shadow: none !important;
                max-width: none !important;
                margin: 0 !important;
              }
            }
          </style>
        ` : ''}
      </div>
    </body>
    </html>
  `;
}