import { RoomCity } from '../types';
import { findOrCreateCity, PRESET_CITIES } from '../config/cities';

export interface DetectedLocation {
  city: RoomCity;
  detected: boolean;
  provider: string;
}

async function fetchWithTimeout(url: string, ms = 4200): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Privacy-safe IP geolocation (city/region/country only, never street address or GPS).
 * Uses multi-provider HTTPS failover so it works smoothly on GitHub Pages.
 */
export async function detectPlayerCity(): Promise<DetectedLocation> {
  const localOffset = -new Date().getTimezoneOffset() / 60;

  // Provider 1: GeoJS (fast, free, CORS-enabled, HTTPS)
  try {
    const res = await fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json');
    if (res.ok) {
      const data = await res.json();
      if (data?.city) {
        return {
          city: findOrCreateCity(
            String(data.city),
            String(data.region || ''),
            String(data.country || 'Indonesia'),
            localOffset
          ),
          detected: true,
          provider: 'geojs'
        };
      }
    }
  } catch {
    // fallback to next provider
  }

  // Provider 2: ipwho.is (free, CORS-enabled, HTTPS)
  try {
    const res = await fetchWithTimeout('https://ipwho.is/');
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data?.city) {
        const tzOffset =
          typeof data.timezone?.offset === 'number' ? data.timezone.offset / 3600 : localOffset;
        return {
          city: findOrCreateCity(
            String(data.city),
            String(data.region || ''),
            String(data.country || 'Indonesia'),
            tzOffset
          ),
          detected: true,
          provider: 'ipwho'
        };
      }
    }
  } catch {
    // fallback to next provider
  }

  // Provider 3: ipapi.co
  try {
    const res = await fetchWithTimeout('https://ipapi.co/json/');
    if (res.ok) {
      const data = await res.json();
      if (data?.city) {
        return {
          city: findOrCreateCity(
            String(data.city),
            String(data.region || ''),
            String(data.country_name || 'Indonesia'),
            localOffset
          ),
          detected: true,
          provider: 'ipapi'
        };
      }
    }
  } catch {
    // fallback to Global Plaza
  }

  return {
    city: PRESET_CITIES[0], // Global Plaza
    detected: false,
    provider: 'default'
  };
}
