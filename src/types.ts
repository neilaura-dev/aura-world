export type Gender = 'cewek' | 'cowok';

export type VrmPresetId =
  | 'anime-cewek-1'
  | 'anime-cewek-2'
  | 'anime-cowok-1'
  | 'procedural';

export type HairStyle =
  | 'pendek'
  | 'kpop'
  | 'panjang'
  | 'kuncir'
  | 'bob'
  | 'cepol';

export type TopStyle = 'kaos' | 'jaket' | 'hoodie' | 'dress' | 'kemeja';

export type BottomStyle = 'celana-panjang' | 'celana-pendek' | 'rok';

export type ShoeStyle = 'sneakers' | 'boots' | 'loafers';

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'sit'
  | 'sit-chill'
  | 'wave'
  | 'dance'
  | 'clap';

export interface AvatarConfig {
  name: string;
  vrmPreset: VrmPresetId;
  vrmTintCustom?: boolean;
  gender: Gender;
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  eyeColor: string;
  topStyle: TopStyle;
  topColor: string;
  bottomStyle: BottomStyle;
  bottomColor: string;
  shoeStyle: ShoeStyle;
  shoeColor: string;
}

export interface RoomCity {
  id: string;
  name: string;
  region: string;
  country: string;
  utcOffsetHours: number; // Offset UTC dalam jam untuk jam lokal langit
  isHub?: boolean;
  accentColor: string;
  tagline: string;
}

export interface SeatDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  kind: 'bench' | 'sofa' | 'chair';
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RemotePlayerData {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: AnimState;
  seatId: string | null;
  avatar: AvatarConfig;
  lastSeen: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export type TimeOverride = 'auto' | 'pagi' | 'siang' | 'senja' | 'malam';

export type QualityPreset = 'ringan' | 'standar';
