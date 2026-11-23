<script setup lang="ts">
import ThemeToggle from './ThemeToggle.vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { bearing, clockTime, countdown, defaults, fullDate, hijriDate, hijriMonth, localDay, methods, nextMeal, prayerNames, schedule, shiftDay, shortDate, untilNextSecond, weekday, zone } from './calculation';
import { bounds, districtDefault, districtList, loadPreferences, storageKey, validPoint } from './preferences';

const query = new URLSearchParams(location.search);
const isWidget = query.get('view') === 'widget';
const compact = isWidget || query.get('view') === 'compact';
const pinnedDistrict = isWidget ? districtList.find(district => district.id === query.get('district')) : undefined;
const preferences = ref(loadPreferences());
const manualDraft = ref({ ...preferences.value.manual });
const settingsDraft = ref({ ...preferences.value.settings });
const now = ref(new Date());
const customDay = ref('');
const today = computed(() => localDay(now.value));
const selectedDay = computed(() => customDay.value || today.value);
const district = computed(() => pinnedDistrict ?? districtList.find(d => d.id === preferences.value.location) ?? districtDefault);
const manual = computed(() => !pinnedDistrict && preferences.value.location === 'manual');
const point = computed(() => manual.value ? preferences.value.manual : district.value);
const locationName = computed(() => manual.value ? 'Manual location' : district.value.name);
const settings = computed(() => preferences.value.settings);
const dayTimes = computed(() => schedule(selectedDay.value, point.value, settings.value));
const todayTimes = computed(() => selectedDay.value === today.value ? dayTimes.value : schedule(today.value, point.value, settings.value));
const tomorrowTimes = computed(() => schedule(shiftDay(today.value, 1), point.value, settings.value));
const nextIftar = computed(() => nextMeal('iftar', now.value, todayTimes.value, tomorrowTimes.value));
const nextSehri = computed(() => nextMeal('sehri', now.value, todayTimes.value, tomorrowTimes.value));
const calendar = computed(() => hijriMonth(selectedDay.value, settings.value.hijri));
const selectedHijri = computed(() => hijriDate(selectedDay.value, settings.value.hijri));
const qibla = computed(() => Math.round(bearing(point.value)));
const manualError = ref('');
const message = ref('');
const canStore = ref(true);
const widgetPath = computed(() => '/?view=widget' + (manual.value ? '' : '&district=' + district.value.id));
const widgetLink = computed(() => `<iframe src="${widgetPath.value.replaceAll('&', '&amp;')}" title="Prayer times" width="420" height="600" style="max-width:100%;border:0"></iframe>`);
const minimumDay = '1901-01-01';
const maximumDay = '2099-12-31';
const labels = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const adjustmentFields = [
  { key: 'fajr', label: 'Fajr offset (minutes)', min: -30, max: 30 },
  { key: 'maghrib', label: 'Maghrib offset (minutes)', min: -30, max: 30 },
  { key: 'sehri', label: 'Sehri offset from Fajr (minutes)', min: -30, max: 0 },
  { key: 'iftar', label: 'Iftar offset from Maghrib (minutes)', min: 0, max: 30 },
  { key: 'hijri', label: 'Hijri date shift (days)', min: -2, max: 2 },
] as const;

function selectDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < minimumDay || day > maximumDay) return;
  customDay.value = day === today.value ? '' : day;
}
function changeDate(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.validity.valid) selectDay(input.value);
  input.value = selectedDay.value;
}
function stepMonth(direction: number) {
  const days = calendar.value.days;
  selectDay(direction < 0 ? shiftDay(days[0], -1) : shiftDay(days[days.length - 1], 1));
}
function saveManual() {
  if (!validPoint(manualDraft.value)) {
    manualError.value = 'Enter coordinates within the displayed Bangladesh range.';
    return;
  }
  preferences.value.manual = { ...manualDraft.value };
  manualError.value = '';
  message.value = 'Manual coordinates applied.';
}
function saveSettings() {
  preferences.value.settings = { ...settingsDraft.value };
  message.value = 'Calculation settings saved.';
}
function resetSettings() {
  settingsDraft.value = { ...defaults };
  saveSettings();
}
watch(preferences, (value) => {
  try {
    const json = JSON.stringify(value);
    if (localStorage.getItem(storageKey) !== json) localStorage.setItem(storageKey, json);
  } catch {
    canStore.value = false;
  }
}, { deep: true });

type InstallPrompt = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
const installPrompt = ref<InstallPrompt | null>(null);
function captureInstall(event: Event) {
  event.preventDefault();
  installPrompt.value = event as InstallPrompt;
}
async function install() {
  const prompt = installPrompt.value;
  if (!prompt) return;
  await prompt.prompt();
  await prompt.userChoice;
  installPrompt.value = null;
}
function refreshClock() { now.value = new Date(); }
let timer: number;
function tick() {
  refreshClock();
  timer = window.setTimeout(tick, untilNextSecond(+now.value));
}
const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
// Another tab saved preferences. Adopt them so this tab does not later write
// its stale copy back, and refresh any form draft the user has not edited.
function refreshPreferences(event: StorageEvent) {
  if (event.key !== storageKey) return;
  const previous = preferences.value;
  const next = loadPreferences();
  if (same(manualDraft.value, previous.manual)) manualDraft.value = { ...next.manual };
  if (same(settingsDraft.value, previous.settings)) settingsDraft.value = { ...next.settings };
  preferences.value = next;
}
onMounted(() => {
  tick();
  document.addEventListener('visibilitychange', refreshClock);
  window.addEventListener('beforeinstallprompt', captureInstall);
  window.addEventListener('storage', refreshPreferences);
});
onUnmounted(() => {
  window.clearTimeout(timer);
  document.removeEventListener('visibilitychange', refreshClock);
  window.removeEventListener('beforeinstallprompt', captureInstall);
  window.removeEventListener('storage', refreshPreferences);
});
</script>

<template>
  <main class="shell" :class="{ compact, widget: isWidget }">
    <header v-show="!isWidget" class="masthead">
      <a class="brand" href="/"><span class="moon" aria-hidden="true"></span>Prayer Companion</a>
      <div class="header-actions">
        <a :href="compact ? '/' : '/?view=compact'">{{ compact ? 'Full timetable' : 'Compact view' }}</a>
        <ThemeToggle />
      </div>
    </header>

    <div class="introduction">
      <div>
        <h1>Prayer times</h1>
        <p>{{ locationName }} · {{ zone }} · Calculated timetable</p>
      </div>
      <div v-if="!compact" class="date-tools">
        <label class="sr-only" for="district">Bangladesh district</label>
        <select id="district" v-model="preferences.location">
          <option v-for="item in districtList" :key="item.id" :value="item.id">{{ item.name }} · {{ item.bn }}</option>
          <option value="manual">Enter coordinates</option>
        </select>
        <div class="date-controls">
          <label class="sr-only" for="schedule-date">Schedule date</label>
          <input id="schedule-date" type="date" :value="selectedDay" :min="minimumDay" :max="maximumDay" required @change="changeDate">
          <button type="button" aria-label="Previous day" :disabled="selectedDay <= minimumDay" @click="selectDay(shiftDay(selectedDay, -1))"><span class="chevron previous"></span></button>
          <button type="button" aria-label="Next day" :disabled="selectedDay >= maximumDay" @click="selectDay(shiftDay(selectedDay, 1))"><span class="chevron"></span></button>
          <button v-if="selectedDay !== today" type="button" @click="selectDay(today)">Today</button>
        </div>
      </div>
    </div>

    <form v-if="manual && !compact" class="panel manual-form" @submit.prevent="saveManual">
      <label>Latitude <input v-model.number="manualDraft.latitude" type="number" required :min="bounds.south" :max="bounds.north" step="any"></label>
      <label>Longitude <input v-model.number="manualDraft.longitude" type="number" required :min="bounds.west" :max="bounds.east" step="any"></label>
      <button type="submit">Apply coordinates</button>
      <p>Bangladesh area only (20.5–26.8° N, 88–92.8° E).</p>
      <p v-if="manualError" role="alert">{{ manualError }}</p>
    </form>
    <p v-if="!canStore" role="status">This browser blocked saving. Your changes last until you close or reload the page.</p>

    <section class="countdowns" aria-label="Live fasting countdowns">
      <div>
        <h2>Next Iftar</h2>
        <strong class="countdown" role="timer">{{ countdown(nextIftar, now) }}</strong>
        <span>{{ clockTime(nextIftar) }} · {{ shortDate(localDay(new Date(nextIftar))) }}</span>
      </div>
      <div>
        <h2>Next Sehri end</h2>
        <strong class="countdown" role="timer">{{ countdown(nextSehri, now) }}</strong>
        <span>{{ clockTime(nextSehri) }} · {{ shortDate(localDay(new Date(nextSehri))) }}</span>
      </div>
    </section>

    <div class="daily">
      <section class="panel">
        <h2 class="rule-heading">Daily Salah</h2>
        <p class="day-label">{{ fullDate(selectedDay) }}</p>
        <dl class="timetable">
          <div v-for="name in prayerNames" :key="name">
            <dt>{{ labels[name] }}</dt>
            <dd><time :datetime="new Date(dayTimes[name]).toISOString()">{{ clockTime(dayTimes[name]) }}</time></dd>
          </div>
        </dl>
        <p v-if="!compact" class="day-label">Sehri ends {{ clockTime(dayTimes.sehri) }} · Iftar {{ clockTime(dayTimes.iftar) }}</p>
      </section>

      <section v-if="!compact" class="panel compass-panel">
        <h2 class="rule-heading">Qibla</h2>
        <div class="compass" aria-hidden="true">
          <div class="dial"></div>
          <div class="rose"></div>
          <span class="north">N</span><span class="east">E</span><span class="south">S</span><span class="west">W</span>
          <div class="needle" :style="{ transform: 'rotate(' + qibla + 'deg)' }"></div>
        </div>
        <p><strong>{{ qibla }}°</strong> from true north</p>
      </section>
    </div>

    <template v-if="!compact">
      <section class="panel calendar">
        <h2 class="rule-heading">Hijri calendar</h2>
        <div class="calendar-layout">
          <div>
            <div class="month-picker">
              <button type="button" aria-label="Previous Hijri month" :disabled="calendar.days[0] <= minimumDay" @click="stepMonth(-1)"><span class="chevron previous"></span></button>
              <h3>{{ calendar.title }}</h3>
              <button type="button" aria-label="Next Hijri month" :disabled="calendar.days.at(-1)! >= maximumDay" @click="stepMonth(1)"><span class="chevron"></span></button>
            </div>
            <p class="day-label">Calculated · {{ selectedHijri.day }} {{ selectedHijri.month }} selected</p>
            <p>Local moon sighting may differ. Adjust the date in Calculation settings.</p>
          </div>
          <div class="calendar-grid">
            <span v-for="name in weekdays" :key="name" class="weekday">{{ name }}</span>
            <span v-for="spacer in weekday(calendar.days[0])" :key="'blank' + spacer" aria-hidden="true"></span>
            <button v-for="(date, index) in calendar.days" :key="date" type="button"
              :aria-pressed="date === selectedDay" :aria-label="index + 1 + ' ' + calendar.title + ', ' + fullDate(date)"
              :disabled="date < minimumDay || date > maximumDay" @click="selectDay(date)">
              {{ index + 1 }}<small>{{ shortDate(date) }}</small>
            </button>
          </div>
        </div>
      </section>

      <details class="panel settings">
        <summary><span class="rule-heading">Calculation settings</span></summary>
        <p>Times are estimates for the selected district point. Local timetables may use different locations, angles, or buffers. Check your mosque or the published district timetable.</p>
        <form class="settings-form" @submit.prevent="saveSettings">
          <label>Calculation method
            <select v-model="settingsDraft.method">
              <option v-for="(label, key) in methods" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
          <label>Asr convention
            <select v-model="settingsDraft.madhab">
              <option value="hanafi">Hanafi · factor 2</option>
              <option value="standard">Standard · factor 1</option>
            </select>
          </label>
          <label v-for="field in adjustmentFields" :key="field.key">{{ field.label }}
            <input v-model.number="settingsDraft[field.key]" type="number" required step="1" :min="field.min" :max="field.max">
          </label>
          <div class="actions"><button type="submit" class="primary">Apply settings</button><button type="button" @click="resetSettings">Reset defaults</button></div>
        </form>
        <p>The calculated Hijri calendar uses civil dates in Bangladesh. A negative shift moves the displayed Hijri date earlier. Adjustments affect this device.</p>
      </details>

      <details class="panel settings">
        <summary><span class="rule-heading">Install or embed</span></summary>
        <button v-if="installPrompt" class="primary" type="button" @click="install">Install app</button>
        <p>Open your browser menu and choose Install app or Add to Home Screen. Where supported, use the app icon’s Compact prayer times shortcut. The Compact view link also opens it directly.</p>
        <p>The app prepares its offline files after the first online visit. The widget is designed for an iframe on this app’s origin.</p>
        <label for="embed-code">Embed code for {{ locationName }}</label>
        <textarea id="embed-code" rows="3" :value="widgetLink" readonly @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
        <a :href="widgetPath">Open widget view</a>
      </details>
    </template>
    <p v-if="message" class="notice" role="status">{{ message }}</p>
  </main>
</template>

