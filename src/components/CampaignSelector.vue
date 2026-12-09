<script setup>
import { ref, computed, onMounted} from 'vue'
import { getCampaigns, deleteCampaign } from '../api/campaignsApi'
import { api } from '../api/api.js'
import CampaignChartsModal from './CampaignChartsModal.vue'

const emit = defineEmits(['select', 'logout'])

const campaigns = ref([])
const selectedCampaigns = ref([])

const canCreateCampaign = computed(() => true)

function isSelected(c) {
  return selectedCampaigns.value.some(sel => sel.id === c.id)
}

function toggleSelection(c) {
  const index = selectedCampaigns.value.findIndex(sel => sel.id === c.id)
  if (index >= 0) {
    selectedCampaigns.value.splice(index, 1)
  } else {
    selectedCampaigns.value.push(c)
  }
}

function emitSelection() {
  if (selectedCampaigns.value.length > 0) {
    emit('select', selectedCampaigns.value)
  }
}
const loading = ref(true)
const error = ref('')

const showChartsModal = ref(false)
const selectedChartsCampaignId = ref(null)

function openChartsForCampaign(campaignId) {
  selectedChartsCampaignId.value = campaignId
  showChartsModal.value = true
}

const campaignToDelete = ref(null)
const deleting = ref(false)
const deleteError = ref('')

function canDeleteCampaign(c) {
  return c.status !== 'processing'
}

function requestDeleteCampaign(c) {
  if (!canDeleteCampaign(c)) return
  campaignToDelete.value = c
  deleteError.value = ''
}

function cancelDeleteCampaign() {
  if (deleting.value) return
  campaignToDelete.value = null
  deleteError.value = ''
}

async function confirmDeleteCampaign() {
  if (!campaignToDelete.value || deleting.value) return
  deleting.value = true
  deleteError.value = ''
  const targetId = campaignToDelete.value.id
  try {
    await deleteCampaign(targetId)
    campaigns.value = campaigns.value.filter(c => c.id !== targetId)
    selectedCampaigns.value = selectedCampaigns.value.filter(c => c.id !== targetId)
    campaignToDelete.value = null
  } catch (err) {
    const status = err.response?.status
    const backendMsg =
      err.response?.data?.detail ??
      err.response?.data?.error ??
      err.response?.data?.message
    if (backendMsg) {
      deleteError.value = backendMsg
    } else if (status === 409) {
      deleteError.value = 'No se puede eliminar una campaña mientras está en procesamiento.'
    } else if (status === 403) {
      deleteError.value = 'No tienes permiso para eliminar esta campaña.'
    } else if (status === 404) {
      deleteError.value = 'La campaña no existe o ya fue eliminada.'
    } else {
      deleteError.value = 'Error al eliminar la campaña. Intenta nuevamente.'
    }
  } finally {
    deleting.value = false
  }
}

onMounted(async () => {
  await loadData()
})

async function loadData() {
  loading.value = true
  error.value = ''
  try {
    const campRes = await getCampaigns()
    const refreshed = campRes.data?.campaigns ?? []
    campaigns.value = refreshed
    const selectedIds = new Set(selectedCampaigns.value.map(sel => sel.id))
    selectedCampaigns.value = refreshed.filter(c => selectedIds.has(c.id))
  } catch {
    error.value = 'Error al cargar los datos. Por favor, intenta nuevamente.'
  } finally {
    loading.value = false
  }
}

const mockLoading = ref(false)

async function doMockUpload() {
  if (mockLoading.value) return
  mockLoading.value = true
  try {
    const form = new FormData()
    form.append('title', 'Campaña Mock (Desde JSON)')
    await api.post('/api/campaigns/mock/', form)
    // Refresh list
    await loadData()
  } catch (err) {
    error.value = err.response?.data?.detail ?? 'Error al crear la campaña mock.'
  } finally {
    mockLoading.value = false
  }
}

const showUploadModal = ref(false)
const imageFiles = ref([])
const gpsFile = ref(null)
const modelFile = ref(null)
const campaignTitle = ref('')
const campaignDescription = ref('')
const campaignDate = ref('')
const isDraggingImages = ref(false)
const isDraggingGps = ref(false)
const isDraggingModel = ref(false)
const uploadStatus = ref('idle') // 'idle' | 'uploading' | 'success' | 'error'
const uploadProgress = ref(0)
const uploadError = ref('')

const MAX_MODEL_MB = 200

const imagePreviewUrls = computed(() =>
  imageFiles.value.map(f => ({ name: f.name, url: URL.createObjectURL(f), size: formatSize(f.size) }))
)
const totalSize = computed(() =>
  formatSize(
    imageFiles.value.reduce((acc, f) => acc + f.size, 0) +
      (gpsFile.value?.size ?? 0) +
      (modelFile.value?.size ?? 0)
  )
)
const canUpload = computed(() => imageFiles.value.length > 0 && campaignTitle.value.trim() !== '' && uploadStatus.value !== 'uploading')

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1048576).toFixed(1) + ' MB'
}
function addImages(files) {
  const valid = Array.from(files).filter(f => /\.(jpe?g|png|webp)$/i.test(f.name))
  imageFiles.value = [...imageFiles.value, ...valid]
}
function removeImage(index) {
  imageFiles.value = imageFiles.value.filter((_, i) => i !== index)
}
function setGpsFile(file) {
  if (!file) return
  if (!/\.txt$/i.test(file.name)) { uploadError.value = 'El archivo GPS debe ser un .txt'; return }
  uploadError.value = ''
  gpsFile.value = file
}
function setModelFile(file) {
  if (!file) return
  if (!/\.pt$/i.test(file.name)) {
    uploadError.value = 'El modelo debe ser un archivo .pt de PyTorch/Ultralytics.'
    return
  }
  if (file.size === 0) {
    uploadError.value = 'El archivo de modelo está vacío.'
    return
  }
  if (file.size > MAX_MODEL_MB * 1024 * 1024) {
    uploadError.value = `El modelo supera el límite máximo de ${MAX_MODEL_MB} MB.`
    return
  }
  uploadError.value = ''
  modelFile.value = file
}
function onImageDrop(e) {
  isDraggingImages.value = false
  addImages(e.dataTransfer.files)
}
function onGpsDrop(e) {
  isDraggingGps.value = false
  if (e.dataTransfer.files[0]) setGpsFile(e.dataTransfer.files[0])
}
function onModelDrop(e) {
  isDraggingModel.value = false
  if (e.dataTransfer.files[0]) setModelFile(e.dataTransfer.files[0])
}
function clearUpload() {
  imageFiles.value = []
  gpsFile.value = null
  modelFile.value = null
  campaignTitle.value = ''
  campaignDescription.value = ''
  campaignDate.value = ''
  uploadStatus.value = 'idle'
  uploadProgress.value = 0
  uploadError.value = ''
}
function closeUploadModal() {
  showUploadModal.value = false
  clearUpload()
}
async function doUpload() {
  if (!canUpload.value) return
  uploadStatus.value = 'uploading'
  uploadProgress.value = 0
  uploadError.value = ''
  try {
    const form = new FormData()
    form.append('title', campaignTitle.value)
    if (campaignDescription.value) form.append('description', campaignDescription.value)
    if (campaignDate.value) form.append('date', campaignDate.value)
    imageFiles.value.forEach(f => form.append('imagenes', f))
    if (gpsFile.value) form.append('gps_log', gpsFile.value)
    if (modelFile.value) form.append('modelo', modelFile.value)
    await api.post('/api/campaigns/', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
      onUploadProgress(e) {
        if (e.total) uploadProgress.value = Math.round((e.loaded / e.total) * 100)
      },
    })
    uploadStatus.value = 'success'
    uploadProgress.value = 100
    setTimeout(() => {
      closeUploadModal()
      // Refresh list
      loadData()
    }, 2000)
  } catch (err) {
    uploadStatus.value = 'error'
    uploadError.value =
      err.response?.data?.detail ??
      err.response?.data?.error ??
      'Ocurrió un error al procesar la campaña. Intenta de nuevo.'
  }
}
</script>

<template>
  <div class="modal-backdrop">
    <div class="modal-card">
      <!-- Header -->
      <div class="modal-header">
        <div class="header-main">
          <div class="header-texts">
            <h2 class="modal-title">Seleccionar Campaña</h2>
            <p class="modal-subtitle">Elige qué campaña deseas cargar en el mapa</p>
          </div>
        </div>
        <div class="header-actions">
          <button
            class="refresh-btn"
            @click="loadData"
            :disabled="loading"
            title="Actualizar lista de campañas"
          >
            <svg
              class="refresh-icon"
              :class="{ spinning: loading }"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
            Actualizar
          </button>
          <button class="logout-btn" @click="$emit('logout')" title="Cerrar sesión">Salir</button>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="state-box">
        <span class="spinner-ring"></span>
        <span>Cargando campañas…</span>
      </div>

      <!-- Error -->
      <div v-else-if="error" class="error-banner">
        <span>⚠</span> {{ error }}
      </div>

      <!-- Content when loaded without error -->
      <template v-else>
        <div v-if="canCreateCampaign" class="new-campaign-container">
          <div class="campaign-item new-campaign-item" @click="showUploadModal = true">
            <div class="campaign-info">
              <span class="campaign-title">Cargar nueva campaña</span>
              <span class="campaign-desc">Subir imágenes y un log GPS opcional para analizar</span>
            </div>
          </div>
        </div>

        <!-- Empty -->
        <div v-if="!campaigns.length" class="state-box empty">
          <span>No hay campañas disponibles aún.</span>
        </div>

        <!-- Campaign list -->
        <ul v-else class="campaign-list">
        <li
          v-for="c in campaigns"
          :key="c.id"
          class="campaign-item"
          :class="{ 'is-selected': isSelected(c) }"
          :id="`campaign-item-${c.id}`"
          @click="toggleSelection(c)"
        >
          <div class="campaign-info">
            <span class="campaign-title">{{ c.title ?? c.name ?? `Campaña #${c.id}` }}</span>
            <span class="campaign-meta">
              <span v-if="c.status" class="badge">{{ c.status }}</span>
              <span v-if="c.model_used || c.model_name" class="badge model-badge" title="Modelo de detección utilizado">
                {{ c.model_used ?? c.model_name }}
              </span>
              <span v-if="c.image_count != null">{{ c.image_count }} imágenes</span>
              <span v-if="c.date">· {{ c.date }}</span>
            </span>
            <p v-if="c.description" class="campaign-desc">{{ c.description }}</p>
          </div>
          <div class="item-actions">
            <button class="item-chart-btn" title="Ver estadísticas de esta campaña" @click.stop="openChartsForCampaign(c.id)">📊</button>
            <button
              class="item-delete-btn"
              :disabled="!canDeleteCampaign(c)"
              :title="canDeleteCampaign(c) ? 'Eliminar campaña' : 'No se puede eliminar mientras está en procesamiento'"
              @click.stop="requestDeleteCampaign(c)"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            </button>
          </div>
        </li>
        </ul>

        <div class="selection-actions" v-if="selectedCampaigns.length > 0">
          <button class="uc-btn-primary" @click="emitSelection">
            Cargar {{ selectedCampaigns.length }} campaña{{ selectedCampaigns.length !== 1 ? 's' : '' }} en el mapa
          </button>
        </div>
      </template>
    </div>

    <CampaignChartsModal
      :show="showChartsModal"
      :initialCampaignId="selectedChartsCampaignId"
      @close="showChartsModal = false; selectedChartsCampaignId = null"
    />

    <!-- Delete Confirmation Modal -->
    <Teleport to="body">
      <Transition name="uc-fade">
        <div v-if="campaignToDelete" class="uc-backdrop" @click.self="cancelDeleteCampaign">
          <div class="delete-confirm-card">
            <h3 class="delete-confirm-title">Eliminar campaña</h3>
            <p class="delete-confirm-text">
              ¿Seguro que deseas eliminar
              <strong>{{ campaignToDelete.title ?? campaignToDelete.name ?? `Campaña #${campaignToDelete.id}` }}</strong>?
              Dejará de aparecer en la lista y en el mapa.
            </p>
            <div v-if="deleteError" class="error-banner" style="margin-bottom: 14px;">
              <span>⚠</span> {{ deleteError }}
            </div>
            <div class="delete-confirm-actions">
              <button class="delete-cancel-btn" @click="cancelDeleteCampaign" :disabled="deleting">
                Cancelar
              </button>
              <button class="delete-confirm-btn" @click="confirmDeleteCampaign" :disabled="deleting">
                {{ deleting ? 'Eliminando…' : 'Eliminar' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Upload Campaign Modal -->
    <Teleport to="body">
      <Transition name="uc-fade">
        <div v-if="showUploadModal" class="uc-backdrop" @click.self="closeUploadModal">
          <div class="uc-card">
            <!-- Header -->
            <div class="uc-header">
              <div class="uc-header-left">
                <div>
                  <h2 class="uc-title">Cargar Nueva Campaña</h2>
                  <p class="uc-subtitle">Procesa imágenes con el modelo de detección</p>
                </div>
              </div>
              <button class="uc-close" @click="closeUploadModal">✕</button>
            </div>

            <!-- Body -->
            <div class="uc-body">
              <!-- SUCCESS -->
              <div v-if="uploadStatus === 'success'" class="uc-success">
                <h3>¡Campaña enviada!</h3>
                <p>Tus imágenes están siendo procesadas. La campaña aparecerá en la lista en breve.</p>
              </div>

              <template v-else>
                <!-- Metadata section -->
                <div class="uc-label">
                  <span>Detalles de la Campaña</span>
                  <span class="uc-badge required">título requerido</span>
                </div>
                <div class="uc-field-group">
                  <input type="text" v-model="campaignTitle" placeholder="Título de la campaña (ej. Censo 2024)" class="uc-input" />
                  <textarea v-model="campaignDescription" placeholder="Descripción opcional" class="uc-input uc-textarea" rows="2"></textarea>
                  <input
                    type="text"
                    v-model="campaignDate"
                    placeholder="Fecha opcional"
                    class="uc-input"
                    onfocus="(this.type='date')"
                    onblur="(this.value === '' ? this.type='text' : this.type='date')"
                  />
                </div>

                <!-- Images section -->
                <div class="uc-label" style="margin-top: 10px;">
                  <span>Imágenes</span>
                  <span class="uc-badge required">requerido</span>
                  <span v-if="imageFiles.length" class="uc-file-count">{{ imageFiles.length }} archivo{{ imageFiles.length !== 1 ? 's' : '' }} · {{ totalSize }}</span>
                </div>

                <div
                  class="uc-dropzone"
                  :class="{ 'drag-over': isDraggingImages, 'has-files': imageFiles.length > 0 }"
                  @dragover.prevent="isDraggingImages = true"
                  @dragleave.prevent="isDraggingImages = false"
                  @drop.prevent="onImageDrop"
                >
                  <div v-if="imageFiles.length === 0" class="uc-dz-empty">
                    <p class="uc-dz-text">Arrastrá imágenes aquí<br><span>o hacé clic para seleccionar</span></p>
                    <p class="uc-dz-hint">JPG, PNG o WebP · Sin límite</p>
                    <label class="uc-pick-btn">
                      Seleccionar imágenes
                      <input type="file" multiple accept=".jpg,.jpeg,.png,.webp" class="uc-sr-only"
                        @change="e => addImages(e.target.files)" />
                    </label>
                  </div>
                  <div v-else class="uc-preview-grid">
                    <div
                      v-for="(img, i) in imagePreviewUrls"
                      :key="img.name + i"
                      class="uc-thumb"
                      :title="img.name"
                    >
                      <img :src="img.url" :alt="img.name" />
                      <div class="uc-thumb-info">
                        <span class="uc-thumb-name">{{ img.name }}</span>
                        <span class="uc-thumb-size">{{ img.size }}</span>
                      </div>
                      <button class="uc-thumb-remove" @click.stop="removeImage(i)">✕</button>
                    </div>
                    <label class="uc-add-more">
                      <span>+</span>
                      <input type="file" multiple accept=".jpg,.jpeg,.png,.webp" class="uc-sr-only"
                        @change="e => addImages(e.target.files)" />
                    </label>
                  </div>
                </div>

                <!-- GPS section -->
                <div class="uc-label">
                  <span>Log GPS de trayectoria</span>
                  <span class="uc-badge optional">opcional</span>
                </div>

                <div
                  class="uc-dropzone uc-gps-zone"
                  :class="{ 'drag-over': isDraggingGps, 'has-files': gpsFile !== null }"
                  @dragover.prevent="isDraggingGps = true"
                  @dragleave.prevent="isDraggingGps = false"
                  @drop.prevent="onGpsDrop"
                >
                  <div v-if="!gpsFile" class="uc-dz-empty uc-gps-empty">
                    <p class="uc-dz-text">Arrastrá tu .txt aquí<br><span>o hacé clic para seleccionarlo</span></p>
                    <label class="uc-pick-btn secondary">
                      Seleccionar archivo
                      <input type="file" accept=".txt" class="uc-sr-only"
                        @change="e => setGpsFile(e.target.files[0])" />
                    </label>
                  </div>
                  <div v-else class="uc-gps-row">
                    <span class="uc-gps-icon">📄</span>
                    <div class="uc-gps-info">
                      <span class="uc-gps-name">{{ gpsFile.name }}</span>
                      <span class="uc-gps-size">{{ formatSize(gpsFile.size) }}</span>
                    </div>
                    <button class="uc-gps-remove" @click="gpsFile = null">✕ Quitar</button>
                  </div>
                </div>

                <!-- Custom Model (.pt) section -->
                <div class="uc-label">
                  <span>Modelo de detección (.pt)</span>
                  <span class="uc-badge optional">opcional</span>
                </div>

                <div
                  class="uc-dropzone uc-gps-zone"
                  :class="{ 'drag-over': isDraggingModel, 'has-files': modelFile !== null }"
                  @dragover.prevent="isDraggingModel = true"
                  @dragleave.prevent="isDraggingModel = false"
                  @drop.prevent="onModelDrop"
                >
                  <div v-if="!modelFile" class="uc-dz-empty uc-gps-empty">
                    <p class="uc-dz-text">Arrastrá tu modelo .pt aquí<br><span>o hacé clic para seleccionarlo</span></p>
                    <p class="uc-dz-hint">Pesos PyTorch / Ultralytics · Máx. {{ MAX_MODEL_MB }} MB · Uso único para esta campaña</p>
                    <label class="uc-pick-btn secondary">
                      Seleccionar modelo .pt
                      <input type="file" accept=".pt" class="uc-sr-only"
                        @change="e => { setModelFile(e.target.files[0]); e.target.value = '' }" />
                    </label>
                  </div>
                  <div v-else class="uc-gps-row">
                    <span class="uc-gps-icon">🧠</span>
                    <div class="uc-gps-info">
                      <span class="uc-gps-name">{{ modelFile.name }}</span>
                      <span class="uc-gps-size">{{ formatSize(modelFile.size) }} · se usará solo en esta campaña</span>
                    </div>
                    <button class="uc-gps-remove" @click="modelFile = null">✕ Quitar</button>
                  </div>
                </div>

                <!-- Error -->
                <div v-if="uploadError" class="uc-error">⚠ {{ uploadError }}</div>

                <!-- Progress -->
                <div v-if="uploadStatus === 'uploading'" class="uc-progress-wrap">
                  <div class="uc-progress-bar">
                    <div class="uc-progress-fill" :style="{ width: uploadProgress + '%' }"></div>
                  </div>
                  <span class="uc-progress-label">{{ uploadProgress }}% · Procesando…</span>
                </div>
              </template>
            </div>

            <!-- Footer -->
            <div v-if="uploadStatus !== 'success'" class="uc-footer">
              <button class="uc-btn-secondary" @click="clearUpload" :disabled="uploadStatus === 'uploading'">Limpiar todo</button>
              <button
                class="uc-btn-primary"
                @click="doUpload"
                :disabled="!canUpload"
                :class="{ 'is-uploading': uploadStatus === 'uploading' }"
              >
                <span v-if="uploadStatus === 'uploading'" class="uc-spinner"></span>
                {{ uploadStatus === 'uploading' ? 'Procesando…' : 'Iniciar análisis' }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(76, 68, 128, 0.32);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.modal-card {
  width: 100%;
  max-width: 620px;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: #f8f7ff;
  border: 1px solid rgba(124, 111, 214, 0.24);
  border-radius: 24px;
  padding: 32px 32px 24px;
  box-shadow:
    0 24px 70px rgba(76, 68, 128, 0.18),
    0 0 0 1px rgba(255, 255, 255, 0.8) inset;
  overflow: hidden;
}

/* Header */
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(124, 111, 214, 0.18);
  flex-shrink: 0;
  width: 100%;
}

.header-main {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
  min-width: 0;
}

.logo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #ebe8fc;
  border: 1px solid rgba(124, 111, 214, 0.28);
  flex-shrink: 0;
}

.header-texts {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.charts-trigger-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 20px;
  border: 1px solid rgba(124, 111, 214, 0.35);
  background: #ebe8fc;
  color: #4c3fa8;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}
.charts-trigger-btn:hover {
  background: #ded8fa;
  border-color: rgba(124, 111, 214, 0.55);
  transform: translateY(-1px);
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}

.item-chart-btn {
  background: #eeecfb;
  border: 1px solid rgba(124, 111, 214, 0.28);
  border-radius: 8px;
  color: #5548b0;
  padding: 6px 10px;
  font-size: 0.95rem;
  cursor: pointer;
  transition: all 0.2s;
}
.item-chart-btn:hover {
  background: #dfdafa;
  transform: scale(1.08);
}

.item-delete-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #fee2e2;
  border: 1px solid #fca5a5;
  border-radius: 8px;
  color: #b91c1c;
  padding: 7px 9px;
  cursor: pointer;
  transition: all 0.2s;
}
.item-delete-btn:hover:not(:disabled) {
  background: #fecaca;
  border-color: #f87171;
  transform: scale(1.08);
}
.item-delete-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.delete-confirm-card {
  width: 100%;
  max-width: 420px;
  background: #ffffff;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 20px 50px rgba(43, 38, 72, 0.22);
  border: 1px solid rgba(124, 111, 214, 0.2);
}
.delete-confirm-title {
  margin: 0 0 10px;
  font-size: 1.15rem;
  font-weight: 700;
  color: #3b3370;
}
.delete-confirm-text {
  margin: 0 0 18px;
  font-size: 0.9rem;
  line-height: 1.5;
  color: #4b466b;
}
.delete-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.delete-cancel-btn {
  background: #f3f2fb;
  border: 1px solid rgba(124, 111, 214, 0.3);
  color: #4c3fa8;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.delete-cancel-btn:hover:not(:disabled) {
  background: #e6e2fa;
}
.delete-confirm-btn {
  background: #dc2626;
  border: 1px solid #b91c1c;
  color: #ffffff;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.delete-confirm-btn:hover:not(:disabled) {
  background: #b91c1c;
}
.delete-cancel-btn:disabled,
.delete-confirm-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #eeecfb;
  border: 1px solid rgba(124, 111, 214, 0.35);
  color: #4c3fa8;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}
.refresh-btn:hover:not(:disabled) {
  background: #ded8fa;
  border-color: rgba(124, 111, 214, 0.55);
  transform: translateY(-1px);
}
.refresh-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.refresh-icon.spinning {
  animation: spin 0.8s linear infinite;
}

.logout-btn {
  background: #fee2e2;
  border: 1px solid #fca5a5;
  color: #b91c1c;
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.logout-btn:hover {
  background: #fecaca;
  border-color: #f87171;
  transform: translateY(-1px);
}



.modal-title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 700;
  color: #3b3370;
  white-space: nowrap;
}

.modal-subtitle {
  margin: 0;
  font-size: 0.83rem;
  color: #645e8c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* States */
.state-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 40px 0;
  color: #645e8c;
  font-size: 0.9rem;
}

.state-box.empty {
  flex-direction: column;
  gap: 8px;
}

.empty-icon { font-size: 2rem; }

.error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fee2e2;
  border: 1px solid #fca5a5;
  border-radius: 10px;
  padding: 12px 16px;
  color: #b91c1c;
  font-size: 0.87rem;
}

/* Campaign list */
.campaign-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  flex: 1;
  padding-right: 4px;
}

.campaign-list::-webkit-scrollbar {
  width: 5px;
}
.campaign-list::-webkit-scrollbar-track {
  background: transparent;
}
.campaign-list::-webkit-scrollbar-thumb {
  background: rgba(124, 111, 214, 0.3);
  border-radius: 4px;
}

.campaign-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  background: #ffffff;
  border: 1px solid #e2def5;
  border-radius: 14px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, box-shadow 0.15s;
}

.campaign-item:hover {
  background: #f3f1fc;
  border-color: #c4bce8;
}

.campaign-item.is-selected {
  background: #ebe8fc;
  border-color: #7c6fd6;
  box-shadow: 0 0 0 2px rgba(124, 111, 214, 0.16);
}

.selection-actions {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
  padding-right: 4px;
}

.new-campaign-container {
  margin-bottom: 12px;
  flex-shrink: 0;
}

.new-campaign-item {
  background: #f1effc;
  border: 1px solid rgba(124, 111, 214, 0.32);
}

.new-campaign-item:hover {
  background: #e6e2fa;
  border-color: rgba(124, 111, 214, 0.55);
}

.new-icon {
  background: #e6e2fa !important;
  color: #5548b0;
}

.campaign-icon {
  font-size: 1.4rem;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #eeecfb;
  border-radius: 10px;
}

.campaign-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.campaign-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: #2b2648;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.campaign-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.77rem;
  color: #645e8c;
}

.badge {
  padding: 2px 8px;
  border-radius: 20px;
  background: #ebe8fc;
  color: #5548b0;
  font-weight: 600;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.model-badge {
  background: #e6f2fd;
  color: #1e5fa8;
  border: 1px solid rgba(59, 130, 246, 0.25);
  text-transform: none;
  font-family: ui-monospace, 'Cascadia Code', monospace;
}

.campaign-desc {
  margin: 0;
  font-size: 0.8rem;
  color: #78729e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.campaign-arrow {
  color: rgba(124, 111, 214, 0.5);
  font-size: 1rem;
  flex-shrink: 0;
}

.campaign-item:hover .campaign-arrow {
  color: #6356c2;
}

/* Spinner */
.spinner-ring {
  display: inline-block;
  width: 20px;
  height: 20px;
  border: 2px solid rgba(124, 111, 214, 0.25);
  border-top-color: #7c6fd6;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Tabs */
.tabs-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(124, 111, 214, 0.18);
  padding-bottom: 8px;
}
.tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
}
.tab-btn {
  background: transparent;
  border: 1px solid transparent;
  color: #645e8c;
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9rem;
  transition: all 0.2s;
}
.tab-btn:hover {
  background: #eeecfb;
  color: #3b3370;
}
.tab-btn.active {
  background: #ebe8fc;
  border-color: rgba(124, 111, 214, 0.35);
  color: #4c3fa8;
}
.btn-new-group {
  border: 1px dashed rgba(124, 111, 214, 0.45);
  color: #5548b0;
}
.btn-group-admin {
  background: #eeecfb;
  border: 1px solid rgba(124, 111, 214, 0.3);
  color: #5548b0;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 0.85rem;
  cursor: pointer;
}
.btn-group-admin:hover {
  background: #dfdafa;
}

/* ─── Upload Campaign Modal ────────────────────────────────────────────── */
.uc-backdrop {
  position: fixed;
  inset: 0;
  z-index: 4000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(76, 68, 128, 0.38);
  backdrop-filter: blur(12px);
  padding: 20px;
}
.uc-card {
  width: 100%;
  max-width: 680px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: #f8f7ff;
  border: 1px solid rgba(124, 111, 214, 0.25);
  border-radius: 24px;
  box-shadow: 0 28px 80px rgba(76, 68, 128, 0.2), 0 0 0 1px rgba(255, 255, 255, 0.8) inset;
  overflow: hidden;
}

/* Header */
.uc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 28px 18px;
  border-bottom: 1px solid rgba(124, 111, 214, 0.18);
  background: #eeecfb;
  flex-shrink: 0;
}
.uc-header-left { display: flex; align-items: center; gap: 14px; }
.uc-icon {
  font-size: 1.5rem;
  width: 46px; height: 46px;
  background: #e3dff9;
  border: 1px solid rgba(124, 111, 214, 0.3);
  border-radius: 14px;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}
.uc-title { margin: 0; font-size: 1.22rem; font-weight: 700; color: #3b3370; }
.uc-subtitle { margin: 3px 0 0; font-size: 0.8rem; color: #645e8c; }
.uc-close {
  background: transparent; border: none; color: #5548b0;
  font-size: 1.3rem; cursor: pointer; padding: 4px 10px; border-radius: 8px;
  transition: all 0.2s;
}
.uc-close:hover { background: #fee2e2; color: #b91c1c; }

/* Body */
.uc-body {
  flex: 1; overflow-y: auto; overflow-x: hidden;
  padding: 22px 28px;
  display: flex; flex-direction: column; gap: 10px;
}

/* Section labels */
.uc-label {
  display: flex; align-items: center; gap: 8px;
  font-size: 0.87rem; font-weight: 600; color: #3b3370;
}
.uc-badge {
  padding: 1px 7px; border-radius: 20px;
  font-size: 0.68rem; font-weight: 600;
}
.uc-badge.required { background: #f3e8ff; color: #7e22ce; border: 1px solid rgba(147, 51, 234, 0.28); }
.uc-badge.optional { background: #e6f2fd; color: #1e5fa8; border: 1px solid rgba(59, 130, 246, 0.25); }
.uc-file-count { margin-left: auto; font-size: 0.76rem; font-weight: 400; color: #645e8c; }

/* Fields */
.uc-field-group {
  display: flex; flex-direction: column; gap: 8px; margin-bottom: 6px;
}
.uc-input {
  width: 100%; padding: 10px 14px;
  background: #ffffff;
  border: 1px solid #d6d1f0;
  border-radius: 10px; color: #2b2648;
  font-size: 0.85rem; outline: none;
  transition: all 0.2s;
  box-sizing: border-box;
}
.uc-input:focus { border-color: #7c6fd6; background: #ffffff; box-shadow: 0 0 0 3px rgba(124, 111, 214, 0.14); }
.uc-input::placeholder { color: #8c86b0; }
.uc-textarea { resize: vertical; min-height: 56px; font-family: inherit; }

/* Drop zones */
.uc-dropzone {
  border: 2px dashed #c4bce8;
  border-radius: 14px;
  background: #f3f1fc;
  transition: border-color 0.2s, background 0.2s;
  cursor: default;
}
.uc-dropzone.drag-over { border-color: #7c6fd6; background: #e9e5fa; }
.uc-dropzone.has-files { border-style: solid; border-color: #b7ade6; }
.uc-gps-zone { cursor: pointer; }

/* Empty drop zone */
.uc-dz-empty {
  display: flex; flex-direction: column; align-items: center;
  gap: 5px; padding: 26px 20px; text-align: center;
}
.uc-gps-empty { padding: 16px 20px; }
.uc-dz-icon { font-size: 2rem; }
.uc-dz-text {
  margin: 0; font-size: 0.88rem; color: #3b3370; line-height: 1.5;
}
.uc-dz-text span { font-size: 0.78rem; color: #645e8c; }
.uc-dz-hint { margin: 0; font-size: 0.73rem; color: #847ea8; }
.uc-pick-btn {
  display: inline-flex; align-items: center;
  margin-top: 6px; padding: 7px 18px; border-radius: 20px;
  background: #7c6fd6; border: 1px solid #7c6fd6;
  color: #ffffff; font-size: 0.8rem; font-weight: 600; cursor: pointer;
  transition: all 0.2s;
}
.uc-pick-btn:hover { background: #6356c2; }
.uc-pick-btn.secondary {
  background: #ebe8fc;
  border-color: rgba(124, 111, 214, 0.35);
  color: #4c3fa8;
}
.uc-pick-btn.secondary:hover { background: #dfdafa; }
.uc-sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; }

/* Preview grid */
.uc-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(85px, 1fr));
  gap: 8px; padding: 12px;
}
.uc-thumb {
  position: relative; border-radius: 10px; overflow: hidden;
  background: #ffffff; border: 1px solid #dcd7f2;
  aspect-ratio: 1; display: flex; flex-direction: column;
}
.uc-thumb img { width: 100%; flex: 1; object-fit: cover; display: block; }
.uc-thumb-info { padding: 3px 5px; background: rgba(43, 38, 72, 0.78); display: flex; flex-direction: column; gap: 1px; }
.uc-thumb-name { font-size: 0.58rem; color: #f8f7ff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.uc-thumb-size { font-size: 0.52rem; color: #d8d4f2; }
.uc-thumb-remove {
  position: absolute; top: 4px; right: 4px;
  width: 18px; height: 18px; border-radius: 50%;
  background: rgba(239,68,68,0.88); border: none; color: white;
  font-size: 0.58rem; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  opacity: 0; transition: opacity 0.15s;
}
.uc-thumb:hover .uc-thumb-remove { opacity: 1; }
.uc-add-more {
  aspect-ratio: 1; border-radius: 10px;
  border: 2px dashed #c4bce8;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.6rem; color: #7c6fd6; cursor: pointer;
  transition: all 0.2s;
}
.uc-add-more:hover { border-color: #7c6fd6; color: #5548b0; background: #ebe8fc; }

/* GPS row */
.uc-gps-row { display: flex; align-items: center; gap: 12px; padding: 14px 16px; }
.uc-gps-icon { font-size: 1.4rem; }
.uc-gps-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.uc-gps-name { font-size: 0.87rem; font-weight: 600; color: #2b2648; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.uc-gps-size { font-size: 0.73rem; color: #645e8c; }
.uc-gps-remove {
  background: #fee2e2; border: 1px solid #fca5a5;
  border-radius: 8px; color: #b91c1c; padding: 4px 10px;
  cursor: pointer; font-size: 0.78rem; transition: all 0.2s; flex-shrink: 0;
}
.uc-gps-remove:hover { background: #fecaca; }

/* Error */
.uc-error {
  display: flex; align-items: center; gap: 8px;
  background: #fee2e2; border: 1px solid #fca5a5;
  border-radius: 10px; padding: 10px 14px; color: #b91c1c; font-size: 0.83rem;
}

/* Progress */
.uc-progress-wrap { display: flex; flex-direction: column; gap: 6px; }
.uc-progress-bar {
  height: 6px; border-radius: 6px;
  background: #e3dff9; overflow: hidden;
}
.uc-progress-fill {
  height: 100%; border-radius: 6px;
  background: #7c6fd6;
  transition: width 0.3s ease;
}
.uc-progress-label { font-size: 0.76rem; color: #645e8c; text-align: center; }

/* Success */
.uc-success {
  display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 12px; padding: 50px 20px; text-align: center;
}
.uc-success-icon { font-size: 3.2rem; animation: uc-pop 0.45s cubic-bezier(0.34,1.56,0.64,1); }
@keyframes uc-pop { from { transform: scale(0); } to { transform: scale(1); } }
.uc-success h3 { margin: 0; font-size: 1.25rem; color: #3b3370; }
.uc-success p { margin: 0; font-size: 0.85rem; color: #645e8c; max-width: 340px; }

/* Footer */
.uc-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 12px;
  padding: 15px 28px 20px; border-top: 1px solid rgba(124, 111, 214, 0.16);
  background: #f3f1fc;
  flex-shrink: 0;
}
.uc-btn-secondary {
  background: #ffffff; border: 1px solid #d6d1f0;
  color: #5548b0; padding: 9px 20px; border-radius: 20px;
  font-size: 0.83rem; font-weight: 600; cursor: pointer; transition: all 0.2s;
}
.uc-btn-secondary:hover { border-color: #7c6fd6; color: #3b3370; background: #eeecfb; }
.uc-btn-secondary:disabled { opacity: 0.4; cursor: not-allowed; }
.uc-btn-primary {
  display: inline-flex; align-items: center; gap: 8px;
  background: #7c6fd6;
  border: 1px solid #7c6fd6;
  color: #ffffff; padding: 9px 24px; border-radius: 20px;
  font-size: 0.87rem; font-weight: 700; cursor: pointer; transition: all 0.2s;
}
.uc-btn-primary:hover:not(:disabled) {
  background: #6356c2;
  border-color: #6356c2;
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(124, 111, 214, 0.32);
}
.uc-btn-primary:disabled { opacity: 0.42; cursor: not-allowed; transform: none; }
.uc-btn-primary.is-uploading { animation: uc-pulse 1.4s ease-in-out infinite; }
@keyframes uc-pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.68; } }

.uc-spinner {
  width: 14px; height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff; border-radius: 50%;
  animation: spin 0.7s linear infinite; flex-shrink: 0;
}

/* Transition */
.uc-fade-enter-active, .uc-fade-leave-active { transition: all 0.25s ease; }
.uc-fade-enter-from, .uc-fade-leave-to { opacity: 0; transform: scale(0.96); }
</style>
