import { AvatarConfig, BottomStyle, HairStyle, ShoeStyle, TopStyle, VrmPresetId } from '../types';

export interface VrmPresetInfo {
  id: VrmPresetId;
  label: string;
  gender: 'cewek' | 'cowok';
  url: string | null;
  badge: string;
}

export const VRM_PRESETS: VrmPresetInfo[] = [
  {
    id: 'anime-cewek-1',
    label: '🌸 Anime Cewek 1',
    gender: 'cewek',
    url: './models/anime-cewek-1.vrm',
    badge: 'VRoid 3D'
  },
  {
    id: 'anime-cewek-2',
    label: '✨ Anime Cewek 2',
    gender: 'cewek',
    url: './models/anime-cewek-2.vrm',
    badge: 'VRoid 3D'
  },
  {
    id: 'anime-cowok-1',
    label: '⚡ Anime Cowok',
    gender: 'cowok',
    url: './models/anime-cowok-1.vrm',
    badge: 'VRoid 3D'
  },
  {
    id: 'procedural',
    label: '🎨 Mode Ringan',
    gender: 'cewek',
    url: null,
    badge: 'Hemat Kuota'
  }
];

export const SKIN_TONES = [
  { label: 'Porselen', hex: '#fde4d8' },
  { label: 'Cerah', hex: '#f5cfa8' },
  { label: 'Kuning Langsat', hex: '#e8b98a' },
  { label: 'Sawo Matang', hex: '#cf9363' },
  { label: 'Karamel', hex: '#a96e46' },
  { label: 'Eksotis', hex: '#7c4c30' }
];

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'kpop', label: 'Belah Tengah' },
  { id: 'pendek', label: 'Pendek Rapi' },
  { id: 'panjang', label: 'Panjang Lurus' },
  { id: 'kuncir', label: 'Kuncir Kuda' },
  { id: 'bob', label: 'Bob Stylish' },
  { id: 'cepol', label: 'Cepol Santai' }
];

export const HAIR_COLORS = [
  { label: 'Hitam Pekat', hex: '#1a1b26' },
  { label: 'Cokelat Tua', hex: '#432818' },
  { label: 'Chestnut', hex: '#7f4f24' },
  { label: 'Pirang Madu', hex: '#d4a373' },
  { label: 'Ash Silver', hex: '#cbd5e1' },
  { label: 'Rose Pink', hex: '#f472b6' },
  { label: 'Biru Midnight', hex: '#3b82f6' },
  { label: 'Ungu Lavender', hex: '#a855f7' }
];

export const EYE_COLORS = [
  { label: 'Cokelat Hangat', hex: '#4a2e1b' },
  { label: 'Hitam', hex: '#1e293b' },
  { label: 'Biru Laut', hex: '#0284c7' },
  { label: 'Zamrud', hex: '#059669' },
  { label: 'Violet', hex: '#7c3aed' },
  { label: 'Amber', hex: '#d97706' }
];

export const TOP_STYLES: { id: TopStyle; label: string }[] = [
  { id: 'jaket', label: 'Jaket Street' },
  { id: 'kaos', label: 'Kaos Kasual' },
  { id: 'hoodie', label: 'Hoodie Santai' },
  { id: 'dress', label: 'Dress Elegan' },
  { id: 'kemeja', label: 'Kemeja Smart' }
];

export const BOTTOM_STYLES: { id: BottomStyle; label: string }[] = [
  { id: 'celana-panjang', label: 'Celana Panjang' },
  { id: 'celana-pendek', label: 'Celana Pendek' },
  { id: 'rok', label: 'Rok Lipit' }
];

export const SHOE_STYLES: { id: ShoeStyle; label: string }[] = [
  { id: 'sneakers', label: 'Sneakers' },
  { id: 'boots', label: 'Boots' },
  { id: 'loafers', label: 'Loafers' }
];

export const OUTFIT_COLORS = [
  { label: 'Putih Bersih', hex: '#f8fafc' },
  { label: 'Hitam Elegan', hex: '#1e293b' },
  { label: 'Biru Langit', hex: '#38bdf8' },
  { label: 'Indigo', hex: '#6366f1' },
  { label: 'Pink Pastel', hex: '#f472b6' },
  { label: 'Merah Marun', hex: '#be123c' },
  { label: 'Mint Segar', hex: '#10b981' },
  { label: 'Krem Hangat', hex: '#e2c9a6' },
  { label: 'Kuning Senja', hex: '#f59e0b' },
  { label: 'Denim', hex: '#334155' }
];

export const DEFAULT_AVATAR: AvatarConfig = {
  name: '',
  vrmPreset: 'anime-cewek-1',
  vrmTintCustom: false,
  gender: 'cewek',
  skinColor: '#fde4d8',
  hairStyle: 'panjang',
  hairColor: '#432818',
  eyeColor: '#0284c7',
  topStyle: 'kemeja',
  topColor: '#f8fafc',
  bottomStyle: 'rok',
  bottomColor: '#334155',
  shoeStyle: 'loafers',
  shoeColor: '#1e293b'
};

const RANDOM_NAMES = [
  'Alya', 'Raka', 'Nadia', 'Bima', 'Salsa', 'Kevin', 'Kirana', 'Dafa',
  'Mika', 'Arga', 'Tiara', 'Reza', 'Laras', 'Farel', 'Celine', 'Vino'
];

const STARTER_LOOKS: Omit<AvatarConfig, 'name'>[] = [
  {
    vrmPreset: 'anime-cewek-1',
    vrmTintCustom: false,
    gender: 'cewek',
    skinColor: '#fde4d8',
    hairStyle: 'panjang',
    hairColor: '#432818',
    eyeColor: '#0284c7',
    topStyle: 'kemeja',
    topColor: '#f8fafc',
    bottomStyle: 'rok',
    bottomColor: '#334155',
    shoeStyle: 'loafers',
    shoeColor: '#1e293b'
  },
  {
    vrmPreset: 'anime-cewek-2',
    vrmTintCustom: false,
    gender: 'cewek',
    skinColor: '#f5cfa8',
    hairStyle: 'kuncir',
    hairColor: '#f472b6',
    eyeColor: '#7c3aed',
    topStyle: 'jaket',
    topColor: '#6366f1',
    bottomStyle: 'rok',
    bottomColor: '#1e293b',
    shoeStyle: 'sneakers',
    shoeColor: '#f8fafc'
  },
  {
    vrmPreset: 'anime-cowok-1',
    vrmTintCustom: false,
    gender: 'cowok',
    skinColor: '#f5cfa8',
    hairStyle: 'kpop',
    hairColor: '#1a1b26',
    eyeColor: '#0284c7',
    topStyle: 'jaket',
    topColor: '#38bdf8',
    bottomStyle: 'celana-panjang',
    bottomColor: '#1e293b',
    shoeStyle: 'sneakers',
    shoeColor: '#f8fafc'
  }
];

export function createRandomAvatar(): AvatarConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const look = pick(STARTER_LOOKS);
  return {
    name: pick(RANDOM_NAMES) + Math.floor(10 + Math.random() * 89),
    ...look
  };
}
