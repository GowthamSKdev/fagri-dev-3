import { useState, useEffect } from 'react';

type Language = 'en' | 'it';

interface Translations {
  [key: string]: {
    en: string;
    it: string;
  };
}

const translations: Translations = {
  email: {
    en: 'Email',
    it: 'Email'
  },
  password: {
    en: 'Password',
    it: 'Password'
  },
  login: {
    en: 'Login',
    it: 'Accedi'
  },
  loggingIn: {
    en: 'Logging in...',
    it: 'Accesso in corso...'
  },
  employeeLogin: {
    en: 'Employee Login',
    it: 'Accesso Dipendenti'
  },
  activateAccount: {
    en: 'Activate Account',
    it: 'Attiva Account'
  },
  needActivation: {
    en: 'Need to activate your account?',
    it: 'Hai bisogno di attivare il tuo account?'
  },
  enterpriseAuthSystem: {
    en: 'FAGRI DIGITAL CO2 ECOSYSTEM SECURITY ACCESS',
    it: 'FAGRI DIGITAL CO2 ECOSISTEMA ACCESSO SICURO'
  },
  platformTitle: {
    en: 'CO2 Platform',
    it: 'Piattaforma CO2'
  },
  platformSubtitle: {
    en: 'Access the platform to manage CO2 certification projects',
    it: 'Accedi alla piattaforma per gestire progetti di certificazione CO2'
  },
  loginToPlatform: {
    en: 'Access Platform',
    it: 'Accedi alla Piattaforma'
  },
  // Company Details Status Labels
  certificationStatus: {
    en: 'Certification Status',
    it: 'Stato Certificazione'
  },
  blockchainCertified: {
    en: 'Blockchain Certified',
    it: 'Certificato Blockchain'
  },
  readyForConfirmation: {
    en: 'Ready for Confirmation',
    it: 'Pronto per Conferma'
  },
  assetsCompleted: {
    en: 'Assets Completed',
    it: 'Asset Completati'
  },
  registrationConfirmed: {
    en: 'Registration Confirmed',
    it: 'Registrazione Confermata'
  },
  inProgress: {
    en: 'In Progress',
    it: 'In Corso'
  },
  // Progress Labels
  registration: {
    en: 'Registration',
    it: 'Registrazione'
  },
  company: {
    en: 'Company',
    it: 'Azienda'
  },
  banking: {
    en: 'Banking',
    it: 'Dati Bancari'
  },
  assets: {
    en: 'Assets',
    it: 'Asset'
  },
  mitigation: {
    en: 'Mitigation',
    it: 'Mitigazione'
  },
  // Additional translations for progress bar
  eufdCompliant: {
    en: 'EUFD2025-001 Compliant',
    it: 'EUFD2025-001 Conforme'
  },
  completionProcess: {
    en: 'COMPLETION PROCESS',
    it: 'PROCESSO DI COMPLETAMENTO'
  },
  certificationStatusTitle: {
    en: 'CERTIFICATION STATUS',
    it: 'STATO CERTIFICAZIONE'
  },
  // Header Dropdown Translations
  myProfile: {
    en: 'My Profile',
    it: 'Il Mio Profilo'
  },
  signOut: {
    en: 'Sign Out',
    it: 'Esci'
  },
  fagriDigitalEurope: {
    en: 'FAGRI DIGITAL • Europe',
    it: 'FAGRI DIGITAL • Europa'
  },
  complianceStatus: {
    en: 'EUFD2025-001 Compliance Status',
    it: 'Stato di Conformità EUFD2025-001'
  },
  beniTerreni: {
    en: 'Assets & Land',
    it: 'Beni e Terreni'
  },
  // Admin Dashboard Translations
  pendingPaymentConfirmations: {
    en: 'Pending Payment Confirmations',
    it: 'Conferme Pagamento in Attesa'
  },
  projectsWithReceipts: {
    en: 'Projects with Receipts',
    it: 'Progetti con Ricevute'
  },
  loadingPendingPayments: {
    en: 'Loading pending payments...',
    it: 'Caricamento pagamenti in attesa...'
  },
  noPendingPayments: {
    en: 'No Pending Payments!',
    it: 'Nessun Pagamento in Attesa!'
  },
  allProjectsConfirmed: {
    en: 'All projects with receipts have been confirmed',
    it: 'Tutti i progetti con ricevute sono stati confermati'
  },
  intelligentProjectSearch: {
    en: 'Intelligent Project Search',
    it: 'Ricerca Intelligente Progetti'
  },
  searchCompanyVatProject: {
    en: 'Search by Company, VAT, or Project ID...',
    it: 'Cerca per Azienda, P.IVA o ID Progetto...'
  },
  resultsFor: {
    en: 'results for',
    it: 'risultati per'
  },
  clear: {
    en: 'Clear',
    it: 'Cancella'
  },
  show: {
    en: 'Show',
    it: 'Mostra'
  },
  projects: {
    en: 'Projects',
    it: 'Progetti'
  },
  page: {
    en: 'Page',
    it: 'Pagina'
  },
  of: {
    en: 'of',
    it: 'di'
  },
  uploaded: {
    en: 'Uploaded',
    it: 'Caricato'
  },
  confirmPayment: {
    en: 'Confirm Payment',
    it: 'Conferma Pagamento'
  },
  confirmPaymentActivateCertificate: {
    en: 'Confirm payment for this project and activate Conformity Certificate?',
    it: 'Confermare il pagamento per questo progetto e attivare il Certificato di Conformità?'
  },
  successful: {
    en: 'Successful!',
    it: 'Successo!'
  },
  paymentConfirmedCertificateActivated: {
    en: 'Payment confirmed and Certificate activated',
    it: 'Pagamento confermato e Certificato attivato'
  },
  error: {
    en: 'Error',
    it: 'Errore'
  },
  couldNotConfirmPayment: {
    en: 'Could not confirm payment',
    it: 'Impossibile confermare il pagamento'
  },
  // Table Headers
  firma: {
    en: 'Company',
    it: 'Firma'
  },
  piva: {
    en: 'VAT',
    it: 'P.IVA'
  },
  projekt: {
    en: 'Project',
    it: 'Progetto'
  },
  quittung: {
    en: 'Receipt',
    it: 'Ricevuta'
  },
  betrag: {
    en: 'Amount',
    it: 'Importo'
  },
  aktionen: {
    en: 'Actions',
    it: 'Azioni'
  },
  showing: {
    en: 'Showing',
    it: 'Mostra'
  },
  to: {
    en: 'to',
    it: 'a'
  },
  details: {
    en: 'Details',
    it: 'Dettagli'
  },
  backToDashboard: {
    en: 'Back to Dashboard',
    it: 'Torna al Dashboard'
  },
  employeeManagement: {
    en: 'Employee Management',
    it: 'Gestione Dipendenti'
  },
  employeeAccounts: {
    en: 'Employee Accounts',
    it: 'Account Dipendenti'
  },
  customerAccounts: {
    en: 'Customer Accounts',
    it: 'Account Clienti'
  },
  pendingConfirmations: {
    en: 'Pending Confirmations',
    it: 'Conferme in Attesa'
  },
  adminDashboard: {
    en: 'Admin Dashboard',
    it: 'Dashboard Amministratore'
  },
  adminDashboardSubtitle: {
    en: 'Platform administration and management',
    it: 'Amministrazione e gestione piattaforma'
  },
  totalCompanies: {
    en: 'Total Companies',
    it: 'Aziende Totali'
  },
  activeEmployees: {
    en: 'Active Employees',
    it: 'Dipendenti Attivi'
  },
  companyManagement: {
    en: 'Company Management',
    it: 'Gestione Aziende'
  },
  companyControl: {
    en: 'Company Control',
    it: 'Controllo Aziende'
  },
  superSearch: {
    en: 'Super Search',
    it: 'Ricerca Avanzata'
  },
  intelligentSearch: {
    en: 'Intelligent Search',
    it: 'Ricerca Intelligente'
  },
  advancedSearch: {
    en: 'Advanced Search',
    it: 'Ricerca Avanzata'
  },
  waitingForConfirmApproval: {
    en: 'Waiting for Confirm/Approval',
    it: 'In Attesa di Conferma/Approvazione'
  },
  confirmApproval: {
    en: 'Confirm/Approval',
    it: 'Conferma/Approvazione'
  },
  activeCompaniesCount: {
    en: 'Active Companies Count',
    it: 'Conteggio Aziende Attive'
  },
  confirmedAndActive: {
    en: 'Confirmed and Active',
    it: 'Confermate e Attive'
  },
  allRegisteredCompanies: {
    en: 'All registered companies',
    it: 'Tutte le aziende registrate'
  },
  activeFagriEmployees: {
    en: 'Active Fagri employees',
    it: 'Dipendenti Fagri attivi'
  },
  waitingAdminApproval: {
    en: 'Waiting for admin approval',
    it: 'In attesa di approvazione admin'
  },
  pendingPaymentProjects: {
    en: 'Pending Payment Projects',
    it: 'Progetti in Attesa di Pagamento'
  },
  waitingPaymentConfirmation: {
    en: 'Projects awaiting payment confirmation',
    it: 'Progetti in attesa di conferma pagamento'
  },
  inviteNewEmployee: {
    en: 'Invite New Employee',
    it: 'Invita Nuovo Dipendente'
  },
  conformityCertificates: {
    en: 'Conformity Certificates',
    it: 'Certificati di Conformità'
  },
  // Invoice/Payment specific translations
  paymentSummary: {
    en: 'PAYMENT SUMMARY',
    it: 'RIEPILOGO DI PAGAMENTO'
  },
  billTo: {
    en: 'BILL TO:',
    it: 'DA FATTURARE A:'
  },
  description: {
    en: 'Description',
    it: 'Descrizione'
  },
  qty: {
    en: 'Qty',
    it: 'Q.tà'
  },
  price: {
    en: 'Price',
    it: 'Prezzo'
  },
  total: {
    en: 'Total',
    it: 'Totale'
  },
  blockchainSetup: {
    en: 'Blockchain Setup & Digital ID',
    it: 'Setup Blockchain & ID Digitale'
  },
  blockchainUsage: {
    en: 'Blockchain Usage (12 months)',
    it: 'Utilizzo Blockchain (12 mesi)'
  },
  subtotal: {
    en: 'Subtotal:',
    it: 'Imponibile:'
  },
  vatLabel: {
    en: 'VAT (22%):',
    it: 'IVA (22%):'
  },
  grandTotal: {
    en: 'GRAND TOTAL:',
    it: 'TOTALE GENERALE:'
  },
  fagriMembersGift: {
    en: 'FAGRI MEMBERS GIFT - Free blockchain first year',
    it: 'REGALO MEMBRI FAGRI - Blockchain gratuito primo anno'
  },
  paymentInstructions: {
    en: 'PAYMENT INSTRUCTIONS',
    it: 'ISTRUZIONI DI PAGAMENTO'
  },
  beneficiary: {
    en: 'Beneficiary:',
    it: 'Beneficiario:'
  },
  bank: {
    en: 'Bank:',
    it: 'Banca:'
  },
  reference: {
    en: 'Reference:',
    it: 'Causale:'
  },
  printInvoicePdf: {
    en: 'PRINT INVOICE PDF',
    it: 'STAMPA FATTURA PDF'
  },
  backToCompany: {
    en: 'Back to Company',
    it: 'Torna alla Società'
  },
  invoice: {
    en: 'Invoice',
    it: 'Fattura'
  },
  receipts: {
    en: 'Receipts',
    it: 'Ricevute'
  },
  pdfGeneratedSuccessfully: {
    en: 'PDF generated successfully!',
    it: 'PDF generato con successo!'
  },
  environmentalCompensation: {
    en: 'Environmental Compensation',
    it: 'Compensazione Ambientale'
  },
  paymentReceiptManagement: {
    en: 'Payment Receipt Management',
    it: 'Gestione Ricevute di Pagamento'
  },
  success: {
    en: 'Success',
    it: 'Successo'
  },
  receiptUploadedSuccessfully: {
    en: 'Receipt uploaded successfully',
    it: 'Ricevuta caricata con successo'
  }
};

// Global language state  
let globalLanguage: Language = 'it'; // Default to Italian
let listeners: (() => void)[] = [];

// Initialize from localStorage - Use same key as LanguageContext
if (typeof window !== 'undefined') {
  const saved = localStorage.getItem('language') as Language;
  if (saved && (saved === 'en' || saved === 'it')) {
    globalLanguage = saved;
  } else {
    // Default to Italian for consistency  
    globalLanguage = 'it';
  }
}

export function useLanguage() {
  const [currentLanguage, setCurrentLanguage] = useState<Language>(globalLanguage);

  useEffect(() => {
    // Add listener
    const listener = () => setCurrentLanguage(globalLanguage);
    listeners.push(listener);
    
    // Cleanup
    return () => {
      listeners = listeners.filter(l => l !== listener);
    };
  }, []);

  const switchLanguage = (lang: Language) => {
    globalLanguage = lang;
    localStorage.setItem('language', lang); // Use same key as LanguageContext
    
    // Notify all components
    listeners.forEach(listener => listener());
  };

  const t = (key: string): string => {
    return translations[key]?.[globalLanguage] || key;
  };

  return {
    currentLanguage: globalLanguage,
    switchLanguage,
    t
  };
}