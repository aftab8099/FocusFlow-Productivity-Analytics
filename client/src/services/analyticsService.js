import api from './api'

// Backend analytics endpoints. The UI calculates from fetched records with
// the same Phase 4 engine, so numbers can never disagree; these endpoints
// expose the identical formulas server-side (verified by API tests).
const tz = () => -new Date().getTimezoneOffset()
const params = (extra = {}) => ({ tzOffsetMinutes: tz(), ...extra })

export async function getAnalyticsOverview(range = {}) {
  const { data } = await api.get('/analytics/overview', { params: params(range) })
  return data.overview
}
export async function getAnalyticsTrends(range = {}) {
  const { data } = await api.get('/analytics/trends', { params: params(range) })
  return data.days
}
export async function getAnalyticsSubjects(range = {}) {
  const { data } = await api.get('/analytics/subjects', { params: params(range) })
  return data.subjects
}
export async function getAnalyticsHeatmap(range = {}) {
  const { data } = await api.get('/analytics/heatmap', { params: params(range) })
  return data.days
}
export async function getProductivity(range = {}) {
  const { data } = await api.get('/analytics/productivity', { params: params(range) })
  return data.productivity
}
