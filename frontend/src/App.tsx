import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/common/ProtectedRoute";
import { AppShell } from "./components/layout/AppShell";
import { AuthProvider } from "./context/AuthContext";
import { ConceptTestingPage } from "./pages/ConceptTestingPage";
import { CreateProjectPage } from "./pages/CreateProjectPage";
import { DashboardOverviewPage } from "./pages/DashboardOverviewPage";
import { InterviewWorkspacePage } from "./pages/InterviewWorkspacePage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { MultiAgentSimulationPage } from "./pages/MultiAgentSimulationPage";
import { PersonaDetailsPage } from "./pages/PersonaDetailsPage";
import { PersonasPage } from "./pages/PersonasPage";
import { ProjectDetailsPage } from "./pages/ProjectDetailsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ResearchAnalysisPage } from "./pages/ResearchAnalysisPage";
import { ResearchAnalyticsPage } from "./pages/ResearchAnalyticsPage";
import { ResearchHistoryPage } from "./pages/ResearchHistoryPage";
import { ResearchReportsPage } from "./pages/ResearchReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { WorkspaceStatusPage } from "./pages/WorkspaceStatusPage";
import { apiRequest } from "./services/api";
import type { HealthResponse } from "./types/system";

export function App() {
  const [aiModeLabel, setAiModeLabel] = useState("AI Simulation");

  useEffect(() => {
    apiRequest<HealthResponse>("/health")
      .then((res) => {
        setAiModeLabel(
          res.is_demo_ai_mode ? "Demo Simulation Mode" : `Live AI (${res.ai_mode})`
        );
      })
      .catch(() => {
        setAiModeLabel("Backend Disconnected");
      });
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell aiModeLabel={aiModeLabel}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/status" element={<WorkspaceStatusPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects"
              element={
                <ProtectedRoute>
                  <ProjectsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/new"
              element={
                <ProtectedRoute>
                  <CreateProjectPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId"
              element={
                <ProtectedRoute>
                  <ProjectDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId/personas"
              element={
                <ProtectedRoute>
                  <PersonasPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/personas"
              element={
                <ProtectedRoute>
                  <PersonasPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/personas/:personaId"
              element={
                <ProtectedRoute>
                  <PersonaDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/interviews"
              element={
                <ProtectedRoute>
                  <InterviewWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/interviews/:interviewId"
              element={
                <ProtectedRoute>
                  <InterviewWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId/interviews"
              element={
                <ProtectedRoute>
                  <InterviewWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/simulations"
              element={
                <ProtectedRoute>
                  <MultiAgentSimulationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId/simulations"
              element={
                <ProtectedRoute>
                  <MultiAgentSimulationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/concept-tests"
              element={
                <ProtectedRoute>
                  <ConceptTestingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId/concept-tests"
              element={
                <ProtectedRoute>
                  <ConceptTestingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analyses"
              element={
                <ProtectedRoute>
                  <ResearchAnalysisPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId/analyses"
              element={
                <ProtectedRoute>
                  <ResearchAnalysisPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <ResearchAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId/analytics"
              element={
                <ProtectedRoute>
                  <ResearchAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <ResearchReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:projectId/reports"
              element={
                <ProtectedRoute>
                  <ResearchReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/history"
              element={
                <ProtectedRoute>
                  <ResearchHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
