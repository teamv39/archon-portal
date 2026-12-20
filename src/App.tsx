import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { AuthProvider } from "@/context/AuthContext"
import { ProtectedRoute } from "@/components/auth/ProtectedRoute"
import { AppShell } from "@/components/layout/AppShell"
import { LoginPage } from "@/pages/LoginPage"
import { ServicesPage } from "@/pages/ServicePage"
import { ServicePassportPage } from "@/pages/ServicePassportPage"
import { InboxPage } from "@/pages/InboxPage"
import { ArchitecturePage } from "@/pages/ArchitecturePage"
import { ConnectRepositoryPage } from "@/pages/ConnectRepositoryPage"
import { apiFetch } from "@/lib/api-client"
import type { GitIntegrationStatus } from "@/types/repository"

function HomeRedirect() {
  const { data, isLoading } = useQuery({
    queryKey: ["integrations", "github"],
    queryFn: () => apiFetch<GitIntegrationStatus>("/api/integrations/github"),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
      </div>
    )
  }

  return <Navigate to={data?.isConnected ? "/services" : "/repositories"} replace />
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Публичный экран входа */}
          <Route path="/login" element={<LoginPage />} />

          {/* Защищенные экраны платформы */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={import.meta.env.VITE_READ_ONLY === "true" ? <Navigate to="/services" replace /> : <HomeRedirect />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/services/:id" element={<ServicePassportPage />} />
              <Route path="/findings" element={<InboxPage />} />
              <Route path="/architecture" element={<ArchitecturePage />} />
              <Route path="/repositories" element={<ConnectRepositoryPage />} />
              <Route path="/onboarding" element={<ConnectRepositoryPage />} />
            </Route>
          </Route>

          {/* Fallback для неизвестных маршрутов */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
