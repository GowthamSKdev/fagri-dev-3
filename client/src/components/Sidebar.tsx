import { 
  BarChart3, 
  Users, 
  UserCog,
  UserPlus,
  Building, 
  MapPin, 
  Sprout, 
  Zap, 
  FolderOpen,
  MessageSquare,
  CheckSquare,
  Building2,
  Activity,
  Shield,
  Clock,
  BookOpen,
  ClipboardCheck,
  ListChecks,
  Search,
  FileCheck,
  PieChart,
  FileText,
  Receipt
} from "lucide-react";
import { useLocation, Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import wheatFieldImage from '/wheat-closeup.jpg';


interface SidebarItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}

// Allowlist: Only these accounts can see team project overview
const TEAM_PROJECT_VIEWER_EMAILS = [
  'alpha@alphag8.com',
  'fagridigital@gmail.com',
  'info@liberagricoltori.it'
];

// Role-based sidebar configuration
const getSidebarSections = (userRole: string, userEmail?: string) => {
  if (userRole === 'admin') {
    // ADMIN-ONLY Navigation - no access to employee workspaces!
    return [
      {
        title: 'adminControl',
        items: [
          { href: '/admin-dashboard', icon: Shield, label: 'adminDashboard' },
          // NEW: Separated Account Management
          { href: '/admin/employees', icon: Users, label: 'employeeAccounts' },
          { href: '/admin/customer-accounts', icon: Building2, label: 'customerAccounts' },
          { href: '/pending-payment', icon: Building, label: 'pendingPayment' },
          { href: '/inactive-companies', icon: MapPin, label: 'inactiveCompanies' },
          { href: '/blocked-companies', icon: Shield, label: 'blockedCompanies' },
        ] as SidebarItem[]
      },
    ];
  }

  if (userRole === 'company_owner') {
    return [
      {
        title: 'myWorkspace',
        items: [
          { href: '/', icon: Building2, label: 'companyInformation' },
        ] as SidebarItem[]
      },
    ];
  }

  // CERTIFICATION DIRECTOR - Master Control (different navigation than manager/inspector)
  if (userRole === 'certification_director') {
    return [
      {
        title: 'masterControl',
        items: [
          { href: '/', icon: ClipboardCheck, label: 'dashboard' },
          { href: '/director/managers', icon: UserCog, label: 'managers' },
          { href: '/director/inspectors', icon: Users, label: 'inspectors' },
          { href: '/director/accounts/new', icon: UserPlus, label: 'newAccount' },
          { href: '/transfer-project', icon: Clock, label: 'transferProject' },
        ] as SidebarItem[]
      },
      {
        title: 'analytics',
        items: [
          { href: '/inspector-reports', icon: PieChart, label: 'reports' },
          { href: '/my-activities', icon: Activity, label: 'myActivities' },
        ] as SidebarItem[]
      },
    ];
  }

  // CERTIFICATION MANAGER - Master/Coordinator Account (NO personal assignments)
  if (userRole === 'certification_manager') {
    return [
      {
        title: 'masterControl',
        items: [
          { href: '/', icon: ClipboardCheck, label: 'dashboard' },
          { href: '/certification-team', icon: Users, label: 'team' },
          { href: '/all-projects', icon: FolderOpen, label: 'allProjects' },
        ] as SidebarItem[]
      },
      {
        title: 'communication',
        items: [
          { href: '/my-communication', icon: MessageSquare, label: 'myCommunication' },
        ] as SidebarItem[]
      },
      {
        title: 'analytics',
        items: [
          { href: '/inspector-reports', icon: PieChart, label: 'reports' },
          { href: '/my-activities', icon: Activity, label: 'myActivities' },
        ] as SidebarItem[]
      },
    ];
  }

  // CERTIFICATION INSPECTOR & OFFICER & TEAM - Personal workspace with assignments
  if (userRole === 'certification_officer' || userRole === 'certification' || userRole === 'certification_inspector' || userRole === 'certification_team') {
    return [
      {
        title: 'myWorkspace',
        items: [
          { href: '/', icon: ClipboardCheck, label: 'dashboard' },
          { href: '/my-assignments', icon: ListChecks, label: 'myAssignments' },
        ] as SidebarItem[]
      },
      {
        title: 'team',
        items: [
          { href: '/my-manager', icon: UserCog, label: 'myTeamManager' },
          { href: '/my-team', icon: Users, label: 'team' },
        ] as SidebarItem[]
      },
      {
        title: 'communication',
        items: [
          { href: '/my-communication', icon: MessageSquare, label: 'myCommunication' },
        ] as SidebarItem[]
      },
      {
        title: 'activity',
        items: [
          { href: '/my-activities', icon: Activity, label: 'myActivities' },
        ] as SidebarItem[]
      },
    ];
  }
  
  // Default for Fagri team employees - LIMITED TO OWN WORK ONLY
  const baseWorkspaceItems = [
    { href: '/my-companies', icon: FolderOpen, label: 'myCompanies' }, // ALL companies overview
    { href: '/new-registrations', icon: Building, label: 'newRegistrations' },
    { href: '/blockchain-certified', icon: Shield, label: 'blockchainCertified' },
    // ❌ REMOVED: pendingPayment - ADMIN-ONLY FUNCTIONALITY  
  ];

  // Team Manager can also see employee accounts
  if (userRole === 'team_manager') {
    baseWorkspaceItems.push({ href: '/employee-accounts', icon: Users, label: 'employeeAccounts' });
  }

  // 🔒 SECURITY: Team project overview for team_manager, certification_director, or specific accounts
  const canViewTeamProjects = 
    TEAM_PROJECT_VIEWER_EMAILS.includes(userEmail?.toLowerCase() || '') || 
    userRole === 'certification_director' ||
    userRole === 'team_manager';

  if (canViewTeamProjects) {
    baseWorkspaceItems.push(
      { href: '/team-carbon-farming', icon: Sprout, label: 'teamCarbonFarming' },
      { href: '/team-renewable-energy', icon: Zap, label: 'teamRenewableEnergy' }
    );
  }

  // Build sections array
  const sections = [
    {
      title: 'myWorkspace',
      items: baseWorkspaceItems as SidebarItem[]
    },
    {
      title: 'communication',
      items: [
        { href: '/my-communication', icon: MessageSquare, label: 'myCommunication' },
      ] as SidebarItem[]
    },
    {
      title: 'activity',
      items: [
        { href: '/my-activities', icon: Activity, label: 'myActivities' },
      ] as SidebarItem[]
    },
  ];

  // 🏦 ALPHA INVOICING SYSTEM - Add invoicing section for Alpha account
  if (userEmail?.toLowerCase() === 'alpha@alphag8.com') {
    sections.push({
      title: 'invoiceManagement',
      items: [
        { href: '/tecbooking/dashboard', icon: Receipt, label: 'invoiceDashboard' },
        { href: '/tecbooking/invoices', icon: FileText, label: 'allInvoices' },
      ] as SidebarItem[]
    });
  }

  return sections;
};

export function Sidebar() {
  const [location] = useLocation();
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  
  const sidebarSections = getSidebarSections(user?.role || '', user?.email);
  




  return (
    <aside className="w-64 min-w-64 h-full bg-white shadow-sm border-r border-slate-200 overflow-y-auto flex flex-col">
      <div className="p-6 flex-1">
        <div className="space-y-6">
          {sidebarSections.map((section) => (
            <div key={section.title}>
              <h3 className="text-xs font-semibold text-banking-secondary uppercase tracking-wide mb-3">
                {t(section.title)}
              </h3>
              <div className="space-y-2">
                {section.items.map((item) => {
                  const isActive = location === item.href;
                  const Icon = item.icon;

                  
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors text-left",
                        isActive
                          ? "bg-fagri-50 text-fagri-600"
                          : "text-banking-secondary hover:bg-slate-50 hover:text-banking-text"
                      )}
                    >
                      <Icon className="mr-3 h-4 w-4" />
                      {t(item.label)}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Bottom Section with Properly Sized Image */}
      <div className="mt-auto">
        <div className="relative h-48 overflow-hidden">
          <img 
            src={wheatFieldImage} 
            alt="Sustainable Agriculture" 
            className="w-64 h-48 object-cover object-center"
            style={{
              filter: 'sepia(0.3) saturate(1.2) brightness(1.1) contrast(1.1)',
              objectPosition: 'center 20%'
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-white" />
          
          {/* Centered Text with Subtle Background */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center px-6 py-3 bg-white/80 backdrop-blur-sm shadow-lg" style={{ borderRadius: '0px' }}>
              <div className="text-lg font-semibold mb-1 text-slate-800">
                {t('language') === 'it' ? 'Agricoltura Sostenibile' : 'Sustainable Agriculture'}
              </div>
              <div className="text-sm text-slate-600 leading-relaxed">
                {t('language') === 'it' 
                  ? 'Coltivando il futuro verde'
                  : 'Cultivating the green future'
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
