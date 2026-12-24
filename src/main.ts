import './style.css';
import { AvatarConfig, RoomCity, TimeOverride } from './types';
import { createRandomAvatar, DEFAULT_AVATAR } from './config/avatarPresets';
import { PRESET_CITIES } from './config/cities';
import { GameEngine } from './engine/GameEngine';
import { NetworkManager } from './network/NetworkManager';
import { detectPlayerCity } from './network/GeoService';
import { LoginWardrobeUI } from './ui/LoginWardrobeUI';
import { HudUI } from './ui/HudUI';
import { ChatUI } from './ui/ChatUI';
import { PortalModalUI, PortalPlayerItem } from './ui/PortalModalUI';

const STORAGE_KEY = 'aura_world_avatar_v2';

function loadSavedAvatar(): AvatarConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_AVATAR, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return createRandomAvatar();
}

function saveAvatar(cfg: AvatarConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

function showToast(text: string): void {
  const existing = document.querySelector('.toast-banner');
  existing?.remove();
  const el = document.createElement('div');
  el.className = 'toast-banner';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLDivElement;

  let avatarConfig = loadSavedAvatar();
  let currentCity: RoomCity = PRESET_CITIES[0]; // Default while detecting IP city
  let currentPlayers: PortalPlayerItem[] = [];
  let roomCounts: Record<string, number> = {};
  let hasEnteredWorld = false;

  const TIME_CYCLE: TimeOverride[] = ['auto', 'pagi', 'siang', 'senja', 'malam'];

  // Initialize UI components
  const hud = new HudUI({
    onJoystickMove: (x, y) => engine.setJoystickInput(x, y),
    onJump: () => engine.triggerJump(),
    onSit: () => engine.triggerSitToggle(),
    onEmote: (em) => engine.triggerEmote(em),
    onToggleChat: () => chat.toggleExpanded(),
    onOpenPortal: () => portal.open(currentCity, currentPlayers, roomCounts),
    onOpenWardrobe: () => {
      hud.hide();
      chat.hide();
      engine.setWardrobePreview(true);
      wardrobe.open(true, avatarConfig, currentCity);
    },
    onCycleTime: () => {
      const cur = engine.getTimeOverride();
      const next = TIME_CYCLE[(TIME_CYCLE.indexOf(cur) + 1) % TIME_CYCLE.length];
      engine.setTimeOverride(next);
      showToast(
        next === 'auto'
          ? '🕒 Waktu langit: Otomatis sesuai jam kota'
          : `🌤️ Pratinjau langit: ${next.toUpperCase()}`
      );
    },
    onToggleQuality: () => {
      const next = engine.getQuality() === 'ringan' ? 'standar' : 'ringan';
      engine.applyQuality(next);
      hud.setQuality(next);
      showToast(`⚡ Grafik diubah ke mode ${next === 'ringan' ? 'Ringan (Hemat Baterai)' : 'Standar (Dengan Bayangan)'}`);
    }
  });

  const chat = new ChatUI(
    (text) => {
      const sent = network.sendChat(text);
      if (sent) {
        chat.addMessage(sent);
        engine.showLocalBubble(sent.text);
      }
    },
    (unread) => hud.setUnreadCount(unread)
  );

  const portal = new PortalModalUI({
    onSelectCity: (city) => switchCity(city),
    onWavePlayer: (targetName) => {
      engine.triggerEmote('wave');
      const sent = network.sendChat(`Halo ${targetName}! 👋`);
      if (sent) {
        chat.addMessage(sent);
        engine.showLocalBubble(sent.text);
      }
    }
  });

  const wardrobe = new LoginWardrobeUI(avatarConfig, currentCity, {
    onAvatarChange: (cfg) => {
      avatarConfig = cfg;
      saveAvatar(cfg);
      engine.updateLocalAvatar(cfg);
      if (hasEnteredWorld) {
        network.publishState(engine.getLocalSyncState(), true);
      }
    },
    onCityChange: (city) => {
      currentCity = city;
      engine.setCity(city);
      hud.setCity(city);
    },
    onEnterWorld: (cfg, city) => {
      avatarConfig = cfg;
      currentCity = city;
      saveAvatar(cfg);
      hasEnteredWorld = true;

      wardrobe.hide();
      hud.setCity(city);
      hud.show();
      chat.show();

      engine.updateLocalAvatar(cfg);
      engine.setCity(city);
      engine.enterWorld(true);

      chat.clearMessages();
      chat.addMessage({
        id: `sys_${Date.now()}`,
        playerId: 'system',
        name: 'Sistem',
        text: `Selamat datang di ${city.name}! Geser layar untuk putar kamera 360°.`,
        timestamp: Date.now(),
        system: true
      });

      network.joinRoom(city.id, engine.getLocalSyncState());
      showToast(`✨ Masuk ke Alun-Alun ${city.name}`);
    },
    onCloseInGame: () => {
      wardrobe.hide();
      engine.setWardrobePreview(false);
      hud.show();
      chat.show();
      network.publishState(engine.getLocalSyncState(), true);
    },
    onUploadModelFile: async (file) => {
      const loaded = await engine.loadCustomAvatarFile(file);
      return `${loaded.label}${loaded.isVrm ? ' (VRM)' : ' (GLB)'}`;
    },
    onResetModel: () => {
      engine.resetToBuiltInAvatar();
      engine.updateLocalAvatar(avatarConfig);
    }
  });

  uiRoot.appendChild(wardrobe.el);
  uiRoot.appendChild(hud.el);
  uiRoot.appendChild(chat.el);
  uiRoot.appendChild(portal.el);

  // Initialize 3D Engine
  const engine = new GameEngine(canvas, avatarConfig, currentCity, {
    onNearbySeatChange: (seat, isSitting) => hud.setSeatState(seat, isSitting),
    onPlayersChange: (players) => {
      currentPlayers = players;
      hud.setOnlineCount(players.length);
      portal.updateData(currentCity, currentPlayers, roomCounts);
    },
    onSkyInfoChange: (info, override) => hud.setSkyInfo(info, override),
    onLocalStateTick: (state) => {
      if (hasEnteredWorld) {
        network.publishState(state, false);
      }
    },
    onFpsUpdate: (fps) => hud.setQuality(engine.getQuality(), fps),
    onAvatarLoadingChange: (loading, label, pct) => wardrobe.setLoadingStatus(loading, label, pct)
  });

  // Initialize Real-Time Multiplayer Network
  const network = new NetworkManager({
    onStatusChange: (status) => {
      hud.setConnectionStatus(status);
    },
    onRemoteState: (remote) => {
      engine.upsertRemotePlayer(remote);
    },
    onRemoteLeave: (playerId) => {
      engine.removeRemotePlayer(playerId);
    },
    onChatMessage: (msg) => {
      chat.addMessage(msg);
      engine.showRemoteBubble(msg.playerId, msg.text);
    },
    onRoomCountsUpdate: (counts) => {
      roomCounts = counts;
      portal.updateData(currentCity, currentPlayers, roomCounts);
    }
  });

  function switchCity(city: RoomCity): void {
    if (city.id === currentCity.id && hasEnteredWorld) {
      showToast(`Kamu sudah berada di ${city.name}`);
      return;
    }
    currentCity = city;
    engine.setCity(city);
    hud.setCity(city);

    chat.clearMessages();
    chat.addMessage({
      id: `sys_${Date.now()}`,
      playerId: 'system',
      name: 'Sistem',
      text: `Berpindah ke room ${city.name} (${city.region}).`,
      timestamp: Date.now(),
      system: true
    });

    network.joinRoom(city.id, engine.getLocalSyncState());
    showToast(`🌍 Pindah ke ${city.name}`);
  }

  // Start rendering & connect multiplayer immediately
  engine.start();
  network.start();

  // Auto-detect player's city via privacy-safe IP Geolocation
  detectPlayerCity().then((res) => {
    if (!hasEnteredWorld) {
      currentCity = res.city;
      engine.setCity(res.city);
      wardrobe.setDetectedLocation(res.city, res.detected);
    }
  });
}

bootstrap();
