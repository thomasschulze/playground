// Kleine DOM-Helfer, gemeinsamer Tooltip-Dienst und Modal-Verwaltung.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function el(html, root = null) { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstElementChild; if (root) root.appendChild(n); return n; }

/** Tooltip-Dienst: Inhalte werden mit reg() registriert und über data-tip am Element referenziert. */
export class Tooltip {
  constructor(node) { this.node = node; this.items = new Map(); this.n = 0; this.pinned = null; this.bindGlobal(); }
  reg(html) { const id = ++this.n; this.items.set(id, html); return id; }
  clear() { this.items.clear(); this.hide(); }
  attr(html) { return `data-tip="${this.reg(html)}"`; }
  bindGlobal() {
    document.addEventListener('mousemove', (e) => {
      const t = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!t) { this.hide(); return; }
      const html = this.items.get(+t.dataset.tip);
      if (!html) { this.hide(); return; }
      this.show(html, e.clientX, e.clientY);
    });
    document.addEventListener('mouseleave', () => this.hide());
  }
  show(html, x, y) {
    const n = this.node;
    if (n.dataset.cur !== html) { n.innerHTML = html; n.dataset.cur = html; }
    n.style.display = 'block';
    const w = n.offsetWidth, h = n.offsetHeight;
    n.style.left = `${Math.min(window.innerWidth - w - 8, x + 16)}px`;
    n.style.top = `${Math.min(window.innerHeight - h - 8, Math.max(8, y + 12))}px`;
  }
  hide() { this.node.style.display = 'none'; this.node.dataset.cur = ''; }
}

/** Genau ein offenes Fenster; schließt per Esc. onClose wird beim Schließen gerufen. */
export class Modal {
  constructor(root) { this.root = root; this.cur = null; this.onClose = null; this.root.addEventListener('mousedown', (e) => { if (e.target === this.root && this.cur?.dismiss !== false) this.close(); }); }
  get isOpen() { return !!this.cur; }
  get id() { return this.cur?.id || null; }
  open(id, html, { cls = '', dismiss = true, onClose = null } = {}) {
    this.close(true);
    this.root.innerHTML = `<div class="win ${cls}" data-win="${id}">${html}</div>`;
    this.root.classList.add('on');
    this.cur = { id, dismiss }; this.onClose = onClose;
    return this.root.firstElementChild;
  }
  /** Inhalt neu zeichnen, ohne das Fenster zu schließen. */
  update(html) { if (this.cur) this.root.firstElementChild.innerHTML = html; return this.root.firstElementChild; }
  close(silent = false) {
    if (!this.cur) return;
    const cb = this.onClose; this.cur = null; this.onClose = null;
    this.root.classList.remove('on'); this.root.innerHTML = '';
    if (!silent && cb) cb();
  }
}
