// STAGE68_UI
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import StudentEntryPage from './pages/StudentEntryPage'
import StudentDashboardPage from './pages/StudentDashboardPage'
import AdminLoginPage from './pages/AdminLoginPage'
import AdminDashboardPage from './pages/AdminDashboardPage'

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <header className="site-header">
          <div className="header-inner">
            <span className="brand-mark" aria-hidden="true">SC</span>
            <div>
              <div className="brand-name">
                Student Consultation System
              </div>
              <div className="brand-subtitle">
                FEU Institute of Technology
              </div>
            </div>
          </div>
        </header>

        <main className="site-main">
          <Routes>
            <Route path="/" element={<StudentEntryPage />} />
            <Route path="/student" element={<StudentDashboardPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <footer className="site-footer">
          Student Consultation System | Computer Science Department
        </footer>
      </div>
    </BrowserRouter>
  )
}
