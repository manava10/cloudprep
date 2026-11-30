import { api } from './client'

export const authApi = {
  register: (body) => api.post('/api/auth/register', body),
  login: (body) => api.post('/api/auth/login', body),
  verifyEmail: (token) => api.post('/api/auth/verify-email', { token }),
  resendVerification: (email) => api.post('/api/auth/resend-verification', { email }),
  forgotPassword: (email) => api.post('/api/auth/forgot-password', { email }),
  resetPassword: (token, newPassword) => api.post('/api/auth/reset-password', { token, newPassword }),
  me: (opts) => api.get('/api/auth/me', opts),
  updateProfile: (fullName) => api.put('/api/auth/me', { fullName }),
  changePassword: (currentPassword, newPassword) =>
    api.post('/api/auth/change-password', { currentPassword, newPassword }),
}

export const catalogApi = {
  publicCertifications: (opts) => api.get('/api/public/certifications', opts),
  certifications: (opts) => api.get('/api/certifications', opts),
  certification: (id, opts) => api.get(`/api/certifications/${id}`, opts),
  dashboard: (opts) => api.get('/api/dashboard', opts),
}

export const attemptApi = {
  start: (mockTestId, mode) => api.post('/api/attempts', { mockTestId, mode }),
  history: (opts) => api.get('/api/attempts', opts),
  session: (id, opts) => api.get(`/api/attempts/${id}`, opts),
  save: (id, questionId, body, opts) => api.put(`/api/attempts/${id}/questions/${questionId}`, body, opts),
  check: (id, questionId) => api.post(`/api/attempts/${id}/questions/${questionId}/check`),
  submit: (id) => api.post(`/api/attempts/${id}/submit`),
  result: (id, opts) => api.get(`/api/attempts/${id}/result`, opts),
  discard: (id) => api.del(`/api/attempts/${id}`),
}

export const adminApi = {
  stats: (opts) => api.get('/api/admin/stats', opts),
  certifications: (opts) => api.get('/api/admin/certifications', opts),
  certification: (id, opts) => api.get(`/api/admin/certifications/${id}`, opts),
  createCertification: (body) => api.post('/api/admin/certifications', body),
  updateCertification: (id, body) => api.put(`/api/admin/certifications/${id}`, body),
  deleteCertification: (id) => api.del(`/api/admin/certifications/${id}`),

  tests: (certId, opts) => api.get(`/api/admin/certifications/${certId}/tests`, opts),
  createTest: (certId, body) => api.post(`/api/admin/certifications/${certId}/tests`, body),
  test: (id, opts) => api.get(`/api/admin/tests/${id}`, opts),
  updateTest: (id, body) => api.put(`/api/admin/tests/${id}`, body),
  duplicateTest: (id) => api.post(`/api/admin/tests/${id}/duplicate`),
  deleteTest: (id) => api.del(`/api/admin/tests/${id}`),

  createQuestion: (testId, body) => api.post(`/api/admin/tests/${testId}/questions`, body),
  importQuestions: (testId, body) => api.post(`/api/admin/tests/${testId}/questions/import`, body),
  updateQuestion: (id, body) => api.put(`/api/admin/questions/${id}`, body),
  deleteQuestion: (id) => api.del(`/api/admin/questions/${id}`),

  users: (opts) => api.get('/api/admin/users', opts),
  changeRole: (id, role) => api.patch(`/api/admin/users/${id}/role`, { role }),
}
