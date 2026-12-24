import { ConnectionStatus, QualityPreset, RoomCity, SeatDef, TimeOverride } from '../types';
import { SkyStateInfo } from '../engine/SkySystem';

export interface HudCallbacks {
  onJoystickMove: (x: number, y: number) => void;
  onJump: () => void;
  onSit: () => void;
  onEmote: (emote: 'wave' | 'dance' | 'sit-chill' | 'clap') => void;
  onToggleChat: () => void;
  onOpenPortal: () => void;
  onOpenWardrobe: () => void;
  onCycleTime: () => void;
  onToggleQuality: () => void;
}

export class HudUI {
  public readonly el: HTMLDivElement;
  private cb: HudCallbacks;

  private roomNameEl!: HTMLElement;
  private onlineCountEl!: HTMLElement;
  private statusDotEl!: HTMLElement;
  private statusTextEl!: HTMLElement;
  private skyChipEl!: HTMLButtonElement;
  private qualityBtnEl!: HTMLButtonElement;
  private seatToastEl!: HTMLButtonElement;
  private sitBtnEl!: HTMLButtonElement;
  private emoteDrawerEl!: HTMLElement;
  private unreadBadgeEl!: HTMLElement;

  private joyZone!: HTMLElement;
  private joyKnob!: HTMLElement;
  private joyPointerId: number | null = null;
  private joyCenter = { x: 0, y: 0 };
  private readonly joyMaxRadius = 42;

  private emoteOpen = false;
  private latestFps = 60;
  private latestQuality: QualityPreset = 'ringan';

  constructor(cb: HudCallbacks) {
    this.cb = cb;
    this.el = document.createElement('div');
    this.el.className = 'hud-layer hidden';
    this.buildDom();
    this.bindControls();
  }

  public show(): void {
    this.el.classList.remove('hidden');
  }

  public hide(): void {
    this.el.classList.add('hidden');
    this.resetJoystick();
  }

  public setCity(city: RoomCity): void {
    this.roomNameEl.textContent = `${city.isHub ? '🏛️' : '📍'} ${city.name}`;
  }

  public setOnlineCount(count: number): void {
    this.onlineCountEl.textContent = `👥 ${count}`;
  }

  public setConnectionStatus(status: ConnectionStatus): void {
    this.statusDotEl.className = 'status-dot';
    if (status === 'connected') {
      this.statusDotEl.classList.add('connected');
      this.statusTextEl.textContent = 'Online';
    } else if (status === 'reconnecting') {
      this.statusTextEl.textContent = 'Menyambung…';
    } else if (status === 'connecting') {
      this.statusTextEl.textContent = 'Menghubungkan…';
    } else {
      this.statusDotEl.classList.add('offline');
      this.statusTextEl.textContent = 'Offline';
    }
  }

  public setSkyInfo(info: SkyStateInfo, override: TimeOverride): void {
    const icon =
      info.phaseLabel === 'Malam' || info.phaseLabel === 'Petang'
        ? '🌙'
        : info.phaseLabel === 'Senja' || info.phaseLabel === 'Fajar'
          ? '🌇'
          : '☀️';
    const modeTag = override === 'auto' ? '' : ' • Manual';
    this.skyChipEl.textContent = `${icon} ${info.timeText} ${info.phaseLabel}${modeTag}`;
  }

  public setQuality(q: QualityPreset, fps?: number): void {
    this.latestQuality = q;
    if (typeof fps === 'number') this.latestFps = fps;
    const label = q === 'ringan' ? 'Ringan' : 'Standar';
    this.qualityBtnEl.innerHTML = `⚡ <span class="btn-lbl">${label}</span> ${this.latestFps}`;
  }

  public setSeatState(seat: SeatDef | null, isSitting: boolean): void {
    if (isSitting) {
      this.seatToastEl.textContent = '🧍 Berdiri';
      this.seatToastEl.classList.remove('hidden');
      this.sitBtnEl.classList.add('highlight');
    } else if (seat) {
      this.seatToastEl.textContent = `🪑 Duduk: ${seat.label}`;
      this.seatToastEl.classList.remove('hidden');
      this.sitBtnEl.classList.add('highlight');
    } else {
      this.seatToastEl.classList.add('hidden');
      this.sitBtnEl.classList.remove('highlight');
    }
  }

  public setUnreadCount(n: number): void {
    if (n > 0) {
      this.unreadBadgeEl.textContent = n > 9 ? '9+' : String(n);
      this.unreadBadgeEl.classList.remove('hidden');
    } else {
      this.unreadBadgeEl.classList.add('hidden');
    }
  }

  private buildDom(): void {
    this.el.innerHTML = `
      <div class="hud-top">
        <div class="hud-top-left">
          <button type="button" class="room-pill glass" id="hud-room-btn" title="Buka Peta & Portal Wilayah">
            <span id="hud-room-name">📍 Alun-Alun</span>
            <span class="online-count" id="hud-online-count">👥 1</span>
          </button>
          <div class="status-pill glass" title="Status Multiplayer Real-Time">
            <span class="status-dot" id="hud-status-dot"></span>
            <span id="hud-status-text">Menghubungkan…</span>
          </div>
          <button type="button" class="status-pill glass" id="hud-sky-btn" title="Klik untuk ganti waktu langit (Auto/Pagi/Siang/Senja/Malam)">
            ☀️ 12:00 Siang
          </button>
        </div>

        <div class="hud-top-right">
          <button type="button" class="hud-icon-btn glass" id="hud-wardrobe-btn" title="Edit Avatar / Wardrobe">
            👕 <span class="btn-lbl">Avatar</span>
          </button>
          <button type="button" class="hud-icon-btn glass" id="hud-portal-btn" title="Peta & Portal Wilayah">
            🌍 <span class="btn-lbl">Peta</span>
          </button>
          <button type="button" class="hud-icon-btn glass" id="hud-quality-btn" title="Ganti Kualitas Grafik">
            ⚡ <span class="btn-lbl">Ringan</span> 60
          </button>
        </div>
      </div>

      <div class="joystick-zone" id="hud-joystick">
        <div class="joystick-ring-inner"></div>
        <div class="joystick-knob" id="hud-joystick-knob"></div>
        <div class="joystick-hint">Jalan / Lari</div>
      </div>

      <div class="action-cluster">
        <button type="button" class="seat-toast hidden" id="hud-seat-toast">🪑 Duduk</button>

        <div class="emote-drawer glass hidden" id="hud-emote-drawer">
          <button type="button" class="emote-btn" data-emote="wave">👋 Lambai</button>
          <button type="button" class="emote-btn" data-emote="dance">💃 Joget</button>
          <button type="button" class="emote-btn" data-emote="sit-chill">🛋️ Santai</button>
          <button type="button" class="emote-btn" data-emote="clap">👏 Tepuk</button>
        </div>

        <div class="action-grid">
          <button type="button" class="action-btn glass" id="btn-emote">
            ✨<span>Emote</span>
          </button>
          <button type="button" class="action-btn glass" id="btn-chat">
            💬<span>Chat</span>
            <span class="unread-badge hidden" id="hud-unread">0</span>
          </button>
          <button type="button" class="action-btn glass" id="btn-sit">
            🪑<span>Duduk</span>
          </button>
          <button type="button" class="action-btn glass" id="btn-jump">
            ⬆️<span>Lompat</span>
          </button>
        </div>
      </div>
    `;

    this.roomNameEl = this.el.querySelector('#hud-room-name')!;
    this.onlineCountEl = this.el.querySelector('#hud-online-count')!;
    this.statusDotEl = this.el.querySelector('#hud-status-dot')!;
    this.statusTextEl = this.el.querySelector('#hud-status-text')!;
    this.skyChipEl = this.el.querySelector('#hud-sky-btn')!;
    this.qualityBtnEl = this.el.querySelector('#hud-quality-btn')!;
    this.seatToastEl = this.el.querySelector('#hud-seat-toast')!;
    this.sitBtnEl = this.el.querySelector('#btn-sit')!;
    this.emoteDrawerEl = this.el.querySelector('#hud-emote-drawer')!;
    this.unreadBadgeEl = this.el.querySelector('#hud-unread')!;
    this.joyZone = this.el.querySelector('#hud-joystick')!;
    this.joyKnob = this.el.querySelector('#hud-joystick-knob')!;
  }

  private bindControls(): void {
    this.el.querySelector('#hud-room-btn')?.addEventListener('click', () => this.cb.onOpenPortal());
    this.el.querySelector('#hud-portal-btn')?.addEventListener('click', () => this.cb.onOpenPortal());
    this.el.querySelector('#hud-wardrobe-btn')?.addEventListener('click', () => this.cb.onOpenWardrobe());
    this.skyChipEl.addEventListener('click', () => this.cb.onCycleTime());
    this.qualityBtnEl.addEventListener('click', () => this.cb.onToggleQuality());

    this.el.querySelector('#btn-jump')?.addEventListener('click', () => this.cb.onJump());
    this.sitBtnEl.addEventListener('click', () => this.cb.onSit());
    this.seatToastEl.addEventListener('click', () => this.cb.onSit());
    this.el.querySelector('#btn-chat')?.addEventListener('click', () => this.cb.onToggleChat());

    this.el.querySelector('#btn-emote')?.addEventListener('click', () => {
      this.emoteOpen = !this.emoteOpen;
      this.emoteDrawerEl.classList.toggle('hidden', !this.emoteOpen);
    });

    this.emoteDrawerEl.querySelectorAll<HTMLButtonElement>('[data-emote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const em = btn.dataset.emote as 'wave' | 'dance' | 'sit-chill' | 'clap';
        this.cb.onEmote(em);
        this.emoteOpen = false;
        this.emoteDrawerEl.classList.add('hidden');
      });
    });

    // Touch / Pointer Virtual Joystick
    this.joyZone.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.joyZone.setPointerCapture(e.pointerId);
      this.joyPointerId = e.pointerId;
      const rect = this.joyZone.getBoundingClientRect();
      this.joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.updateJoystick(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointermove', (e) => {
      if (this.joyPointerId !== e.pointerId) return;
      e.stopPropagation();
      this.updateJoystick(e.clientX, e.clientY);
    });

    const endJoy = (e: PointerEvent) => {
      if (this.joyPointerId !== e.pointerId) return;
      this.resetJoystick();
    };
    this.joyZone.addEventListener('pointerup', endJoy);
    this.joyZone.addEventListener('pointercancel', endJoy);
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyCenter.x;
    const dy = clientY - this.joyCenter.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const nx = dist > 0.001 ? (dx / dist) * (clamped / this.joyMaxRadius) : 0;
    const ny = dist > 0.001 ? (dy / dist) * (clamped / this.joyMaxRadius) : 0;

    this.joyKnob.style.transform = `translate(${nx * this.joyMaxRadius}px, ${ny * this.joyMaxRadius}px)`;
    this.cb.onJoystickMove(nx, ny);
  }

  private resetJoystick(): void {
    this.joyPointerId = null;
    this.joyKnob.style.transform = 'translate(0px, 0px)';
    this.cb.onJoystickMove(0, 0);
  }
}
