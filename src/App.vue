<script setup lang="ts">
import ThemeToggle from './ThemeToggle.vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { bearing, clockTime, countdown, defaults, displayDigits, fullDate, hijriDate, hijriMonth, localDay, nextMeal, nextPrayerName, prayerNames, schedule, shiftDay, shortDate, untilNextSecond, weekday, zone } from './calculation';
import { calendarFile, exportNames, type ExportName } from './ics';
import { messages } from './messages';
import { bounds, districtDefault, districtList, loadPreferences, storageKey, validPoint } from './preferences';

const query = new URLSearchParams(location.search);
const isWidget = query.get('view') === 'widget';
const compact = isWidget || query.get('view') === 'compact';
const pinnedDistrict = isWidget ? districtList.find(district => district.id === query.get('district')) : undefined;
const preferences = ref(loadPreferences());
const language = computed(() => preferences.value.language);
const labels = computed(() => messages[language.value]);
const digits = (value: string | number) => displayDigits(value, preferences.value.banglaNumerals);
const clock = (instant: number) => digits(clockTime(instant));
const full = (day: string) => fullDate(day, language.value, preferences.value.banglaNumerals);
const short = (day: string) => shortDate(day, language.value, preferences.value.banglaNumerals);
watch(language, value => { document.documentElement.lang = value; }, { immediate: true });
const manualDraft = ref({ ...preferences.value.manual });
const settingsDraft = ref({ ...preferences.value.settings });
const now = ref(new Date());
const customDay = ref('');
const today = computed(() => localDay(now.value));
const selectedDay = computed(() => customDay.value || today.value);
const district = computed(() => pinnedDistrict ?? districtList.find(d => d.id === preferences.value.location) ?? districtDefault);
const manual = computed(() => !pinnedDistrict && preferences.value.location === 'manual');
const point = computed(() => manual.value ? preferences.value.manual : district.value);
const locationName = computed(() => manual.value ? labels.value.manual : language.value === 'bn' ? district.value.bn : district.value.name);
const settings = computed(() => preferences.value.settings);
const dayTimes = computed(() => schedule(selectedDay.value, point.value, settings.value));
const todayTimes = computed(() => selectedDay.value === today.value ? dayTimes.value : schedule(today.value, point.value, settings.value));
const tomorrowTimes = computed(() => schedule(shiftDay(today.value, 1), point.value, settings.value));
const nextIftar = computed(() => nextMeal('iftar', now.value, todayTimes.value, tomorrowTimes.value));
const nextSehri = computed(() => nextMeal('sehri', now.value, todayTimes.value, tomorrowTimes.value));
const upcomingPrayer = computed(() => selectedDay.value === today.value ? nextPrayerName(now.value, dayTimes.value) : undefined);
const calendar = computed(() => hijriMonth(selectedDay.value, settings.value.hijri, language.value, preferences.value.banglaNumerals));
const selectedHijri = computed(() => hijriDate(selectedDay.value, settings.value.hijri, language.value));
const qibla = computed(() => Math.round(bearing(point.value)));
const manualError = ref(false);
const message = ref<'coordinatesApplied' | 'settingsSaved'>();
const canStore = ref(true);
const widgetPath = computed(() => '/?view=widget' + (manual.value ? '' : '&district=' + district.value.id));
const widgetLink = computed(() => `<iframe src="${widgetPath.value.replaceAll('&', '&amp;')}" title="Prayer times" width="420" height="600" style="max-width:100%;border:0"></iframe>`);
const minimumDay = '1901-01-01';
const maximumDay = '2099-12-31';
const monthlyTimes = computed(() => calendar.value.days
  .filter(day => day >= minimumDay && day <= maximumDay)
  .map(day => ({ day, times: schedule(day, point.value, settings.value) })));
function printTimetable() { window.print(); }
const exportChoice = ref<ExportName[]>(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
const exportAlarm = ref<number | null>(null);
const exportLabels = computed(() => ({ ...labels.value.labels, sehri: labels.value.sehriEnds, iftar: labels.value.iftar }));
const exportedTitle = ref('');
function exportCalendar() {
  const text = labels.value;
  const file = calendarFile({
    days: monthlyTimes.value,
    names: exportNames.filter(name => exportChoice.value.includes(name)),
    title: text.title + ' · ' + calendar.value.title,
    labels: exportLabels.value,
    description: [locationName.value, text.methods[settings.value.method], digits(settings.value.madhab === 'hanafi' ? text.hanafi : text.standard)].join(' · ') + '\n' + text.estimate,
    place: manual.value ? 'manual' : district.value.id,
    alarmMinutes: exportAlarm.value,
    now: new Date(),
  });
  const url = URL.createObjectURL(new Blob([file], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'prayer-times-' + calendar.value.days[0] + '.ics';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  exportedTitle.value = calendar.value.title;
}
const adjustmentFields = [
  { key: 'fajr', min: -30, max: 30 },
  { key: 'maghrib', min: -30, max: 30 },
  { key: 'sehri', min: -30, max: 0 },
  { key: 'iftar', min: 0, max: 30 },
  { key: 'hijri', min: -2, max: 2 },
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
    manualError.value = true;
    return;
  }
  preferences.value.manual = { ...manualDraft.value };
  manualError.value = false;
  message.value = 'coordinatesApplied';
}
function saveSettings() {
  preferences.value.settings = { ...settingsDraft.value };
  message.value = 'settingsSaved';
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
      <a class="brand" href="/"><span class="moon" aria-hidden="true"></span>{{ labels.brand }}</a>
      <div class="header-actions">
        <a :href="compact ? '/' : '/?view=compact'">{{ compact ? labels.full : labels.compact }}</a>
        <ThemeToggle :light-label="labels.lightTheme" :dark-label="labels.darkTheme" />
      </div>
    </header>

    <div v-if="!isWidget" class="language-tools">
      <label>{{ labels.language }}
        <select v-model="preferences.language">
          <option value="en" lang="en">English</option>
          <option value="bn" lang="bn">বাংলা</option>
        </select>
      </label>
      <label><input v-model="preferences.banglaNumerals" type="checkbox"> {{ labels.numerals }}</label>
    </div>

    <div class="introduction">
      <div>
        <h1>{{ labels.title }}</h1>
        <p>{{ locationName }} · {{ zone }} · {{ labels.calculatedTimetable }}</p>
      </div>
      <div v-if="!compact" class="date-tools">
        <label class="sr-only" for="district">{{ labels.district }}</label>
        <select id="district" v-model="preferences.location">
          <option v-for="item in districtList" :key="item.id" :value="item.id">{{ language === 'bn' ? item.bn : item.name + ' · ' + item.bn }}</option>
          <option value="manual">{{ labels.enterCoordinates }}</option>
        </select>
        <div class="date-controls">
          <label class="sr-only" for="schedule-date">{{ labels.date }}</label>
          <input id="schedule-date" type="date" :value="selectedDay" :min="minimumDay" :max="maximumDay" required @change="changeDate">
          <button type="button" :aria-label="labels.previousDay" :disabled="selectedDay <= minimumDay" @click="selectDay(shiftDay(selectedDay, -1))"><span class="chevron previous"></span></button>
          <button type="button" :aria-label="labels.nextDay" :disabled="selectedDay >= maximumDay" @click="selectDay(shiftDay(selectedDay, 1))"><span class="chevron"></span></button>
          <button v-if="selectedDay !== today" type="button" @click="selectDay(today)">{{ labels.today }}</button>
        </div>
      </div>
    </div>

    <form v-if="manual && !compact" class="panel manual-form" @submit.prevent="saveManual">
      <label>{{ labels.latitude }} <input v-model.number="manualDraft.latitude" type="number" required :min="bounds.south" :max="bounds.north" step="any"></label>
      <label>{{ labels.longitude }} <input v-model.number="manualDraft.longitude" type="number" required :min="bounds.west" :max="bounds.east" step="any"></label>
      <button type="submit">{{ labels.applyCoordinates }}</button>
      <p>{{ digits(labels.bounds) }}</p>
      <p v-if="manualError" role="alert">{{ labels.invalidCoordinates }}</p>
    </form>
    <p v-if="!canStore" role="status">{{ labels.storageError }}</p>

    <section class="countdowns" :aria-label="labels.countdowns">
      <div>
        <h2>{{ labels.nextIftar }}</h2>
        <strong class="countdown" role="timer">{{ digits(countdown(nextIftar, now)) }}</strong>
        <span>{{ clock(nextIftar) }} · {{ short(localDay(new Date(nextIftar))) }}</span>
      </div>
      <div>
        <h2>{{ labels.nextSehri }}</h2>
        <strong class="countdown" role="timer">{{ digits(countdown(nextSehri, now)) }}</strong>
        <span>{{ clock(nextSehri) }} · {{ short(localDay(new Date(nextSehri))) }}</span>
      </div>
    </section>

    <div class="daily">
      <section class="panel">
        <h2 class="rule-heading">{{ labels.salah }}</h2>
        <p class="day-label">{{ full(selectedDay) }}</p>
        <dl class="timetable">
          <div v-for="name in prayerNames" :key="name">
            <dt>{{ labels.labels[name] }} <span v-if="name === upcomingPrayer" class="next-prayer-label">{{ labels.nextPrayer }}</span></dt>
            <dd><time :datetime="new Date(dayTimes[name]).toISOString()">{{ clock(dayTimes[name]) }}</time></dd>
          </div>
        </dl>
        <p v-if="selectedDay === today && !upcomingPrayer" class="day-label">
          <strong>{{ labels.nextPrayer }}</strong> · {{ labels.labels.fajr }}
          <time :datetime="new Date(tomorrowTimes.fajr).toISOString()">{{ clock(tomorrowTimes.fajr) }}</time>
          · {{ short(shiftDay(today, 1)) }}
        </p>
        <p v-if="!compact" class="day-label">{{ labels.sehriEnds }} {{ clock(dayTimes.sehri) }} · {{ labels.iftar }} {{ clock(dayTimes.iftar) }}</p>
      </section>

      <section v-if="!compact" class="panel compass-panel">
        <h2 class="rule-heading">{{ labels.qibla }}</h2>
        <div class="compass" aria-hidden="true">
          <div class="dial"></div>
          <div class="rose"></div>
          <span v-for="(direction, index) in ['north', 'east', 'south', 'west']" :key="direction" :class="direction">{{ labels.compass[index] }}</span>
          <div class="needle" :style="{ transform: 'rotate(' + qibla + 'deg)' }"></div>
        </div>
        <p><strong>{{ digits(qibla) }}°</strong> {{ labels.north }}</p>
      </section>
    </div>

    <template v-if="!compact">
      <section class="panel calendar">
        <h2 class="rule-heading">{{ labels.calendar }}</h2>
        <div class="calendar-layout">
          <div>
            <div class="month-picker">
              <button type="button" :aria-label="labels.previousMonth" :disabled="calendar.days[0] <= minimumDay" @click="stepMonth(-1)"><span class="chevron previous"></span></button>
              <h3>{{ calendar.title }}</h3>
              <button type="button" :aria-label="labels.nextMonth" :disabled="calendar.days.at(-1)! >= maximumDay" @click="stepMonth(1)"><span class="chevron"></span></button>
            </div>
            <p class="day-label">{{ labels.selectedHijri(digits(selectedHijri.day) + ' ' + selectedHijri.month) }}</p>
            <p>{{ labels.moon }}</p>
            <button type="button" @click="printTimetable">{{ labels.printTimetable }}</button>
          </div>
          <div class="calendar-grid">
            <span v-for="name in labels.weekdays" :key="name" class="weekday">{{ name }}</span>
            <span v-for="spacer in weekday(calendar.days[0])" :key="'blank' + spacer" aria-hidden="true"></span>
            <button v-for="(date, index) in calendar.days" :key="date" type="button"
              :aria-pressed="date === selectedDay" :aria-label="digits(index + 1) + ' ' + calendar.title + ', ' + full(date)"
              :disabled="date < minimumDay || date > maximumDay" @click="selectDay(date)">
              {{ digits(index + 1) }}<small>{{ short(date) }}</small>
            </button>
          </div>
        </div>
      </section>

      <section class="print-timetable">
        <h1>{{ labels.monthlyTimetable }} · {{ calendar.title }}</h1>
        <p>{{ locationName }}<template v-if="manual"> ({{ digits(point.latitude) }}, {{ digits(point.longitude) }})</template>
          · {{ labels.methods[settings.method] }} · {{ settings.madhab === 'hanafi' ? labels.hanafi : labels.standard }} · {{ zone }}
        </p>
        <p>{{ adjustmentFields.map(({ key }) => labels.adjustments[key] + ' ' + digits(settings[key])).join(' · ') }}</p>
        <table>
          <thead><tr>
            <th scope="col">{{ labels.date }}</th>
            <th v-for="name in prayerNames" :key="name" scope="col">{{ labels.labels[name] }}</th>
            <th scope="col">{{ labels.sehriEnds }}</th>
            <th scope="col">{{ labels.iftar }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="{ day, times } in monthlyTimes" :key="day">
              <th scope="row"><time :datetime="day">{{ short(day) }}</time></th>
              <td v-for="name in prayerNames" :key="name">{{ clock(times[name]) }}</td>
              <td>{{ clock(times.sehri) }}</td><td>{{ clock(times.iftar) }}</td>
            </tr>
          </tbody>
        </table>
        <p>{{ labels.estimate }}</p>
      </section>
      <details class="panel settings">
        <summary><span class="rule-heading">{{ labels.exportCalendar }}</span></summary>
        <p>{{ labels.exportHelp(calendar.title, locationName) }}</p>
        <form class="calendar-export" @submit.prevent="exportCalendar">
          <fieldset>
            <legend>{{ labels.exportPrayers }}</legend>
            <label v-for="name in exportNames" :key="name"><input v-model="exportChoice" type="checkbox" :value="name"> {{ exportLabels[name] }}</label>
          </fieldset>
          <label>{{ labels.exportAlarm }}
            <select v-model="exportAlarm">
              <option :value="null">{{ labels.noAlarm }}</option>
              <option :value="0">{{ labels.alarmAtTime }}</option>
              <option v-for="minutes in [5, 10, 15, 30]" :key="minutes" :value="minutes">{{ digits(labels.alarmBefore(minutes)) }}</option>
            </select>
          </label>
          <button type="submit" class="primary" :disabled="!exportChoice.length || !monthlyTimes.length">{{ labels.downloadCalendar }}</button>
        </form>
        <p>{{ labels.exportNote }}</p>
        <p v-if="exportedTitle" class="notice" role="status">{{ labels.calendarCreated(exportedTitle) }}</p>
      </details>

      <details class="panel settings">
        <summary><span class="rule-heading">{{ labels.settings }}</span></summary>
        <p>{{ labels.estimate }}</p>
        <form class="settings-form" @submit.prevent="saveSettings">
          <label>{{ labels.method }}
            <select v-model="settingsDraft.method">
              <option v-for="(label, key) in labels.methods" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
          <label>{{ labels.asr }}
            <select v-model="settingsDraft.madhab">
              <option value="hanafi">{{ digits(labels.hanafi) }}</option>
              <option value="standard">{{ digits(labels.standard) }}</option>
            </select>
          </label>
          <label v-for="field in adjustmentFields" :key="field.key">{{ labels.adjustments[field.key] }}
            <input v-model.number="settingsDraft[field.key]" type="number" required step="1" :min="field.min" :max="field.max">
          </label>
          <div class="actions"><button type="submit" class="primary">{{ labels.apply }}</button><button type="button" @click="resetSettings">{{ labels.reset }}</button></div>
        </form>
        <p>{{ labels.hijriSettings }}</p>
      </details>

      <details class="panel settings">
        <summary><span class="rule-heading">{{ labels.installOrEmbed }}</span></summary>
        <button v-if="installPrompt" class="primary" type="button" @click="install">{{ labels.install }}</button>
        <p>{{ labels.installHelp }}</p>
        <p>{{ labels.offlineHelp }}</p>
        <label for="embed-code">{{ labels.embed }} · {{ locationName }}</label>
        <textarea id="embed-code" rows="3" :value="widgetLink" readonly @focus="($event.target as HTMLTextAreaElement).select()"></textarea>
        <a :href="widgetPath">{{ labels.openWidget }}</a>
      </details>
    </template>
    <p v-if="message" class="notice" role="status">{{ labels[message] }}</p>
  </main>
</template>

