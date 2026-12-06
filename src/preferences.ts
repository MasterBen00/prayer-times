import { defaults, methods, type Language, type Point, type Settings } from './calculation';
import districts from './districts.json';

export const districtList = districts;
export const districtDefault = districts.find(district => district.name === 'Dhaka')!;
export const storageKey = 'prayer-companion-v1';
export const bounds = { south: 20.5, north: 26.8, west: 88, east: 92.8 };

export function validPoint(value: unknown): value is Point {
  if (value === null || typeof value !== 'object' || !('latitude' in value) || !('longitude' in value)) return false;
  const { latitude, longitude } = value;
  return typeof latitude === 'number' && latitude >= bounds.south && latitude <= bounds.north
    && typeof longitude === 'number' && longitude >= bounds.west && longitude <= bounds.east;
}

// Version 2 changed the default Hijri shift from 0 to -1 to match Bangladesh moon sighting.
// Older saves stored every setting, so a saved 0 there means "never changed" and takes the new default.
export const preferencesVersion = 2;

export type Preferences = { version: number; location: string; manual: Point; settings: Settings; language: Language; banglaNumerals: boolean };

function integer(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export function loadPreferences(): Preferences {
  const fallback: Preferences = {
    version: preferencesVersion, location: districtDefault.id, manual: { latitude: 23.7115, longitude: 90.4111 },
    settings: { ...defaults }, language: 'en', banglaNumerals: false,
  };
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    const raw = stored.settings ?? {};
    const legacy = stored.version !== preferencesVersion;
    return {
      version: preferencesVersion,
      location: stored.location === 'manual' || districts.some(d => d.id === stored.location) ? stored.location : fallback.location,
      manual: validPoint(stored.manual) ? stored.manual : fallback.manual,
      language: stored.language === 'bn' ? 'bn' : fallback.language,
      banglaNumerals: stored.banglaNumerals === true,
      settings: {
        method: Object.hasOwn(methods, raw.method) ? raw.method : defaults.method,
        madhab: raw.madhab === 'standard' ? 'standard' : defaults.madhab,
        fajr: integer(raw.fajr, defaults.fajr, -30, 30),
        maghrib: integer(raw.maghrib, defaults.maghrib, -30, 30),
        sehri: integer(raw.sehri, defaults.sehri, -30, 0),
        iftar: integer(raw.iftar, defaults.iftar, 0, 30),
        hijri: legacy && raw.hijri === 0 ? defaults.hijri : integer(raw.hijri, defaults.hijri, -2, 2),
      },
    };
  } catch {
    return fallback;
  }
}
