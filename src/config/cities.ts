import { RoomCity } from '../types';

export const GLOBAL_PLAZA_ID = 'global-plaza';

export const PRESET_CITIES: RoomCity[] = [
  {
    id: GLOBAL_PLAZA_ID,
    name: 'Global Plaza',
    region: 'Hub Utama Dunia',
    country: 'Internasional',
    utcOffsetHours: 7,
    isHub: true,
    accentColor: '#38bdf8',
    tagline: 'Titik kumpul utama semua pemain dari seluruh kota'
  },
  {
    id: 'pontianak',
    name: 'Pontianak',
    region: 'Kalimantan Barat',
    country: 'Indonesia',
    utcOffsetHours: 7,
    accentColor: '#f59e0b',
    tagline: 'Kota Khatulistiwa — Hangout tepi Kapuas'
  },
  {
    id: 'jakarta',
    name: 'Jakarta',
    region: 'DKI Jakarta',
    country: 'Indonesia',
    utcOffsetHours: 7,
    accentColor: '#ec4899',
    tagline: 'Metropolitan penuh gaya & kafe malam'
  },
  {
    id: 'bandung',
    name: 'Bandung',
    region: 'Jawa Barat',
    country: 'Indonesia',
    utcOffsetHours: 7,
    accentColor: '#a78bfa',
    tagline: 'Kota kreatif sejuk & nongkrong santai'
  },
  {
    id: 'surabaya',
    name: 'Surabaya',
    region: 'Jawa Timur',
    country: 'Indonesia',
    utcOffsetHours: 7,
    accentColor: '#ef4444',
    tagline: 'Kota Pahlawan penuh semangat'
  },
  {
    id: 'yogyakarta',
    name: 'Yogyakarta',
    region: 'DI Yogyakarta',
    country: 'Indonesia',
    utcOffsetHours: 7,
    accentColor: '#f97316',
    tagline: 'Suasana hangat senja & seni kota'
  },
  {
    id: 'bali',
    name: 'Bali',
    region: 'Denpasar & Kuta',
    country: 'Indonesia',
    utcOffsetHours: 8,
    accentColor: '#14b8a6',
    tagline: 'Vibe tropis santai & senja keemasan'
  },
  {
    id: 'medan',
    name: 'Medan',
    region: 'Sumatera Utara',
    country: 'Indonesia',
    utcOffsetHours: 7,
    accentColor: '#10b981',
    tagline: 'Ramah, kuliner & ruang nongkrong'
  },
  {
    id: 'makassar',
    name: 'Makassar',
    region: 'Sulawesi Selatan',
    country: 'Indonesia',
    utcOffsetHours: 8,
    accentColor: '#06b6d4',
    tagline: 'Angin laut & senja Losari'
  },
  {
    id: 'semarang',
    name: 'Semarang',
    region: 'Jawa Tengah',
    country: 'Indonesia',
    utcOffsetHours: 7,
    accentColor: '#6366f1',
    tagline: 'Kota Lama yang estetik'
  },
  {
    id: 'singapura',
    name: 'Singapura',
    region: 'Central',
    country: 'Singapura',
    utcOffsetHours: 8,
    accentColor: '#fb7185',
    tagline: 'Taman futuristik & lampu kota'
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    region: 'Kanto',
    country: 'Jepang',
    utcOffsetHours: 9,
    accentColor: '#f472b6',
    tagline: 'Neon Shibuya & kafe malam estetik'
  },
  {
    id: 'seoul',
    name: 'Seoul',
    region: 'Seoul',
    country: 'Korea Selatan',
    utcOffsetHours: 9,
    accentColor: '#818cf8',
    tagline: 'Street fashion & kafe Hongdae'
  }
];

export function slugifyCity(cityName: string): string {
  const cleaned = cityName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || GLOBAL_PLAZA_ID;
}

export function findOrCreateCity(
  name: string,
  region = '',
  country = 'Indonesia',
  utcOffsetHours?: number
): RoomCity {
  const slug = slugifyCity(name);
  const exact = PRESET_CITIES.find(
    (c) =>
      c.id === slug ||
      c.name.toLowerCase() === name.trim().toLowerCase() ||
      (slug === 'denpasar' && c.id === 'bali') ||
      (slug === 'singapore' && c.id === 'singapura')
  );
  if (exact) return exact;

  const fallbackOffset =
    typeof utcOffsetHours === 'number' && !Number.isNaN(utcOffsetHours)
      ? utcOffsetHours
      : -new Date().getTimezoneOffset() / 60;

  return {
    id: slug,
    name: name.trim() || 'Global Plaza',
    region: region || 'Wilayah Lokal',
    country: country || 'Dunia',
    utcOffsetHours: fallbackOffset,
    accentColor: '#38bdf8',
    tagline: `Alun-Alun & Kafe Kota ${name.trim()}`
  };
}
