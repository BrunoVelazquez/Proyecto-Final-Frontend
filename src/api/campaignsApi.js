// src/api/campaignsApi.js
import { api } from './api'

// Returns { count, campaigns: [...] }
export const getCampaigns = () => api.get('/api/campaigns/')

// Returns { campaign: { id, title, description, status, date, model_used, image_count } }
export const createCampaign = (payload) =>
  api.post('/api/campaigns/', payload)

// Soft-deletes a campaign (only allowed when status is 'completed' or 'error')
// Returns { deleted_campaign_id, title, deleted_at, message }
export const deleteCampaign = (id) =>
  api.delete(`/api/campaigns/${id}/`)
