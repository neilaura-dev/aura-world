import { AnimState, RoomCity } from '../types';
import { findOrCreateCity, GLOBAL_PLAZA_ID, PRESET_CITIES } from '../config/cities';

export interface PortalPlayerItem {
  id: string;
  name: string;
  isLocal: boolean;
  anim: AnimState;
}

export interface PortalCallbacks {
  onSelectCity: (city: RoomCity) => void;
  onWavePlayer: (targetName: string) => void;
}

export class PortalModalUI {
  public readonly el: HTMLDivElement;
  private cb: PortalCallbacks;
  private activeTab: 'kota' | 'pemain' = 'kota';
  private currentCity: RoomCity = PRESET_CITIES[0];
  private players: PortalPlayerItem[] = [];
  private roomCounts: Record<string, number> = {};

  constructor(cb: PortalCallbacks) {
    this.cb = cb;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });
  }

  public open(currentCity: RoomCity, players: PortalPlayerItem[], counts: Record<string, number>): void {
    this.currentCity = currentCity;
    this.players = players;
    this.roomCounts = counts;
    this.el.classList.remove('hidden');
    this.render();
  }

  public updateData(currentCity: RoomCity, players: PortalPlayerItem[], counts: Record<string, number>): void {
    this.currentCity = currentCity;
    this.players = players;
    this.roomCounts = counts;
    if (!this.el.classList.contains('hidden')) {
      this.render();
    }
  }

  public close(): void {
    this.el.classList.add('hidden');
  }

  private render(): void {
    const hub = PRESET_CITIES.find((c) => c.id === GLOBAL_PLAZA_ID)!;
    const otherCities = PRESET_CITIES.filter((c) => c.id !== GLOBAL_PLAZA_ID);
    const hubCount = this.roomCounts[GLOBAL_PLAZA_ID] ?? (this.currentCity.id === GLOBAL_PLAZA_ID ? this.players.length : 0);

    this.el.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h2>🌍 Peta & Portal Wilayah</h2>
          <button type="button" class="btn-pill-sm" id="portal-close">✕ Tutup</button>
        </div>

        <div class="modal-tabs">
          <button type="button" class="tab-btn ${this.activeTab === 'kota' ? 'active' : ''}" data-ptab="kota">🗺️ Pindah Kota</button>
          <button type="button" class="tab-btn ${this.activeTab === 'pemain' ? 'active' : ''}" data-ptab="pemain">👥 Pemain (${this.players.length})</button>
        </div>

        <div class="modal-body">
          ${
            this.activeTab === 'kota'
              ? `
            <button type="button" class="hub-banner" data-city-id="${hub.id}">
              <div>
                <h3>🏛️ ${hub.name} (Hub Utama)</h3>
                <p>${hub.tagline}</p>
              </div>
              <span class="count-chip">${hubCount} online</span>
            </button>

            <form class="field-row" id="custom-city-form">
              <input
                id="custom-city-input"
                class="text-input"
                type="text"
                maxlength="28"
                placeholder="Cari / buat room kota lain (mis. Malang)..."
              />
              <button type="submit" class="chat-send-btn">Pergi</button>
            </form>

            <div class="section-label">Kota Populer</div>
            <div class="city-grid">
              ${otherCities
                .map((c) => {
                  const cnt =
                    this.roomCounts[c.id] ?? (this.currentCity.id === c.id ? this.players.length : 0);
                  const isCurrent = this.currentCity.id === c.id;
                  return `
                    <button type="button" class="city-card ${isCurrent ? 'active' : ''}" data-city-id="${c.id}">
                      <div class="city-card-top">
                        <strong>📍 ${escapeHtml(c.name)}</strong>
                        ${cnt > 0 ? `<span class="count-chip">${cnt}</span>` : ''}
                      </div>
                      <span>${escapeHtml(c.region)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
              : `
            <div class="section-label">Sedang Online di ${escapeHtml(this.currentCity.name)}</div>
            ${this.players
              .map(
                (p) => `
              <div class="player-row">
                <div class="player-row-left">
                  <div class="player-avatar-dot">${escapeHtml((p.name || 'T')[0].toUpperCase())}</div>
                  <div>
                    <div style="font-size:13.5px;font-weight:700;">
                      ${escapeHtml(p.name)} ${p.isLocal ? '<span style="color:#38bdf8;font-size:11px;">(Kamu)</span>' : ''}
                    </div>
                    <div style="font-size:11px;color:#94a3b8;">${formatAnimLabel(p.anim)}</div>
                  </div>
                </div>
                ${
                  !p.isLocal
                    ? `<button type="button" class="btn-pill-sm" data-wave="${escapeHtml(p.name)}">👋 Sapa</button>`
                    : ''
                }
              </div>
            `
              )
              .join('')}
          `
          }
        </div>
      </div>
    `;

    this.el.querySelector('#portal-close')?.addEventListener('click', () => this.close());

    this.el.querySelectorAll<HTMLButtonElement>('[data-ptab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.ptab as 'kota' | 'pemain';
        this.render();
      });
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-city-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = PRESET_CITIES.find((c) => c.id === btn.dataset.cityId);
        if (target) {
          this.cb.onSelectCity(target);
          this.close();
        }
      });
    });

    this.el.querySelector('#custom-city-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = this.el.querySelector<HTMLInputElement>('#custom-city-input');
      const val = input?.value.trim();
      if (!val) return;
      const customCity = findOrCreateCity(val, 'Room Kota', 'Dunia');
      this.cb.onSelectCity(customCity);
      this.close();
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-wave]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.wave || '';
        if (name) {
          this.cb.onWavePlayer(name);
          this.close();
        }
      });
    });
  }
}

function formatAnimLabel(anim: AnimState): string {
  switch (anim) {
    case 'walk':
      return '🚶 Sedang jalan-jalan';
    case 'run':
      return '🏃 Sedang berlari';
    case 'sit':
    case 'sit-chill':
      return '🪑 Sedang duduk santai';
    case 'dance':
      return '💃 Sedang joget';
    case 'wave':
      return '👋 Melambaikan tangan';
    case 'clap':
      return '👏 Bertepuk tangan';
    case 'jump':
      return '⬆️ Melompat';
    default:
      return '✨ Aktif di Alun-Alun';
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
