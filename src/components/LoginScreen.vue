<script setup>
import { ref } from 'vue'
import { api } from '../api/api.js'

const emit = defineEmits(['success'])

const mail = ref('brunovelazquez327@gmail.com')
const password = ref('mypassword')
const error = ref('')
const loading = ref(false)

async function doLogin() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.post('/api/auth/login/', {
      mail: mail.value,
      password: password.value
    })
    if (data.error || data.detail) {
      throw new Error(data.error ?? data.detail)
    }
    const token = data.token ?? data.access ?? data.access_token
    if (!token) {
      throw new Error('La respuesta de inicio de sesión no contiene un token.')
    }

    localStorage.setItem('token', token)
    if (data.user) {
      localStorage.setItem('user', JSON.stringify(data.user))
    }
    emit('success')
  } catch (err) {
    error.value =
      err.response?.data?.detail ??
      err.response?.data?.error ??
      (err.message && err.message !== 'Network Error' ? err.message : null) ??
      (err.code === 'ECONNABORTED'
        ? 'El servidor tardó demasiado en responder.'
        : 'Error al iniciar sesión. Verifica tus credenciales.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-backdrop">
    <div class="login-card">
      <div class="login-header">
        <h2>Iniciar Sesión</h2>
        <p>Bienvenido al sistema de análisis de campañas</p>
      </div>

      <div class="login-body">
        <div v-if="error" class="error-banner">
          <span>⚠</span> {{ error }}
        </div>

        <form @submit.prevent="doLogin" class="login-form">
          <div class="field-group">
            <label>Correo Electrónico</label>
            <input type="email" v-model="mail" required class="login-input" placeholder="correo@ejemplo.com" />
          </div>

          <div class="field-group">
            <label>Contraseña</label>
            <input type="password" v-model="password" required class="login-input" placeholder="••••••••" />
          </div>

          <button type="submit" class="login-btn" :disabled="loading">
            <span v-if="loading" class="spinner-ring"></span>
            {{ loading ? 'Iniciando...' : 'Ingresar' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(76, 68, 128, 0.35);
  backdrop-filter: blur(12px);
  padding: 20px;
}

.login-card {
  width: 100%;
  max-width: 420px;
  background: #f8f7ff;
  border: 1px solid rgba(124, 111, 214, 0.24);
  border-radius: 20px;
  box-shadow: 0 28px 70px rgba(76, 68, 128, 0.18), 0 0 0 1px rgba(255, 255, 255, 0.8) inset;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.login-header {
  padding: 32px 32px 20px;
  text-align: center;
  background: #eeecfb;
  border-bottom: 1px solid rgba(124, 111, 214, 0.18);
}

.login-header h2 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 700;
  color: #3b3370;
}

.login-header p {
  margin: 8px 0 0;
  font-size: 0.9rem;
  color: #645e8c;
}

.login-body {
  padding: 32px;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field-group label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #3b3370;
}

.login-input {
  width: 100%;
  padding: 12px 14px;
  background: #ffffff;
  border: 1px solid #d6d1f0;
  border-radius: 10px;
  color: #2b2648;
  font-size: 0.95rem;
  outline: none;
  transition: all 0.2s;
  box-sizing: border-box;
}

.login-input:focus {
  border-color: #7c6fd6;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(124, 111, 214, 0.16);
}

.login-btn {
  margin-top: 10px;
  width: 100%;
  padding: 12px;
  border-radius: 10px;
  background: #7c6fd6;
  color: #ffffff;
  font-size: 1rem;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 10px;
}

.login-btn:hover:not(:disabled) {
  background: #6356c2;
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(124, 111, 214, 0.3);
}

.login-btn:disabled {
  background: rgba(124, 111, 214, 0.45);
  cursor: not-allowed;
}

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
  margin-bottom: 20px;
}

.spinner-ring {
  display: inline-block;
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
