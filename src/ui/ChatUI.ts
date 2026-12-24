import { ChatMessage } from '../types';

const QUICK_REPLIES = [
  'Halo semua! 👋',
  'Yuk ngopi di Kafe Aura ☕',
  'Keren banget avatarnya! ✨',
  'Lagi nongkrong di sini 😊'
];

export class ChatUI {
  public readonly el: HTMLDivElement;
  private feedEl!: HTMLElement;
  private composerEl!: HTMLElement;
  private inputEl!: HTMLInputElement;
  private expanded = false;
  private messages: ChatMessage[] = [];
  private unread = 0;
  private onSend: (text: string) => void;
  private onUnreadChange: (count: number) => void;

  constructor(onSend: (text: string) => void, onUnreadChange: (count: number) => void) {
    this.onSend = onSend;
    this.onUnreadChange = onUnreadChange;

    this.el = document.createElement('div');
    this.el.className = 'chat-dock hidden';
    this.buildDom();
  }

  public show(): void {
    this.el.classList.remove('hidden');
  }

  public hide(): void {
    this.el.classList.add('hidden');
    this.setExpanded(false);
  }

  public toggleExpanded(): void {
    this.setExpanded(!this.expanded);
  }

  public setExpanded(open: boolean): void {
    this.expanded = open;
    this.el.classList.toggle('expanded', open);
    this.composerEl.classList.toggle('hidden', !open);
    if (open) {
      this.unread = 0;
      this.onUnreadChange(0);
      this.feedEl.scrollTop = this.feedEl.scrollHeight;
      setTimeout(() => this.inputEl.focus(), 40);
    }
  }

  public clearMessages(): void {
    this.messages = [];
    this.renderMessages();
  }

  public addMessage(msg: ChatMessage): void {
    this.messages.push(msg);
    if (this.messages.length > 50) {
      this.messages.shift();
    }
    this.renderMessages();
    if (!this.expanded && !msg.system) {
      this.unread++;
      this.onUnreadChange(this.unread);
    }
  }

  private buildDom(): void {
    this.el.innerHTML = `
      <div class="chat-feed" id="chat-feed"></div>
      <div class="chat-composer glass hidden" id="chat-composer">
        <div class="quick-chat-row">
          ${QUICK_REPLIES.map(
            (q) => `<button type="button" class="quick-chip" data-quick="${q}">${q}</button>`
          ).join('')}
        </div>
        <form class="chat-input-row" id="chat-form">
          <input
            id="chat-input"
            type="text"
            maxlength="140"
            autocomplete="off"
            placeholder="Ketik pesan obrolan room..."
          />
          <button type="submit" class="chat-send-btn">Kirim</button>
        </form>
      </div>
    `;

    this.feedEl = this.el.querySelector('#chat-feed')!;
    this.composerEl = this.el.querySelector('#chat-composer')!;
    this.inputEl = this.el.querySelector('#chat-input')!;

    this.feedEl.addEventListener('click', () => {
      if (!this.expanded) this.setExpanded(true);
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.quick || '';
        if (text) {
          this.onSend(text);
          this.setExpanded(false);
        }
      });
    });

    this.el.querySelector('#chat-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = this.inputEl.value.trim();
      if (!val) return;
      this.onSend(val);
      this.inputEl.value = '';
    });
  }

  private renderMessages(): void {
    const visible = this.expanded ? this.messages : this.messages.slice(-3);
    if (visible.length === 0) {
      this.feedEl.innerHTML = `<div class="chat-line system">💬 Ketuk Chat untuk mulai mengobrol di room ini.</div>`;
      return;
    }

    this.feedEl.innerHTML = visible
      .map((m) => {
        if (m.system) {
          return `<div class="chat-line system">${escapeHtml(m.text)}</div>`;
        }
        return `<div class="chat-line"><strong>${escapeHtml(m.name)}:</strong>${escapeHtml(m.text)}</div>`;
      })
      .join('');
    this.feedEl.scrollTop = this.feedEl.scrollHeight;
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
