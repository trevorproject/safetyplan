import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { WelcomePage } from './pages/WelcomePage';
import { ResourcesPage } from './pages/ResourcesPage';
import { WizardPage } from './pages/WizardPage';
import { CompletedPlanPage } from './pages/CompletedPlanPage';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { AccessibilityWidget } from './components/accessibility/AccessibilityWidget';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { RegionProvider } from './context/RegionContext';
import { SiteConfigProvider } from './context/SiteConfigContext';

// The admin page (and Firebase Authentication with it) is only downloaded when someone opens /admin.
const AdminPage = lazy(() => import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })));

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
        <RegionProvider>
        <SiteConfigProvider>
        <AccessibilityProvider>
          <Routes>
            <Route path="/" element={<WelcomePage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/wizard" element={<WizardPage />} />
            <Route path="/plan" element={<CompletedPlanPage />} />
            <Route
              path="/admin"
              element={
                <Suspense fallback={null}>
                  <AdminPage />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <AccessibilityWidget />
        </AccessibilityProvider>
        </SiteConfigProvider>
        </RegionProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
