import { api } from './client'

export const authApi = {
  register: (body) => api.post('/api/auth/register', body),
  login: (body) => api.post('/api/auth/login', body),
  verifyEmail: (token) => api.post('/api/auth/verify-email', { token }),
  resendVerification: (email) => api.post('/api/auth/resend-verification', { email }),
  forgotPassword: (email) => api.post('/api/auth/forgot-password', { email }),
  resetPassword: (token, newPassword) => api.post('/api/auth/reset-password', { token, newPassword }),
  me: () => api.get('/api/auth/me'),
  updateProfile: (fullName) => api.put('/api/auth/me', { fullName }),
  changePassword: (currentPassword, newPassword) =>
    api.post('/api/auth/change-password', { currentPassword, newPassword }),
}

export const catalogApi = {
  publicCertifications: () => api.get('/api/public/certifications'),
  certifications: () => api.get('/api/certifications'),
  certification: (id) => api.get(`/api/certifications/${id}`),
  dashboard: () => api.get('/api/dashboard'),
}

export const attemptApi = {
  start: (mockTestId, mode) => api.post('/api/attempts', { mockTestId, mode }),
  history: () => api.get('/api/attempts'),
  session: (id) => api.get(`/api/attempts/${id}`),
  save: (id, questionId, body) => api.put(`/api/attempts/${id}/questions/${questionId}`, body),
  check: (id, questionId) => api.post(`/api/attempts/${id}/questions/${questionId}/check`),
  submit: (id) => api.post(`/api/attempts/${id}/submit`),
  result: (id) => api.get(`/api/attempts/${id}/result`),
  discard: (id) => api.del(`/api/attempts/${id}`),
}

export const adminApi = {
  stats: () => api.get('/api/admin/stats'),
  certifications: () => api.get('/api/admin/certifications'),
  certification: (id) => api.get(`/api/admin/certifications/${id}`),
  createCertification: (body) => api.post('/api/admin/certifications', body),
  updateCertification: (id, body) => api.put(`/api/admin/certifications/${id}`, body),
  deleteCertification: (id) => api.del(`/api/admin/certifications/${id}`),

  tests: (certId) => api.get(`/api/admin/certifications/${certId}/tests`),
  createTest: (certId, body) => api.post(`/api/admin/certifications/${certId}/tests`, body),
  test: (id) => api.get(`/api/admin/tests/${id}`),
  updateTest: (id, body) => api.put(`/api/admin/tests/${id}`, body),
  duplicateTest: (id) => api.post(`/api/admin/tests/${id}/duplicate`),
  deleteTest: (id) => api.del(`/api/admin/tests/${id}`),

  createQuestion: (testId, body) => api.post(`/api/admin/tests/${testId}/questions`, body),
  importQuestions: (testId, body) => api.post(`/api/admin/tests/${testId}/questions/import`, body),
  updateQuestion: (id, body) => api.put(`/api/admin/questions/${id}`, body),
  deleteQuestion: (id) => api.del(`/api/admin/questions/${id}`),

  users: () => api.get('/api/admin/users'),
  changeRole: (id, role) => api.patch(`/api/admin/users/${id}/role`, { role }),
}
