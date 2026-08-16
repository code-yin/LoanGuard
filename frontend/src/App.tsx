import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout, AuthLayout, PhoneFrame } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { ComparePage } from './pages/ComparePage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { RulesPage } from './pages/RulesPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { AppProvider } from './state/AppContext';
import { AuthProvider, GuestOnly, RequireAuth } from './state/AuthContext';
import { SettingsProvider } from './state/SettingsContext';

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PhoneFrame />}>
              <Route path="/privacy" element={<LegalPage docId="privacy" />} />
              <Route path="/terms" element={<LegalPage docId="terms" />} />
              <Route element={<GuestOnly />}>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>
              </Route>
              <Route element={<RequireAuth />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/workspace" element={<WorkspacePage />} />
                  <Route path="/compare" element={<ComparePage />} />
                  <Route path="/rules" element={<RulesPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/me" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AppProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}
