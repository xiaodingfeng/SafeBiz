import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || ''

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
})

// Request interceptor to add the JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('safebiz_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

export const loginUser = async (email, password) => {
  const res = await api.post('/api/users/login', { email, password })
  return res.data
}

export const registerUser = async (email, password) => {
  const res = await api.post('/api/users/register', { email, password })
  return res.data
}

export const fetchRules = async () => {
  const res = await api.get('/api/rules/')
  return res.data
}

export const createRule = async (rule) => {
  const res = await api.post('/api/rules/', rule)
  return res.data
}

export const deleteRule = async (id) => {
  const res = await api.delete(`/api/rules/${id}`)
  return res.data
}

// --- AI Copilot APIs ---

export const askCopilot = async (question, session_id) => {
  const res = await api.post('/api/copilot/', { question, session_id })
  return res.data
}

export const fetchChatSessions = async () => {
  const res = await api.get('/api/copilot/sessions')
  return res.data
}

export const createChatSession = async (title = '新会话') => {
  const res = await api.post(`/api/copilot/sessions?title=${encodeURIComponent(title)}`)
  return res.data
}

export const fetchChatHistory = async (session_id) => {
  const res = await api.get(`/api/copilot/history/${session_id}`)
  return res.data
}

export const deleteChatSession = async (session_id) => {
  const res = await api.delete(`/api/copilot/sessions/${session_id}`)
  return res.data
}

// Admin APIs
export const fetchAdminStats = async () => {
  const res = await api.get('/api/admin/stats')
  return res.data
}

export const fetchAdminRules = async () => {
  const res = await api.get('/api/admin/rules')
  return res.data
}

export const fetchUsers = async () => {
  const res = await api.get('/api/admin/users')
  return res.data
}

export const createAdminRule = async (rule) => {
  const res = await api.post('/api/admin/rules', rule)
  return res.data
}

export const confirmExpense = async (id) => {
  const res = await api.post(`/api/expenses/confirm/${id}`)
  return res.data
}

export const deleteAdminRule = async (id) => {
  const res = await api.delete(`/api/admin/rules/${id}`)
  return res.data
}

export const uploadExpense = async (file) => {
  const formData = new FormData()
  formData.append('file', file)
  const res = await api.post('/api/expenses/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data
}

export const uploadBatchExpenses = async (files) => {
  const formData = new FormData()
  for (let file of files) {
    formData.append('files', file)
  }
  const res = await api.post('/api/expenses/upload-batch', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data
}

export const confirmBatchExpenses = async (ids) => {
  const res = await api.post('/api/expenses/confirm-batch', ids)
  return res.data
}

export const fetchExpenses = async (page = 1, size = 10, merchant = '', status = '', invoiceNumber = '', isConfirmed = '', date = '', storageStatus = '') => {
  let url = `/api/expenses/?page=${page}&size=${size}`
  if (merchant) url += `&merchant=${encodeURIComponent(merchant)}`
  if (status) url += `&status=${encodeURIComponent(status)}`
  if (storageStatus) url += `&storage_status=${encodeURIComponent(storageStatus)}`
  if (invoiceNumber) url += `&invoice_number=${encodeURIComponent(invoiceNumber)}`
  if (isConfirmed !== '') url += `&is_confirmed=${isConfirmed}`
  if (date) url += `&date=${encodeURIComponent(date)}`
  const res = await api.get(url)
  return res.data
}

export const fetchExpenseStats = async () => {
  const res = await api.get('/api/expenses/stats')
  return res.data
}

export const rejectExpense = async (id) => {
  const res = await api.post(`/api/expenses/reject/${id}`)
  return res.data
}

export default api
