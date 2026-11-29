import { Route, Routes } from 'react-router-dom'
import { GuestOnly, RequireAdmin, RequireAuth } from './auth/guards'
import AppShell from './components/AppShell'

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
import TestRunner from './pages/user/TestRunner'
import Results from './pages/user/Results'
import History from './pages/user/History'
import Profile from './pages/user/Profile'

import AdminLayout from './pages/admin/AdminLayout'
import AdminOverview from './pages/admin/AdminOverview'
import AdminCertifications from './pages/admin/AdminCertifications'
import AdminCertificationForm from './pages/admin/AdminCertificationForm'
import AdminCertificationTests from './pages/admin/AdminCertificationTests'
import AdminTestEditor from './pages/admin/AdminTestEditor'
import AdminUsers from './pages/admin/AdminUsers'

export default function App() {
  return (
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
  )
}
