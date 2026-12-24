import { AvatarConfig, RoomCity } from '../types';
import {
  BOTTOM_STYLES,
  createRandomAvatar,
  EYE_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  SHOE_STYLES,
  SKIN_TONES,
  TOP_STYLES
} from '../config/avatarPresets';
import { findOrCreateCity, PRESET_CITIES } from '../config/cities';

type TabKey = 'tubuh' | 'rambut' | 'outfit' | 'model3d';

export interface LoginWardrobeCallbacks {
  onAvatarChange: (cfg: AvatarConfig) => void;
  onCityChange: (city: RoomCity) => void;
  onEnterWorld: (cfg: AvatarConfig, city: RoomCity) => void;
  onCloseInGame: () => void;
  onUploadModelFile: (file: File) => Promise<string>;
  onResetModel: () => void;
}

export class LoginWardrobeUI {
  public readonly el: HTMLDivElement;
  private config: AvatarConfig;
  private city: RoomCity;
  private detectedLabel = 'Mendeteksi lokasi wilayahmu…';
  private activeTab: TabKey = 'tubuh';
  private isInGame = false;
  private customModelLabel: string | null = null;
  private modelStatusText = '';
  private cb: LoginWardrobeCallbacks;

  constructor(initialConfig: AvatarConfig, initialCity: RoomCity, cb: LoginWardrobeCallbacks) {
    this.config = { ...initialConfig };
    this.city = initialCity;
    this.cb = cb;

    this.el = document.createElement('div');
    this.el.className = 'wardrobe-overlay';
    this.render();
  }

  public setDetectedLocation(city: RoomCity, detected: boolean): void {
    this.city = city;
    this.detectedLabel = detected
      ? `Terdeteksi: ${city.name}, ${city.country}`
      : 'Lokasi otomatis tidak terdeteksi — pilih kota manual';
    this.render();
  }

  public open(inGame: boolean, currentConfig: AvatarConfig, currentCity: RoomCity): void {
    this.isInGame = inGame;
    this.config = { ...currentConfig };
    this.city = currentCity;
    this.el.classList.remove('hidden');
    this.render();
  }

  public hide(): void {
    this.el.classList.add('hidden');
  }

  private render(): void {
    const cityOptions = [...PRESET_CITIES];
    if (!cityOptions.some((c) => c.id === this.city.id)) {
      cityOptions.splice(1, 0, this.city);
    }

    this.el.innerHTML = `
      <div class="wardrobe-top-hint glass">👆 Geser layar untuk putar Avatar 360°</div>
      <div class="wardrobe-card">
        <div class="wardrobe-header">
          <div class="brand-title">
            <h1>✦ Aura World</h1>
            <span>${this.isInGame ? 'Edit Avatar / Wardrobe' : 'Dunia Sosial 3D Online • Tahap 1'}</span>
          </div>
          <button type="button" class="btn-pill-sm" id="btn-randomize">🎲 Acak Gaya</button>
        </div>

        <div class="wardrobe-body">
          <div class="field-row">
            <input
              id="input-avatar-name"
              class="text-input"
              type="text"
              maxlength="18"
              placeholder="Nama karaktermu..."
              value="${escapeHtml(this.config.name)}"
            />
          </div>

          ${
            !this.isInGame
              ? `
            <div class="geo-badge">
              <span>📍 <strong>${escapeHtml(this.detectedLabel)}</strong></span>
            </div>
            <div>
              <div class="section-label">Pilih Kota Spawn (atau Global Plaza)</div>
              <select id="select-spawn-city" class="select-input">
                ${cityOptions
                  .map(
                    (c) =>
                      `<option value="${c.id}" ${c.id === this.city.id ? 'selected' : ''}>${
                        c.isHub ? '🏛️ ' : '📍 '
                      }${escapeHtml(c.name)} — ${escapeHtml(c.region)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          `
              : ''
          }

          <div class="tabs-row">
            <button type="button" class="tab-btn ${this.activeTab === 'tubuh' ? 'active' : ''}" data-tab="tubuh">👤 Tubuh</button>
            <button type="button" class="tab-btn ${this.activeTab === 'rambut' ? 'active' : ''}" data-tab="rambut">💇 Rambut</button>
            <button type="button" class="tab-btn ${this.activeTab === 'outfit' ? 'active' : ''}" data-tab="outfit">👕 Outfit</button>
            <button type="button" class="tab-btn ${this.activeTab === 'model3d' ? 'active' : ''}" data-tab="model3d">📦 .VRM</button>
          </div>

          <div id="wardrobe-tab-content">
            ${this.renderTabBody()}
          </div>
        </div>

        <div class="wardrobe-footer">
          ${
            this.isInGame
              ? `<button type="button" class="btn-primary" id="btn-confirm-enter">✓ Simpan & Kembali ke Dunia</button>`
              : `<button type="button" class="btn-primary" id="btn-confirm-enter">Masuk ke ${escapeHtml(this.city.name)} →</button>`
          }
        </div>
      </div>
    `;

    this.bindHandlers(cityOptions);
  }

  private renderTabBody(): string {
    if (this.activeTab === 'tubuh') {
      return `
        <div style="display:flex;flex-direction:column;gap:11px;">
          <div>
            <div class="section-label">Gender Avatar</div>
            <div class="chip-grid">
              <button type="button" class="choice-chip ${this.config.gender === 'cewek' ? 'active' : ''}" data-set="gender" data-val="cewek">👩 Cewek</button>
              <button type="button" class="choice-chip ${this.config.gender === 'cowok' ? 'active' : ''}" data-set="gender" data-val="cowok">👨 Cowok</button>
            </div>
          </div>
          <div>
            <div class="section-label">Warna Kulit</div>
            <div class="swatch-row">
              ${SKIN_TONES.map(
                (s) =>
                  `<button type="button" class="swatch-btn ${this.config.skinColor === s.hex ? 'active' : ''}" style="background:${s.hex}" title="${s.label}" data-set="skinColor" data-val="${s.hex}"></button>`
              ).join('')}
            </div>
          </div>
          <div>
            <div class="section-label">Warna Mata</div>
            <div class="swatch-row">
              ${EYE_COLORS.map(
                (c) =>
                  `<button type="button" class="swatch-btn ${this.config.eyeColor === c.hex ? 'active' : ''}" style="background:${c.hex}" title="${c.label}" data-set="eyeColor" data-val="${c.hex}"></button>`
              ).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeTab === 'rambut') {
      return `
        <div style="display:flex;flex-direction:column;gap:11px;">
          <div>
            <div class="section-label">Gaya Rambut</div>
            <div class="chip-grid">
              ${HAIR_STYLES.map(
                (h) =>
                  `<button type="button" class="choice-chip ${this.config.hairStyle === h.id ? 'active' : ''}" data-set="hairStyle" data-val="${h.id}">${h.label}</button>`
              ).join('')}
            </div>
          </div>
          <div>
            <div class="section-label">Warna Rambut</div>
            <div class="swatch-row">
              ${HAIR_COLORS.map(
                (c) =>
                  `<button type="button" class="swatch-btn ${this.config.hairColor === c.hex ? 'active' : ''}" style="background:${c.hex}" title="${c.label}" data-set="hairColor" data-val="${c.hex}"></button>`
              ).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeTab === 'outfit') {
      return `
        <div style="display:flex;flex-direction:column;gap:11px;">
          <div>
            <div class="section-label">Atasan</div>
            <div class="chip-grid" style="margin-bottom:7px;">
              ${TOP_STYLES.map(
                (t) =>
                  `<button type="button" class="choice-chip ${this.config.topStyle === t.id ? 'active' : ''}" data-set="topStyle" data-val="${t.id}">${t.label}</button>`
              ).join('')}
            </div>
            <div class="swatch-row">
              ${OUTFIT_COLORS.map(
                (c) =>
                  `<button type="button" class="swatch-btn ${this.config.topColor === c.hex ? 'active' : ''}" style="background:${c.hex}" title="${c.label}" data-set="topColor" data-val="${c.hex}"></button>`
              ).join('')}
            </div>
          </div>

          <div>
            <div class="section-label">Bawahan ${this.config.topStyle === 'dress' ? '(Tertutup Dress)' : ''}</div>
            <div class="chip-grid" style="margin-bottom:7px;">
              ${BOTTOM_STYLES.map(
                (b) =>
                  `<button type="button" class="choice-chip ${this.config.bottomStyle === b.id ? 'active' : ''}" data-set="bottomStyle" data-val="${b.id}">${b.label}</button>`
              ).join('')}
            </div>
            <div class="swatch-row">
              ${OUTFIT_COLORS.map(
                (c) =>
                  `<button type="button" class="swatch-btn ${this.config.bottomColor === c.hex ? 'active' : ''}" style="background:${c.hex}" title="${c.label}" data-set="bottomColor" data-val="${c.hex}"></button>`
              ).join('')}
            </div>
          </div>

          <div>
            <div class="section-label">Sepatu</div>
            <div class="chip-grid" style="margin-bottom:7px;">
              ${SHOE_STYLES.map(
                (s) =>
                  `<button type="button" class="choice-chip ${this.config.shoeStyle === s.id ? 'active' : ''}" data-set="shoeStyle" data-val="${s.id}">${s.label}</button>`
              ).join('')}
            </div>
            <div class="swatch-row">
              ${OUTFIT_COLORS.slice(0, 6)
                .map(
                  (c) =>
                    `<button type="button" class="swatch-btn ${this.config.shoeColor === c.hex ? 'active' : ''}" style="background:${c.hex}" title="${c.label}" data-set="shoeColor" data-val="${c.hex}"></button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="model-box">
        <div>
          <strong>Loader .GLB / .VRM Siap Pakai (Tahap 2)</strong><br/>
          Kamu bisa langsung uji muat avatar 3D buatan sendiri dari <b>VRoid Studio (.vrm)</b>, <b>Blender</b>, <b>Sketchfab</b>, atau <b>Tripo3D (.glb)</b> di perangkatmu.
        </div>
        <input id="input-vrm-file" type="file" accept=".glb,.gltf,.vrm" style="display:none;" />
        <div class="field-row">
          <button type="button" class="btn-pill-sm" id="btn-pick-vrm" style="background:rgba(56,189,248,0.28);border-color:rgba(56,189,248,0.6);">
            📂 Muat File .GLB / .VRM
          </button>
          ${
            this.customModelLabel
              ? `<button type="button" class="btn-pill-sm" id="btn-reset-vrm">↩ Avatar Bawaan</button>`
              : ''
          }
        </div>
        ${
          this.modelStatusText
            ? `<div style="color:#7dd3fc;font-weight:600;">${escapeHtml(this.modelStatusText)}</div>`
            : ''
        }
      </div>
    `;
  }

  private bindHandlers(cityOptions: RoomCity[]): void {
    const nameInput = this.el.querySelector<HTMLInputElement>('#input-avatar-name');
    nameInput?.addEventListener('input', () => {
      this.config.name = nameInput.value;
      this.cb.onAvatarChange({ ...this.config });
    });

    const citySelect = this.el.querySelector<HTMLSelectElement>('#select-spawn-city');
    citySelect?.addEventListener('change', () => {
      const found = cityOptions.find((c) => c.id === citySelect.value) || findOrCreateCity(citySelect.value);
      this.city = found;
      this.cb.onCityChange(found);
      const enterBtn = this.el.querySelector('#btn-confirm-enter');
      if (enterBtn && !this.isInGame) {
        enterBtn.textContent = `Masuk ke ${found.name} →`;
      }
    });

    this.el.querySelector('#btn-randomize')?.addEventListener('click', () => {
      const rand = createRandomAvatar();
      if (this.config.name.trim()) rand.name = this.config.name.trim();
      this.config = rand;
      this.customModelLabel = null;
      this.cb.onResetModel();
      this.cb.onAvatarChange({ ...this.config });
      this.render();
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as TabKey;
        this.render();
      });
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.set as keyof AvatarConfig;
        const val = btn.dataset.val!;
        (this.config as unknown as Record<string, string>)[key] = val;
        this.cb.onAvatarChange({ ...this.config });
        this.render();
      });
    });

    const fileInput = this.el.querySelector<HTMLInputElement>('#input-vrm-file');
    this.el.querySelector('#btn-pick-vrm')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      this.modelStatusText = `Memuat ${file.name}...`;
      this.render();
      try {
        const label = await this.cb.onUploadModelFile(file);
        this.customModelLabel = label;
        this.modelStatusText = `✓ Model aktif: ${label}`;
      } catch (err) {
        this.modelStatusText = `Gagal memuat model: ${err instanceof Error ? err.message : 'Format tidak valid'}`;
      }
      this.render();
    });

    this.el.querySelector('#btn-reset-vrm')?.addEventListener('click', () => {
      this.customModelLabel = null;
      this.modelStatusText = 'Kembali ke avatar bawaan Aura World.';
      this.cb.onResetModel();
      this.render();
    });

    this.el.querySelector('#btn-confirm-enter')?.addEventListener('click', () => {
      if (!this.config.name.trim()) {
        this.config.name = 'Tamu' + Math.floor(100 + Math.random() * 899);
      }
      this.cb.onAvatarChange({ ...this.config });
      if (this.isInGame) {
        this.cb.onCloseInGame();
      } else {
        this.cb.onEnterWorld({ ...this.config }, this.city);
      }
    });
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
