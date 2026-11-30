import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { GuestOnly, RequireAdmin, RequireAuth } from './auth/guards'
import AppShell from './components/AppShell'
import { PageSpinner } from './components/ui'

import Landing from './pages/public/Landing'
import Login from './pages/public/Login'
import Register from './pages/public/Register'
import CheckEmail from './pages/public/CheckEmail'
import VerifyEmail from './pages/public/VerifyEmail'
import ForgotPassword from './pages/public/ForgotPassword'
import ResetPassword from './pages/public/ResetPassword'
import NotFound from './pages/public/NotFound'

import Dashboard from './pages/user/Dashboard'
import Tests from './pages/user/Tests'
import CertificationPage from './pages/user/CertificationPage'
import History from './pages/user/History'
import Profile from './pages/user/Profile'

// Code-split heavier routes and the entire admin portal so landing/student loads stay lean.
const TestRunner = lazy(() => import('./pages/user/TestRunner'))
const Results = lazy(() => import('./pages/user/Results'))
const StudyStudio = lazy(() => import('./pages/user/StudyStudio'))

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'))
const AdminCertifications = lazy(() => import('./pages/admin/AdminCertifications'))
const AdminCertificationForm = lazy(() => import('./pages/admin/AdminCertificationForm'))
const AdminCertificationTests = lazy(() => import('./pages/admin/AdminCertificationTests'))
const AdminTestEditor = lazy(() => import('./pages/admin/AdminTestEditor'))
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'))

export default function App() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/check-email" element={<CheckEmail />} />

        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>

        <Route element={<RequireAuth />}>
          {/* The test runner is full-screen, without the app header. */}
          <Route path="/attempts/:attemptId" element={<TestRunner />} />
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/tests" element={<Tests />} />
            <Route path="/study" element={<StudyStudio />} />
            <Route path="/certifications/:certId" element={<CertificationPage />} />
            <Route path="/attempts/:attemptId/result" element={<Results />} />
            <Route path="/history" element={<History />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
        </Route>

        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="certifications" element={<AdminCertifications />} />
            <Route path="certifications/new" element={<AdminCertificationForm />} />
            <Route path="certifications/:certId/edit" element={<AdminCertificationForm />} />
            <Route path="certifications/:certId" element={<AdminCertificationTests />} />
            <Route path="tests/:testId" element={<AdminTestEditor />} />
            <Route path="users" element={<AdminUsers />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
