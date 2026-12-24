import {
  AnimState,
  AvatarConfig,
  ChatMessage,
  ConnectionStatus,
  RemotePlayerData
} from '../types';
import { MqttWsClient } from './MqttWsClient';

const TOPIC_PREFIX = 'aura-world/v1';

// Public HTTPS/WSS MQTT brokers with automatic failover (zero server setup needed!)
const DEFAULT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8084/mqtt'
];

export interface LocalSyncState {
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: AnimState;
  seatId: string | null;
  avatar: AvatarConfig;
}

export interface NetworkCallbacks {
  onStatusChange: (status: ConnectionStatus, brokerName?: string) => void;
  onRemoteState: (player: RemotePlayerData) => void;
  onRemoteLeave: (playerId: string) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onRoomCountsUpdate: (counts: Record<string, number>) => void;
}

export class NetworkManager {
  public readonly playerId: string;
  private client: MqttWsClient;
  private bc: BroadcastChannel | null = null;
  private callbacks: NetworkCallbacks;

  private currentRoomId: string | null = null;
  private lastLocalState: LocalSyncState | null = null;
  private lastSentAt = 0;
  private lastSentSig = '';

  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private presenceTimer: ReturnType<typeof setInterval> | null = null;
  private remotePresence = new Map<string, { roomId: string; ts: number }>();
  private seenChatIds = new Set<string>();

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
    this.playerId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    // Local BroadcastChannel fallback for instant zero-latency multi-tab testing on same device
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel('aura-world-v1-local');
        this.bc.onmessage = (ev) => {
          const data = ev.data as { topic?: string; payload?: string };
          if (data?.topic && typeof data.payload === 'string') {
            this.handleMessage(data.topic, data.payload);
          }
        };
      } catch {
        this.bc = null;
      }
    }

    this.client = new MqttWsClient({
      brokers: DEFAULT_BROKERS,
      clientId: `aw_${this.playerId}`,
      keepAliveSec: 28,
      onConnect: (brokerUrl) => {
        const host = brokerUrl.replace(/^wss?:\/\//, '').split(':')[0];
        this.callbacks.onStatusChange('connected', host);
        this.client.subscribe(`${TOPIC_PREFIX}/presence`);
        if (this.currentRoomId) {
          this.subscribeRoomTopics(this.currentRoomId);
          this.announceJoin(this.currentRoomId);
        }
        this.publishPresence();
      },
      onDisconnect: () => {
        this.callbacks.onStatusChange('reconnecting');
      },
      onMessage: (topic, payload) => {
        this.handleMessage(topic, payload);
      }
    });

    // Clean leave notification when closing tab / phone browser
    window.addEventListener('pagehide', () => this.leaveCurrentRoom());
    window.addEventListener('beforeunload', () => this.leaveCurrentRoom());
  }

  public start(): void {
    this.callbacks.onStatusChange('connecting');
    this.client.connect();

    this.heartbeatTimer = setInterval(() => {
      if (this.currentRoomId && this.lastLocalState) {
        this.publishState(this.lastLocalState, true);
      }
    }, 3500);

    this.presenceTimer = setInterval(() => {
      this.publishPresence();
      this.prunePresence();
    }, 8000);
  }

  public joinRoom(roomId: string, state: LocalSyncState): void {
    if (this.currentRoomId && this.currentRoomId !== roomId) {
      this.leaveCurrentRoom();
    }

    this.currentRoomId = roomId;
    this.lastLocalState = { ...state, avatar: { ...state.avatar } };
    this.lastSentSig = '';

    // Update LWT for future reconnects
    this.client.setWill({
      topic: `${TOPIC_PREFIX}/r/${roomId}/leave`,
      payload: JSON.stringify({ id: this.playerId })
    });

    if (this.client.isConnected()) {
      this.subscribeRoomTopics(roomId);
      this.announceJoin(roomId);
    } else {
      // Also announce over BroadcastChannel for instant multi-tab sync
      this.broadcastLocal(`${TOPIC_PREFIX}/r/${roomId}/hello`, JSON.stringify({ id: this.playerId }));
      this.publishState(state, true);
    }
    this.publishPresence();
  }

  public leaveCurrentRoom(): void {
    if (!this.currentRoomId) return;
    const prev = this.currentRoomId;
    const leavePayload = JSON.stringify({ id: this.playerId });
    this.publishRaw(`${TOPIC_PREFIX}/r/${prev}/leave`, leavePayload);
    this.unsubscribeRoomTopics(prev);
    this.currentRoomId = null;
  }

  public publishState(state: LocalSyncState, force = false): void {
    this.lastLocalState = { ...state, avatar: { ...state.avatar } };
    if (!this.currentRoomId) return;

    const now = performance.now();
    const rx = Math.round(state.x * 100) / 100;
    const ry = Math.round(state.y * 100) / 100;
    const rz = Math.round(state.z * 100) / 100;
    const rRot = Math.round(state.rotY * 100) / 100;
    const sig = `${rx},${ry},${rz},${rRot},${state.anim},${state.seatId ?? ''},${state.avatar.name},${state.avatar.vrmPreset},${state.avatar.vrmTintCustom ? 1 : 0},${state.avatar.topStyle},${state.avatar.topColor},${state.avatar.hairStyle},${state.avatar.hairColor}`;

    if (!force) {
      if (sig === this.lastSentSig) return;
      if (now - this.lastSentAt < 75) return; // ~13 Hz smooth cap for mobile battery & bandwidth
    }

    this.lastSentAt = now;
    this.lastSentSig = sig;

    const payload = JSON.stringify({
      id: this.playerId,
      name: state.avatar.name,
      x: rx,
      y: ry,
      z: rz,
      rotY: rRot,
      anim: state.anim,
      seatId: state.seatId,
      avatar: state.avatar,
      ts: Date.now()
    });

    this.publishRaw(`${TOPIC_PREFIX}/r/${this.currentRoomId}/state`, payload);
  }

  public sendChat(text: string): ChatMessage | null {
    const clean = text.trim().slice(0, 140);
    if (!clean || !this.currentRoomId || !this.lastLocalState) return null;

    const msg: ChatMessage = {
      id: `${this.playerId}_${Date.now().toString(36)}`,
      playerId: this.playerId,
      name: this.lastLocalState.avatar.name || 'Pemain',
      text: clean,
      timestamp: Date.now()
    };

    this.seenChatIds.add(msg.id);
    this.publishRaw(`${TOPIC_PREFIX}/r/${this.currentRoomId}/chat`, JSON.stringify(msg));
    return msg;
  }

  private subscribeRoomTopics(roomId: string): void {
    this.client.subscribe(`${TOPIC_PREFIX}/r/${roomId}/state`);
    this.client.subscribe(`${TOPIC_PREFIX}/r/${roomId}/chat`);
    this.client.subscribe(`${TOPIC_PREFIX}/r/${roomId}/hello`);
    this.client.subscribe(`${TOPIC_PREFIX}/r/${roomId}/leave`);
  }

  private unsubscribeRoomTopics(roomId: string): void {
    this.client.unsubscribe(`${TOPIC_PREFIX}/r/${roomId}/state`);
    this.client.unsubscribe(`${TOPIC_PREFIX}/r/${roomId}/chat`);
    this.client.unsubscribe(`${TOPIC_PREFIX}/r/${roomId}/hello`);
    this.client.unsubscribe(`${TOPIC_PREFIX}/r/${roomId}/leave`);
  }

  private announceJoin(roomId: string): void {
    this.publishRaw(`${TOPIC_PREFIX}/r/${roomId}/hello`, JSON.stringify({ id: this.playerId }));
    if (this.lastLocalState) {
      this.publishState(this.lastLocalState, true);
    }
  }

  private publishPresence(): void {
    if (!this.currentRoomId) return;
    this.remotePresence.set(this.playerId, { roomId: this.currentRoomId, ts: Date.now() });
    this.emitRoomCounts();
    this.publishRaw(
      `${TOPIC_PREFIX}/presence`,
      JSON.stringify({ id: this.playerId, roomId: this.currentRoomId, ts: Date.now() })
    );
  }

  private prunePresence(): void {
    const cutoff = Date.now() - 22000;
    let changed = false;
    for (const [id, info] of this.remotePresence) {
      if (id !== this.playerId && info.ts < cutoff) {
        this.remotePresence.delete(id);
        changed = true;
      }
    }
    if (changed) this.emitRoomCounts();
  }

  private emitRoomCounts(): void {
    const counts: Record<string, number> = {};
    for (const info of this.remotePresence.values()) {
      counts[info.roomId] = (counts[info.roomId] ?? 0) + 1;
    }
    this.callbacks.onRoomCountsUpdate(counts);
  }

  private publishRaw(topic: string, payload: string): void {
    this.client.publish(topic, payload, false);
    this.broadcastLocal(topic, payload);
  }

  private broadcastLocal(topic: string, payload: string): void {
    if (!this.bc) return;
    try {
      this.bc.postMessage({ topic, payload });
    } catch {
      // ignore
    }
  }

  private handleMessage(topic: string, payload: string): void {
    try {
      const data = JSON.parse(payload);
      if (!data || data.id === this.playerId || data.playerId === this.playerId) return;

      // Global presence heartbeat
      if (topic === `${TOPIC_PREFIX}/presence`) {
        if (typeof data.id === 'string' && typeof data.roomId === 'string') {
          this.remotePresence.set(data.id, { roomId: data.roomId, ts: Date.now() });
          this.emitRoomCounts();
        }
        return;
      }

      if (!this.currentRoomId) return;
      const roomPrefix = `${TOPIC_PREFIX}/r/${this.currentRoomId}/`;
      if (!topic.startsWith(roomPrefix)) return;

      const kind = topic.slice(roomPrefix.length);

      if (kind === 'hello') {
        // Another player just entered our room — reply immediately with our state!
        if (this.lastLocalState) {
          this.publishState(this.lastLocalState, true);
        }
      } else if (kind === 'state') {
        if (typeof data.id === 'string' && data.avatar) {
          this.callbacks.onRemoteState({
            id: data.id,
            name: String(data.name || data.avatar.name || 'Tamu').slice(0, 20),
            x: Number(data.x) || 0,
            y: Number(data.y) || 0,
            z: Number(data.z) || 0,
            rotY: Number(data.rotY) || 0,
            anim: data.anim || 'idle',
            seatId: data.seatId ?? null,
            avatar: data.avatar,
            lastSeen: Date.now()
          });
          this.remotePresence.set(data.id, { roomId: this.currentRoomId, ts: Date.now() });
          this.emitRoomCounts();
        }
      } else if (kind === 'leave') {
        if (typeof data.id === 'string') {
          this.callbacks.onRemoteLeave(data.id);
          this.remotePresence.delete(data.id);
          this.emitRoomCounts();
        }
      } else if (kind === 'chat') {
        const id = String(data.id || '');
        if (!id || this.seenChatIds.has(id)) return;
        this.seenChatIds.add(id);
        if (this.seenChatIds.size > 200) {
          const first = this.seenChatIds.values().next().value;
          if (first) this.seenChatIds.delete(first);
        }
        this.callbacks.onChatMessage({
          id,
          playerId: String(data.playerId || ''),
          name: String(data.name || 'Pemain').slice(0, 20),
          text: String(data.text || '').slice(0, 140),
          timestamp: Number(data.timestamp) || Date.now()
        });
      }
    } catch {
      // Ignore malformed packets from shared public broker
    }
  }

  public dispose(): void {
    this.leaveCurrentRoom();
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.presenceTimer) clearInterval(this.presenceTimer);
    this.client.disconnect();
    this.bc?.close();
  }
}
