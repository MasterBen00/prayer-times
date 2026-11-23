<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(defineProps<{ lightLabel?: string; darkLabel?: string }>(), {
  lightLabel: 'Switch to light theme',
  darkLabel: 'Switch to dark theme',
})
const storageKey = 'theme'
let savedTheme: string | null = null
try { savedTheme = localStorage.getItem(storageKey) } catch { /* The theme still works for this visit. */ }
const light = ref(savedTheme === 'light')
const label = computed(() => light.value ? props.darkLabel : props.lightLabel)

function applyTheme() {
  document.documentElement.dataset.theme = light.value ? 'light' : 'dark'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light.value ? '#f5f6fb' : '#07080d')
}

function toggleTheme() {
  light.value = !light.value
  applyTheme()
  try { localStorage.setItem(storageKey, light.value ? 'light' : 'dark') } catch { /* Storage is optional. */ }
}

applyTheme()
</script>

<template>
  <button class="theme-toggle" type="button" :aria-label="label" :title="label" @click="toggleTheme">
    <svg v-if="light" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z" />
    </svg>
    <svg v-else aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
      <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </svg>
  </button>
</template>
