import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './AuthProvider';
import { ThemeProvider } from './ThemeProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './Layout';
import { LoginPage } from './pages/LoginPage';
import { BoardPage } from './pages/BoardPage';
import { ListPage } from './pages/ListPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { CompanyPage } from './pages/CompanyPage';
import { ApplicationPage } from './pages/ApplicationPage';
import { JobBoardsPage } from './pages/JobBoardsPage';
import { JobBoardPage } from './pages/JobBoardPage';
import { ResourcesLayout } from './pages/ResourcesLayout';
import { ResourceInterviewPage } from './pages/ResourceInterviewPage';
import { ResourceInterviewsPage } from './pages/ResourceInterviewsPage';
import { ResourceNotePage } from './pages/ResourceNotePage';
import { ResourceNotesPage } from './pages/ResourceNotesPage';
import { ResumesPage } from './pages/ResumesPage';
import { SankeyPage } from './pages/SankeyPage';
import { HeatmapPage } from './pages/HeatmapPage';
import { SwimlanePage } from './pages/SwimlanePage';
import { DistributionPage } from './pages/DistributionPage';
import { CalendarPage } from './pages/CalendarPage';
import { EventPage } from './pages/EventPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<Layout />}>
                <Route path="/applications/board" element={<BoardPage />} />
                <Route path="/applications/list" element={<ListPage />} />
                <Route path="/applications/:id" element={<ApplicationPage />} />
                <Route path="/analytics/sankey" element={<SankeyPage />} />
                <Route path="/analytics/heatmap" element={<HeatmapPage />} />
                <Route path="/analytics/timeline" element={<SwimlanePage />} />
                <Route path="/analytics/distribution" element={<DistributionPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/events/:id" element={<EventPage />} />
                <Route path="/companies" element={<CompaniesPage />} />
                <Route path="/companies/:id" element={<CompanyPage />} />
                <Route element={<ResourcesLayout />}>
                  <Route path="/resources" element={<Navigate to="/job-boards" replace />} />
                  <Route path="/resources/resumes" element={<ResumesPage />} />
                  <Route path="/resources/interviews" element={<ResourceInterviewsPage />} />
                  <Route path="/resources/interviews/:id" element={<ResourceInterviewPage />} />
                  <Route path="/resources/notes" element={<ResourceNotesPage />} />
                  <Route path="/resources/notes/:id" element={<ResourceNotePage />} />
                  <Route path="/job-boards" element={<JobBoardsPage />} />
                  <Route path="/job-boards/:id" element={<JobBoardPage />} />
                </Route>
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/" element={<Navigate to="/applications/list" replace />} />
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
