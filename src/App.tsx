import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { UserRole } from './types';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './lib/firebase';

const Login = React.lazy(() => import('./pages/Auth/Login'));
const RegisterCompany = React.lazy(() => import('./pages/Auth/RegisterCompany'));
const RegisterCustomer = React.lazy(() => import('./pages/Auth/RegisterCustomer'));
const ForgotPassword = React.lazy(() => import('./pages/Auth/ForgotPassword'));
const AdminDashboard = React.lazy(() => import('./pages/Admin/Dashboard'));
const MasterLayout = React.lazy(() => import('./components/Layouts/MasterLayout'));
const CompanyDashboard = React.lazy(() => import('./pages/Company/Dashboard'));
const CompanyLayout = React.lazy(() => import('./components/Layouts/CompanyLayout'));
const PublicBooking = React.lazy(() => import('./pages/Public/Booking'));
const AdminCompanies = React.lazy(() => import('./pages/Admin/Companies'));
const AdminSettings = React.lazy(() => import('./pages/Admin/Settings'));
const AdminPlans = React.lazy(() => import('./pages/Admin/Plans'));
const AdminTemplates = React.lazy(() => import('./pages/Admin/Templates'));
const AdminAuditLogs = React.lazy(() => import('./pages/Admin/AuditLogs'));
const AdminUsers = React.lazy(() => import('./pages/Admin/Users'));
const AdminPasswordUpdate = React.lazy(() => import('./pages/Admin/PasswordUpdate'));
const CompanyServices = React.lazy(() => import('./pages/Company/Services'));
const CompanyEmployees = React.lazy(() => import('./pages/Company/Employees'));
const CompanySchedule = React.lazy(() => import('./pages/Company/Schedule'));
const CompanyReports = React.lazy(() => import('./pages/Company/Reports'));
const CompanySettings = React.lazy(() => import('./pages/Company/Settings'));
const CompanyCustomers = React.lazy(() => import('./pages/Company/Customers'));
const CompanyUnits = React.lazy(() => import('./pages/Company/Units'));
const CompanyDailySheet = React.lazy(() => import('./pages/Company/DailySheet'));
const CompanyManualBooking = React.lazy(() => import('./pages/Company/ManualBooking'));
const CompanyDocuments = React.lazy(() => import('./pages/Company/Documents'));
const CompanyBilling = React.lazy(() => import('./pages/Company/Billing'));
const CompanyNotifications = React.lazy(() => import('./pages/Company/Notifications'));
const CustomerDashboard = React.lazy(() => import('./pages/Customer/Dashboard'));
const BlockedCompany = React.lazy(() => import('./pages/Blocked'));

function RouteFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
    </div>
  );
}

function ProtectedRoute({ children, allowedRoles, checkSubscription }: { children: React.ReactNode, allowedRoles?: UserRole[], checkSubscription?: boolean }) {
  const { user, profile, loading } = useAuth();
  const [company, setCompany] = React.useState<any>(null);
  const [companyLoading, setCompanyLoading] = React.useState(checkSubscription || false);

  React.useEffect(() => {
    async function checkSub() {
      if (checkSubscription && profile?.companyId) {
        const snap = await getDoc(doc(db, 'companies', profile.companyId));
        if (snap.exists()) {
          setCompany(snap.data());
        }
        setCompanyLoading(false);
      } else {
        setCompanyLoading(false);
      }
    }
    checkSub();
  }, [checkSubscription, profile?.companyId]);

  if (loading || companyLoading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
    </div>
  );

  if (!user) return <Navigate to="/login" />;
  if (!profile) return <Navigate to="/login" />;

  if (checkSubscription && company) {
    const isTrialExpired = company.status === 'TRIAL' && company.trialEndsAt && company.trialEndsAt.toDate() < new Date();
    const isBlocked = company.status === 'BLOCKED' || company.status === 'EXPIRED';
    
    if ((isTrialExpired || isBlocked) && window.location.pathname !== '/blocked') {
      return <Navigate to="/blocked" />;
    }
  }

  if (profile.firstLogin === true && !['/admin/security', '/security', '/blocked'].includes(window.location.pathname)) {
    return <Navigate to={profile.role === UserRole.MASTER_ADMIN ? "/admin/security" : "/security"} />;
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to="/" />;
  }

  return <>{children}</>;
}

function RoleHome() {
  const { profile } = useAuth();
  
  if (!profile) return <Navigate to="/login" />;
  
  if (profile.role === UserRole.MASTER_ADMIN) return <Navigate to="/admin" />;
  if (profile.role === UserRole.COMPANY_OWNER) return <Navigate to="/dashboard" />;
  if (profile.role === UserRole.CUSTOMER) return <Navigate to="/planner" />;
  
  return <Navigate to="/dashboard" />;
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<RegisterCompany />} />
            <Route path="/register-customer" element={<RegisterCustomer />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/book/:companySlug" element={<PublicBooking />} />
            <Route path="/booking/:slug" element={<PublicBooking />} />
            <Route path="/blocked" element={<BlockedCompany />} />
            
            {/* Role Redirection */}
            <Route path="/" element={<ProtectedRoute><RoleHome /></ProtectedRoute>} />

            {/* Master Admin Panel */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={[UserRole.MASTER_ADMIN]}>
                <MasterLayout />
              </ProtectedRoute>
            }>
              <Route index element={<AdminDashboard />} />
              <Route path="companies" element={<AdminCompanies />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="plans" element={<AdminPlans />} />
              <Route path="templates" element={<AdminTemplates />} />
              <Route path="logs" element={<AdminAuditLogs />} />
              <Route path="security" element={<AdminPasswordUpdate />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>

            {/* Company Owner Panel */}
            <Route path="/dashboard" element={
              <ProtectedRoute allowedRoles={[UserRole.COMPANY_OWNER, UserRole.EMPLOYEE]} checkSubscription>
                <CompanyLayout />
              </ProtectedRoute>
            }>
              <Route index element={<CompanyDashboard />} />
              <Route path="services" element={<CompanyServices />} />
              <Route path="employees" element={<CompanyEmployees />} />
              <Route path="schedule" element={<CompanySchedule />} />
              <Route path="daily" element={<CompanyDailySheet />} />
              <Route path="units" element={<CompanyUnits />} />
              <Route path="reports" element={<CompanyReports />} />
              <Route path="manual-booking" element={<CompanyManualBooking />} />
              <Route path="customers" element={<CompanyCustomers />} />
              <Route path="documents" element={<CompanyDocuments />} />
              <Route path="billing" element={<CompanyBilling />} />
              <Route path="notifications" element={<CompanyNotifications />} />
              <Route path="settings" element={<CompanySettings />} />
            </Route>

            {/* Customer Panel */}
            <Route path="/planner" element={
              <ProtectedRoute allowedRoles={[UserRole.CUSTOMER]}>
                <CustomerDashboard />
              </ProtectedRoute>
            } />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </Suspense>
      </Router>
    </AuthProvider>
  );
}
