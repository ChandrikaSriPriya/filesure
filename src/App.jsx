import { useCallback } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { DEFAULT_SECTION_ID, NAV_ITEMS } from './data/navigation.js';
import { useCompanyData } from './hooks/useCompanyData.js';
import { ForgotPassword } from './pages/ForgotPassword.jsx';
import { SignIn } from './pages/SignIn.jsx';
import { SignUp } from './pages/SignUp.jsx';
import { VerifyOtp } from './pages/VerifyOtp.jsx';
import { SECTION_COMPONENTS } from './sections/index.js';

const VALID_SECTION_IDS = new Set(NAV_ITEMS.map((item) => item.id));

/**
 * Authenticated workspace shell.
 * Mounts only after Firebase confirms authentication, so logging out cleanly
 * unmounts the dashboard and clears all auth-dependent company data state.
 */
function DashboardShell({ sectionId }) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const {
    rawDataset,
    rawJsonText,
    downloadOriginal,
    companyData,
    data,
    inspection,
    dataQuality,
    financialAnalysis,
    isLoading,
    error,
    isEmpty,
    retry,
  } = useCompanyData();

  const activeSection = VALID_SECTION_IDS.has(sectionId)
    ? sectionId
    : DEFAULT_SECTION_ID;

  const handleSelectSection = useCallback(
    (nextSectionId) => {
      if (!VALID_SECTION_IDS.has(nextSectionId)) return;
      navigate(`/${nextSectionId}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    await signOut();
    navigate('/signin', { replace: true });
  }, [signOut, navigate]);

  const dataStatus = isLoading
    ? 'loading'
    : error
      ? 'error'
      : isEmpty
        ? 'empty'
        : 'ready';

  const ActiveSection =
    SECTION_COMPONENTS[activeSection] ?? SECTION_COMPONENTS[DEFAULT_SECTION_ID];

  return (
    <Layout
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      onLogout={handleLogout}
      dataStatus={dataStatus}
    >
      <ActiveSection
        data={data}
        companyData={companyData}
        inspection={inspection}
        dataQuality={dataQuality}
        financialAnalysis={financialAnalysis}
        rawDataset={rawDataset}
        rawJsonText={rawJsonText}
        onDownloadOriginal={downloadOriginal}
        onSelectSection={handleSelectSection}
        isLoading={isLoading}
        error={error}
        isEmpty={isEmpty}
        onRetry={retry}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public authentication routes */}
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/verify-otp" element={<VerifyOtp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Protected CompanyStory application routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Navigate to={`/${DEFAULT_SECTION_ID}`} replace />
          </ProtectedRoute>
        }
      />

      {NAV_ITEMS.map((item) => (
        <Route
          key={item.id}
          path={`/${item.id}`}
          element={
            <ProtectedRoute>
              <DashboardShell sectionId={item.id} />
            </ProtectedRoute>
          }
        />
      ))}

      {/* Catch-all: unauthenticated users redirect to Sign In via ProtectedRoute */}
      <Route
        path="*"
        element={
          <ProtectedRoute>
            <Navigate to={`/${DEFAULT_SECTION_ID}`} replace />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
