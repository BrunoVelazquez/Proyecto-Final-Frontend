<script setup>
import { computed } from 'vue'

const props = defineProps({
  feature: { type: Object, default: null }, // { props: feature.properties, summary: { cat: count } }
  getCategoryColor: { type: Function, required: true },
  getImageUrl: { type: Function, required: true },
  canEditLocation: {
    type: Boolean,
    default: true
  }
})

defineEmits(['openEditor', 'moveMarker', 'close'])

const imageUrl = computed(() => {
  const url = props.feature ? props.getImageUrl(props.feature.props.image_name) : null
  if (!url) return null
  try {
    const urlObj = new URL(url, window.location.origin)
    urlObj.searchParams.set('res', 'thumb')
    return urlObj.toString()
  } catch (e) {
    return url.includes('?') ? `${url}&res=thumb` : `${url}?res=thumb`
  }
})

const summaryEntries = computed(() =>
  props.feature
    ? Object.entries(props.feature.summary).sort((a, b) => b[1] - a[1])
    : [],
)

const formattedCoords = computed(() => {
  const coords = props.feature?.coordinates
  const lat = coords?.[0] ?? props.feature?.props?.gps?.latitude
  const lon = coords?.[1] ?? props.feature?.props?.gps?.longitude
  if (lat == null || lon == null || Number.isNaN(Number(lat)) || Number.isNaN(Number(lon))) {
    return null
  }
  return `${Number(lat).toFixed(5)}, ${Number(lon).toFixed(5)}`
})

const captureTimestamp = computed(() => {
  const p = props.feature?.props
  return p?.gps?.timestamp || p?.timestamp || p?.captured_at || null
})
</script>

<template>
  <Transition name="slide-down">
    <div v-if="feature" class="marker-info-card">

      <!-- Image with floating close button -->
      <div class="mic-image-frame">
        <img :src="imageUrl" alt="Vista previa" class="mic-preview-img" />
        <button class="mic-close-btn" @click="$emit('close')" title="Cerrar">✕</button>
      </div>

      <div class="mic-body">
        <div v-if="formattedCoords || captureTimestamp" class="mic-meta">
          <div v-if="formattedCoords" class="mic-meta-row" title="Coordenadas (Lat, Lon)">
            <span class="mic-meta-label">Coordenadas:</span>
            <span class="mic-meta-val">{{ formattedCoords }}</span>
          </div>
          <div v-if="captureTimestamp" class="mic-meta-row" title="Fecha y hora de captura">
            <span class="mic-meta-label">Hora de registro:</span>
            <span class="mic-meta-val">{{ captureTimestamp }}</span>
          </div>
        </div>

        <p class="mic-total">
          Total detectados: <b>{{ feature.props.total_detections }}</b>
        </p>
        <ul class="mic-classes-list">
          <li v-for="[cat, count] in summaryEntries" :key="cat" class="mic-class-row">
            <span class="mic-dot" :style="{ background: getCategoryColor(cat) }"></span>
            <span class="mic-cat-name">{{ cat }}</span>
            <span class="mic-cat-count">{{ count }}</span>
          </li>
        </ul>
      </div>

      <div class="mic-action-row">
        <button class="mic-action-btn" @click="$emit('openEditor', feature.props)">
            Abrir editor
        </button>
        <button v-if="canEditLocation" class="mic-action-btn mic-move-btn" @click="$emit('moveMarker', feature.props)">
            Mover
        </button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.marker-info-card {
  width: 100%;
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* Image + floating close */
.mic-image-frame {
  position: relative;
  width: 100%;
  height: 110px;
  background: #eaeaea;
  overflow: hidden;
  flex-shrink: 0;
}
.mic-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mic-close-btn {
  position: absolute;
  top: 7px;
  right: 7px;
  background: rgba(229, 62, 62, 0.9);
  border: none;
  color: white;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  font-size: 13px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  transition: background 0.15s;
  backdrop-filter: blur(2px);
}
.mic-close-btn:hover {
  background: rgba(197, 48, 48, 1);
}

.mic-body {
  padding: 8px 14px 4px;
}
.mic-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  margin-bottom: 8px;
  background: #f4f3ff;
  border: 1px solid #e2def5;
  border-radius: 6px;
  font-size: 11px;
}
.mic-meta-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.mic-meta-label {
  color: #645e8c;
  font-weight: 600;
}
.mic-meta-val {
  color: #2b2648;
  font-family: ui-monospace, 'Cascadia Code', monospace;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mic-total {
  font-size: 12px;
  margin: 0 0 6px 0;
  color: #555;
}
.mic-classes-list {
  list-style: none;
  padding: 0;
  margin: 0;
  max-height: 90px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mic-class-row {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: #606266;
}
.mic-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.mic-cat-name {
  flex: 1;
}
.mic-cat-count {
  font-weight: bold;
  color: #7c6fd6;
}

.mic-action-row {
  display: flex;
  gap: 0;
  flex-shrink: 0;
  margin-top: 6px;
}

.mic-action-btn {
  flex: 1;
  background-color: #7c6fd6;
  color: #ffffff;
  border: none;
  padding: 10px 4px;
  font-weight: bold;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.mic-action-btn:hover {
  background-color: #6356c2;
  color: #ffffff;
}

.mic-move-btn {
  background-color: #ebe8fc;
  color: #4c3fa8;
  border-left: 1px solid rgba(124, 111, 214, 0.28);
}
.mic-move-btn:hover {
  background-color: #dfdafa;
  color: #3b3370;
}

/* Slide-in animation */
.slide-down-enter-active,
.slide-down-leave-active {
  transition: all 0.22s ease;
}
.slide-down-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
