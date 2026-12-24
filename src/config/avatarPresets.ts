import { AvatarConfig, BottomStyle, HairStyle, ShoeStyle, TopStyle } from '../types';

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
  gender: 'cewek',
  skinColor: '#f5cfa8',
  hairStyle: 'panjang',
  hairColor: '#1a1b26',
  eyeColor: '#4a2e1b',
  topStyle: 'jaket',
  topColor: '#6366f1',
  bottomStyle: 'rok',
  bottomColor: '#1e293b',
  shoeStyle: 'sneakers',
  shoeColor: '#f8fafc'
};

const RANDOM_NAMES = [
  'Alya', 'Raka', 'Nadia', 'Bima', 'Salsa', 'Kevin', 'Kirana', 'Dafa',
  'Mika', 'Arga', 'Tiara', 'Reza', 'Laras', 'Farel', 'Celine', 'Vino'
];

export function createRandomAvatar(): AvatarConfig {
  const gender = Math.random() > 0.5 ? 'cewek' : 'cowok';
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  const hairPool: HairStyle[] =
    gender === 'cewek'
      ? ['panjang', 'kuncir', 'bob', 'cepol', 'kpop']
      : ['kpop', 'pendek', 'bob'];

  const topPool: TopStyle[] =
    gender === 'cewek'
      ? ['jaket', 'dress', 'hoodie', 'kaos', 'kemeja']
      : ['jaket', 'hoodie', 'kaos', 'kemeja'];

  const bottomPool: BottomStyle[] =
    gender === 'cewek'
      ? ['rok', 'celana-panjang', 'celana-pendek']
      : ['celana-panjang', 'celana-pendek'];

  return {
    name: pick(RANDOM_NAMES) + Math.floor(10 + Math.random() * 89),
    gender,
    skinColor: pick(SKIN_TONES).hex,
    hairStyle: pick(hairPool),
    hairColor: pick(HAIR_COLORS).hex,
    eyeColor: pick(EYE_COLORS).hex,
    topStyle: pick(topPool),
    topColor: pick(OUTFIT_COLORS).hex,
    bottomStyle: pick(bottomPool),
    bottomColor: pick(OUTFIT_COLORS).hex,
    shoeStyle: pick(SHOE_STYLES).id,
    shoeColor: pick(OUTFIT_COLORS).hex
  };
}
