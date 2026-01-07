import { Switch, Route, useLocation, Redirect } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CarbonFarmingProvider } from "@/contexts/CarbonFarmingContext";
import { useAuth } from "@/hooks/useAuth";
import { useAutoLogout } from "@/hooks/useAutoLogout";

// CORE PAGES - PRODUCTION ESSENTIALS
import Login from "@/pages/Login";
import TeamMemberDashboard from "@/pages/TeamMemberDashboard";
import AdminDashboard from "@/pages/AdminDashboard";
import EmployeeAccountsPage from "@/pages/EmployeeAccountsPage";
import CustomerAccountsPage from "@/pages/CustomerAccountsPage";

// COMPANY OWNER PAGES
import CompanyOwnerRegister from "@/pages/CompanyOwnerRegister";
import CompanyOwnerActivate from "@/pages/CompanyOwnerActivate";

// LAZY LOADING: Heavy Components
import { lazy, Suspense } from "react";
const CompanyDetails = lazy(() => import("@/pages/CompanyDetails"));
const CompanyCertificate = lazy(() => import("@/pages/CompanyCertificate"));
const RenewableEnergyProjectDetails = lazy(() => import("@/pages/RenewableEnergyProjectDetails"));
const CarbonFarmingProjectDetails = lazy(() => import("@/pages/CarbonFarmingProjectDetails"));
const ProjectInvoice = lazy(() => import("@/pages/ProjectInvoice"));
const TeamCarbonFarmingProjects = lazy(() => import("@/pages/TeamCarbonFarmingProjects"));
const TeamRenewableEnergyProjects = lazy(() => import("@/pages/TeamRenewableEnergyProjects"));

// TEAM MEMBER PAGES
import EmployeeAccounts from "@/pages/EmployeeAccounts";
import MyProfile from "@/pages/MyProfileNew";
import { MyCompanies } from "@/pages/MyCompanies";
import { NewRegistrations } from "@/pages/NewRegistrations";
import { BlockchainCertified } from "@/pages/BlockchainCertified";
import MyProjects from "@/pages/MyProjects";
import { MyCommunication } from "@/pages/MyCommunication";
import { ToDoList } from "@/pages/ToDoList";
import { MitigationAssessment } from "@/pages/MitigationAssessment";
import MyActivities from "@/pages/MyActivities";
import RenewableEnergyProjectCreate from "@/pages/RenewableEnergyProjectCreate";
import CarbonFarmingProjectCreate from "@/pages/CarbonFarmingProjectCreate";
import CarbonFarmingImportSetup from "@/pages/CarbonFarmingImportSetup";
import SimpleCarbonFarmingImport from "@/pages/SimpleCarbonFarmingImport";
import ParcelEntryMockup from "@/pages/ParcelEntryMockup";
import ParcelWizardMockup from "@/pages/ParcelWizardMockup";

// INSPECTOR PAGES
import InspectorDashboard from "@/pages/InspectorDashboard";
import MyAssignments from "@/pages/MyAssignments";
import AuditQueue from "@/pages/AuditQueue";
import CompletedAudits from "@/pages/CompletedAudits";
import InspectorReports from "@/pages/InspectorReports";
import InspectorMyManager from "@/pages/InspectorMyManager";
import InspectorMyTeam from "@/pages/InspectorMyTeam";
import InspectorRegionalDashboard from "@/pages/InspectorRegionalDashboard";
import CertificationAuditDashboard from "@/pages/CertificationAuditDashboard";

// DIRECTOR PAGES
import DirectorManagers from "@/pages/DirectorManagers";
import DirectorManagerDetail from "@/pages/DirectorManagerDetail";
import DirectorInspectors from "@/pages/DirectorInspectors";
import DirectorCreateAccount from "@/pages/DirectorCreateAccount";
import DirectorInspectorProjects from "@/pages/DirectorInspectorProjects";
import TeamManagement from "@/pages/TeamManagement";
import PersonalSheet from "@/pages/PersonalSheet";


// ALPHA INVOICING PAGES
import AlphaInvoiceDashboard from "@/pages/AlphaInvoiceDashboard";
import AlphaInvoiceList from "@/pages/AlphaInvoiceList";
import CreateInvoicePage from "@/pages/CreateInvoicePage";
import AlphaInvoiceDetail from "@/pages/AlphaInvoiceDetail";

import NotFound from "@/pages/not-found";

// Company Owner Router Component - READ-ONLY access to all company data
function CompanyOwnerRouter({ user }: { user: any }) {
  const [location, setLocation] = useLocation();

  // Only redirect to company page when on root path
  useEffect(() => {
    if (user?.companyId && location === '/') {
      setLocation(`/companies/${user.companyId}`);
    }
  }, [user?.companyId, location, setLocation]);

  return (
    <Switch>
      {/* Company Details - Main Dashboard */}
      <Route path="/companies/:id">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <CompanyDetails />
        </Suspense>
      </Route>

      {/* Company Certificate */}
      <Route path="/companies/:id/certificate">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <CompanyCertificate />
        </Suspense>
      </Route>

      {/* Renewable Energy Project Details - Multiple URL patterns */}
      <Route path="/renewable-energy-projects/:id">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <RenewableEnergyProjectDetails />
        </Suspense>
      </Route>
      <Route path="/companies/:companyId/renewable-energy/:projectId">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <RenewableEnergyProjectDetails />
        </Suspense>
      </Route>
      <Route path="/companies/:companyId/renewable-energy-projects/:projectId">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <RenewableEnergyProjectDetails />
        </Suspense>
      </Route>

      {/* Carbon Farming Project Details - Multiple URL patterns */}
      <Route path="/carbon-farming-project/:id">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <CarbonFarmingProjectDetails />
        </Suspense>
      </Route>
      <Route path="/carbon-farming-projects/:id">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <CarbonFarmingProjectDetails />
        </Suspense>
      </Route>
      <Route path="/companies/:companyId/carbon-farming-projects/:projectId">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <CarbonFarmingProjectDetails />
        </Suspense>
      </Route>

      {/* Project Invoice */}
      <Route path="/project-invoice/:projectId">
        <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
          <ProjectInvoice />
        </Suspense>
      </Route>

      {/* Certification Workspace - shared with certification staff */}
      <Route path="/certification/:projectId" component={CertificationAuditDashboard} />

      {/* User Profile */}
      <Route path="/my-profile" component={MyProfile} />

      {/* Fallback - redirect to company page or show not found */}
      <Route>
        {user?.companyId ? (
          <div className="flex items-center justify-center min-h-screen">
            <div className="text-center">
              <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600">Weiterleitung...</p>
            </div>
          </div>
        ) : (
          <NotFound />
        )}
      </Route>
    </Switch>
  );
}

function Router() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [location, setLocation] = useLocation();

  // 🔒 AUTO-LOGOUT: Security feature - logout after 15 minutes of inactivity
  useAutoLogout();

  // Set page title
  useEffect(() => {
    if (!document.title.includes('Invoice') && !document.title.includes('Fattura')) {
      document.title = "Fagri Digital - CO2 Certification Platform";
    }
  }, []);

  // Loading screen
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-emerald-600 font-medium">Lade Fagri Digital...</p>
        </div>
      </div>
    );
  }

  // Not authenticated - show login
  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/company-owner/register" component={CompanyOwnerRegister} />
        <Route path="/activate/:token" component={CompanyOwnerActivate} />
        <Route component={Login} />
      </Switch>
    );
  }

  // ADMIN ROUTING
  if (user?.role === 'admin') {
    return (
      <Switch>
        {/* UX MOCKUPS - Design Previews */}
        <Route path="/mockup/parcel-wizard" component={ParcelWizardMockup} />
        <Route path="/mockup/parcel-entry" component={ParcelEntryMockup} />
        
        {/* Root route for admin - redirect to admin-dashboard */}
        <Route path="/">
          <Redirect to="/admin-dashboard" />
        </Route>
        
        <Route path="/admin-dashboard" component={AdminDashboard} />
        <Route path="/admin-employees" component={AdminDashboard} />
        
        {/* Redirect inspector routes to admin dashboard for admin users */}
        <Route path="/inspector-dashboard">
          <Redirect to="/admin-dashboard" />
        </Route>
        <Route path="/inspector">
          <Redirect to="/admin-dashboard" />
        </Route>
        
        {/* NEW: Separated Account Management Pages */}
        <Route path="/admin/employees" component={EmployeeAccountsPage} />
        <Route path="/admin/customer-accounts" component={CustomerAccountsPage} />
        
        <Route path="/pending-payment" component={AdminDashboard} />
        <Route path="/inactive-companies" component={AdminDashboard} />
        <Route path="/blocked-companies" component={AdminDashboard} />
        
        <Route path="/companies/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:id/certificate">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyCertificate />
          </Suspense>
        </Route>

        {/* Project Routes - both patterns supported */}
        {/* IMPORTANT: /new routes MUST come before /:projectId to avoid matching "new" as projectId */}
        <Route path="/companies/:companyId/renewable-energy/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectCreate />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/renewable-energy/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectCreate />
          </Suspense>
        </Route>
        <Route path="/renewable-energy-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>

        <Route path="/carbon-farming-project/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/carbon-farming-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectCreate />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/carbon-farming-projects/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectCreate />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>

        <Route path="/project-invoice/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <ProjectInvoice />
          </Suspense>
        </Route>

        {/* Certification Workspace */}
        <Route path="/certification/:projectId" component={CertificationAuditDashboard} />

        {/* Admin can view employee companies */}
        <Route path="/my-companies" component={MyCompanies} />

        {/* Fallback: Redirect any unknown path to admin-dashboard */}
        <Route>
          <Redirect to="/admin-dashboard" />
        </Route>
      </Switch>
    );
  }

  // COMPANY OWNER ROUTING - Direct to company page
  if (user?.role === 'company_owner') {
    return (
      <CompanyOwnerRouter user={user} />
    );
  }

  // CERTIFICATION DIRECTOR ROUTING - Global Master Control (Full Platform Access)
  if (user?.role === 'certification_director') {
    return (
      <Switch>
        <Route path="/" component={InspectorDashboard} />
        <Route path="/inspector" component={InspectorDashboard} />
        <Route path="/inspector-dashboard" component={InspectorDashboard} />
        
        {/* Director-specific routes */}
        <Route path="/director/team" component={TeamManagement} />
        <Route path="/director/team/:id" component={PersonalSheet} />
        <Route path="/director/managers" component={DirectorManagers} />
        <Route path="/director/managers/:managerId" component={DirectorManagerDetail} />
        <Route path="/director/inspectors" component={DirectorInspectors} />
        <Route path="/director/inspectors/:inspectorId/projects" component={DirectorInspectorProjects} />
        <Route path="/director/accounts/new" component={DirectorCreateAccount} />
        <Route path="/certification-team" component={InspectorMyTeam} />
        
        <Route path="/all-projects" component={MyProjects} />
        <Route path="/admin" component={MyProjects} />
        <Route path="/transfer-project" component={InspectorDashboard} />
        <Route path="/inspector-reports" component={InspectorReports} />
        
        {/* Director can view ALL companies and projects */}
        <Route path="/companies/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:id/certificate">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyCertificate />
          </Suspense>
        </Route>

        {/* Project Routes - All patterns */}
        <Route path="/renewable-energy-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>

        <Route path="/carbon-farming-project/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/carbon-farming-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>

        {/* Project Invoice */}
        <Route path="/project-invoice/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <ProjectInvoice />
          </Suspense>
        </Route>

        {/* Certification Workspace */}
        <Route path="/certification/:projectId" component={CertificationAuditDashboard} />

        {/* Communication */}
        <Route path="/my-communication" component={MyCommunication} />
        <Route path="/my-profile" component={MyProfile} />
        
        {/* Activities */}
        <Route path="/my-activities" component={MyActivities} />

        {/* Fallback to dashboard */}
        <Route component={InspectorDashboard} />
      </Switch>
    );
  }

  // CERTIFICATION MANAGER ROUTING - Regional Coordinator (Team Manager)
  if (user?.role === 'certification_manager') {
    return (
      <Switch>
        <Route path="/" component={InspectorDashboard} />
        <Route path="/inspector" component={InspectorDashboard} />
        <Route path="/inspector-dashboard" component={InspectorDashboard} />
        <Route path="/my-assignments" component={MyAssignments} />
        <Route path="/audit-queue" component={AuditQueue} />
        <Route path="/completed-audits" component={CompletedAudits} />
        <Route path="/inspector-reports" component={InspectorReports} />
        <Route path="/certification-team" component={InspectorMyTeam} />
        
        {/* Manager can view all companies and projects */}
        <Route path="/companies/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:id/certificate">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyCertificate />
          </Suspense>
        </Route>

        {/* Project Routes - All patterns */}
        <Route path="/renewable-energy-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>

        <Route path="/carbon-farming-project/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/carbon-farming-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>

        {/* Project Invoice */}
        <Route path="/project-invoice/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <ProjectInvoice />
          </Suspense>
        </Route>

        {/* Certification Workspace */}
        <Route path="/certification/:projectId" component={CertificationAuditDashboard} />

        {/* Communication */}
        <Route path="/my-communication" component={MyCommunication} />
        <Route path="/my-profile" component={MyProfile} />
        
        {/* Activities */}
        <Route path="/my-activities" component={MyActivities} />

        {/* Fallback to dashboard */}
        <Route component={InspectorDashboard} />
      </Switch>
    );
  }

  // CERTIFICATION TEAM ROUTING - Generic Team Member (Managers/Inspectors awaiting assignment)
  if (user?.role === 'certification_team') {
    return (
      <Switch>
        <Route path="/" component={MyAssignments} />
        <Route path="/my-assignments" component={MyAssignments} />
        <Route path="/my-profile" component={MyProfile} />
        <Route path="/my-activities" component={MyActivities} />
        <Route path="/my-manager" component={InspectorMyManager} />
        <Route path="/my-team" component={InspectorMyTeam} />
        
        {/* Certification Audit Dashboard - both routes */}
        <Route path="/certification/audit/:projectId" component={CertificationAuditDashboard} />
        <Route path="/certification/:projectId" component={CertificationAuditDashboard} />
        
        {/* Fallback */}
        <Route component={MyAssignments} />
      </Switch>
    );
  }

  // CERTIFICATION INSPECTOR ROUTING - Project-Level Inspector (Assigned Projects Only)
  if (user?.role === 'certification_inspector') {
    return (
      <Switch>
        <Route path="/" component={InspectorRegionalDashboard} />
        <Route path="/inspector" component={InspectorRegionalDashboard} />
        <Route path="/inspector-dashboard" component={InspectorRegionalDashboard} />
        <Route path="/my-assignments" component={MyAssignments} />
        <Route path="/audit-queue" component={AuditQueue} />
        <Route path="/completed-audits" component={CompletedAudits} />
        <Route path="/inspector-reports" component={InspectorReports} />
        
        {/* Certification Audit Dashboard - both routes */}
        <Route path="/certification/audit/:projectId" component={CertificationAuditDashboard} />
        <Route path="/certification/:projectId" component={CertificationAuditDashboard} />
        
        {/* Team - Manager and Colleagues */}
        <Route path="/my-manager" component={InspectorMyManager} />
        <Route path="/my-team" component={InspectorMyTeam} />
        <Route path="/director/managers/:managerId" component={DirectorManagerDetail} />
        
        {/* Inspector can only view assigned companies and projects */}
        <Route path="/companies/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyDetails />
          </Suspense>
        </Route>

        {/* Project Routes - Assigned Projects Only */}
        <Route path="/renewable-energy-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>

        <Route path="/carbon-farming-project/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/carbon-farming-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>

        {/* Communication */}
        <Route path="/my-communication" component={MyCommunication} />
        <Route path="/my-profile" component={MyProfile} />
        
        {/* Activities */}
        <Route path="/my-activities" component={MyActivities} />

        {/* Fallback to assignments */}
        <Route component={MyAssignments} />
      </Switch>
    );
  }

  // CERTIFICATION OFFICER ROUTING - Inspector Dashboard
  if (user?.role === 'certification_officer' || user?.role === 'certification') {
    return (
      <Switch>
        <Route path="/inspector-dashboard" component={InspectorDashboard} />
        <Route path="/inspector" component={InspectorDashboard} />
        <Route path="/" component={InspectorDashboard} />
        
        {/* Inspector can view all companies and projects */}
        <Route path="/companies/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:id/certificate">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyCertificate />
          </Suspense>
        </Route>

        {/* Project Routes */}
        <Route path="/renewable-energy-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>

        <Route path="/carbon-farming-project/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/carbon-farming-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>

        {/* Communication */}
        <Route path="/my-communication" component={MyCommunication} />
        <Route path="/my-profile" component={MyProfile} />

        <Route component={InspectorDashboard} />
      </Switch>
    );
  }

  // TEAM MEMBER ROUTING (includes all employee roles + team_manager)
  if (user?.role === 'team' || user?.role === 'team_manager') {
    return (
      <Switch>
        <Route path="/" component={TeamMemberDashboard} />
        <Route path="/dashboard" component={TeamMemberDashboard} />
        <Route path="/employee-accounts" component={EmployeeAccounts} />
        <Route path="/my-profile" component={MyProfile} />
        <Route path="/my-companies-all" component={TeamMemberDashboard} />
        <Route path="/my-companies" component={MyCompanies} />
        <Route path="/new-registrations" component={NewRegistrations} />
        <Route path="/blockchain-certified" component={BlockchainCertified} />
        <Route path="/my-projects" component={MyProjects} />
        <Route path="/my-communication" component={MyCommunication} />
        <Route path="/todo-list" component={ToDoList} />
        <Route path="/todo" component={ToDoList} />
        <Route path="/mitigation-assessment" component={MitigationAssessment} />
        <Route path="/my-activities" component={MyActivities} />
        
        {/* Alpha Invoicing System - Only for alpha@alphag8.com */}
        <Route path="/tecbooking/dashboard" component={AlphaInvoiceDashboard} />
        <Route path="/tecbooking/invoices" component={AlphaInvoiceList} />
        <Route path="/tecbooking/invoices/create" component={CreateInvoicePage} />
        <Route path="/tecbooking/invoices/:id" component={AlphaInvoiceDetail} />
        <Route path="/team-carbon-farming">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <TeamCarbonFarmingProjects />
          </Suspense>
        </Route>
        <Route path="/team-renewable-energy">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <TeamRenewableEnergyProjects />
          </Suspense>
        </Route>
        <Route path="/renewable-energy-project-create" component={RenewableEnergyProjectCreate} />
        <Route path="/carbon-farming-project-create" component={CarbonFarmingProjectCreate} />
        <Route path="/carbon-farming-import-setup" component={CarbonFarmingImportSetup} />
        <Route path="/carbon-farming-simple-import/:projectId" component={SimpleCarbonFarmingImport} />

        <Route path="/companies/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:id/certificate">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CompanyCertificate />
          </Suspense>
        </Route>

        {/* Project Routes - both patterns supported */}
        {/* IMPORTANT: /new routes MUST come before /:projectId to avoid matching "new" as projectId */}
        <Route path="/companies/:companyId/renewable-energy/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectCreate />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/renewable-energy/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectCreate />
          </Suspense>
        </Route>
        <Route path="/renewable-energy-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/renewable-energy-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/renewable-energy/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <RenewableEnergyProjectDetails />
          </Suspense>
        </Route>

        <Route path="/carbon-farming-project/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/carbon-farming-projects/:id">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectCreate />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/carbon-farming-projects/new">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectCreate />
          </Suspense>
        </Route>
        <Route path="/companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>
        <Route path="/replit-dev-companies/:companyId/carbon-farming-projects/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <CarbonFarmingProjectDetails />
          </Suspense>
        </Route>

        <Route path="/project-invoice/:projectId">
          <Suspense fallback={<div className="flex items-center justify-center h-64">Loading...</div>}>
            <ProjectInvoice />
          </Suspense>
        </Route>

        {/* Certification Workspace */}
        <Route path="/certification/:projectId" component={CertificationAuditDashboard} />

        <Route component={NotFound} />
      </Switch>
    );
  }

  // DEFAULT: Redirect to login
  return <Login />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <CarbonFarmingProvider>
          <TooltipProvider>
            <Router />
            <Toaster />
          </TooltipProvider>
        </CarbonFarmingProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;