import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { RankingPage } from './pages/RankingPage';
import { TeamProfilePage } from './pages/TeamProfilePage';
import { TournamentsPage } from './pages/TournamentsPage';
import { TournamentDetailPage } from './pages/TournamentDetailPage';
import { CommunityPage } from './pages/CommunityPage';
import { AuthPage } from './pages/AuthPage';
import { CompleteTeamPage } from './pages/CompleteTeamPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminPage } from './pages/admin/AdminPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="ranking" element={<RankingPage />} />
            <Route path="ranking/:slug" element={<TeamProfilePage />} />
            <Route path="torneos" element={<TournamentsPage />} />
            <Route path="torneos/:slug" element={<TournamentDetailPage />} />
            <Route path="comunidad" element={<CommunityPage />} />
            <Route path="ingresar" element={<AuthPage />} />
            <Route path="completar-equipo" element={<CompleteTeamPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route
            path="admin"
            element={
              <ProtectedRoute adminOnly>
                <AdminPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
