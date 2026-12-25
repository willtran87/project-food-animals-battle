// @ts-check
/**
 * The practice panel (`src/ui/practice-panel.js`): what the rival does, and the damage of every hit. The same choices are
 * rows in the pause menu, where a controller can reach them.
 */
import { DRILLS } from '../combat/practice.js';
import { kbd, showKeys } from './key-labels.js';

/** @typedef {import('../combat/practice.js').Practice} Practice */

const BOIL = ['Boil fills as usual', 'Boil is always full'];

const MARKUP = `
  <div class="prac-head"><span>Practice</span><button class="prac-link" data-prac="again">Start over<kbd>Enter</kbd></button></div>
  <div class="prac-sub"><span>Your rival</span>${kbd('drill')}</div>
  <div class="prac-drills" role="group" aria-label="What your rival does">
    ${DRILLS.map((d) => `<button class="prac-chip" data-prac-drill="${d.id}">${d.name}</button>`).join('')}
  </div>
  <div class="prac-tip"></div>
  <button class="prac-chip prac-boil" data-prac="boil">Keep your boil full</button>
  <div class="prac-blows"></div>
  <div class="prac-sum"></div>`;

const PAUSE_ROWS = `
  <button class="pause-link" data-prac="drill"></button>
  <button class="pause-link" data-prac="boil"></button>`;

export class PracticePanel {
  /** @param {HTMLElement} root */
  constructor(root) {
    this.root = root;
    /** @type {Practice | null} */
    this.practice = null;
    this.el = document.createElement('div');
    this.el.className = 'practice-panel';
    this.el.style.display = 'none';
    this.el.innerHTML = MARKUP;
    root.appendChild(this.el);
    this.elRows = document.createElement('div');
    this.elRows.className = 'pause-practice';
    this.elRows.style.display = 'none';
    this.elRows.innerHTML = PAUSE_ROWS;
    root.querySelector('.pause-menu [data-act="rematch"]')?.after(this.elRows);

    const part = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (this.el.querySelector(sel));
    this.elTip = part('.prac-tip');
    this.elBlows = part('.prac-blows');
    this.elSum = part('.prac-sum');
    this.elBoil = part('.prac-boil');
    this.chips = /** @type {HTMLElement[]} */ ([...this.el.querySelectorAll('[data-prac-drill]')]);
    this._sig = '';
    for (const el of [this.el, this.elRows]) {
      // A button that keeps focus would also react to Space in the fight
      el.addEventListener('mousedown', (e) => e.preventDefault());
      el.addEventListener('click', (e) => this._click(/** @type {HTMLElement} */ (e.target)));
    }
  }

  /** @param {HTMLElement} target */
  _click(target) {
    const btn = target.closest('button');
    const p = this.practice;
    if (!btn || !p) return;
    if (btn.dataset.pracDrill) p.setDrill(btn.dataset.pracDrill);
    else if (btn.dataset.prac === 'drill') p.setDrill();
    else if (btn.dataset.prac === 'boil') p.setFullBoil();
    else if (btn.dataset.prac === 'again') p.game.resetMatch();
    this.show(p);
  }

  /** Called every frame; touches the page only when something changed. @param {Practice | null} p */
  show(p) {
    if (Boolean(p) !== Boolean(this.practice)) {
      this.el.style.display = this.elRows.style.display = p ? '' : 'none';
      this.root.classList.toggle('mode-practice', Boolean(p));
      this._sig = '';
    }
    this.practice = p;
    if (!p) return;
    const { drill, blows, streak, best, fullBoil } = p;
    const tip = showKeys(p.tip);
    const sig = [drill.id, tip, fullBoil, streak.hits, streak.dmg, best, streak.over, ...blows.map((b) => `${b.at},${b.dmg}`)].join('|');
    if (sig === this._sig) return;
    this._sig = sig;
    for (const el of this.chips) {
      const on = el.dataset.pracDrill === drill.id;
      el.classList.toggle('active', on);
      el.setAttribute('aria-pressed', String(on));
    }
    this.elBoil.classList.toggle('active', fullBoil);
    this.elBoil.setAttribute('aria-pressed', String(fullBoil));
    this.elTip.textContent = tip;
    const [rowDrill, rowBoil] = this.elRows.children;
    rowDrill.textContent = `Rival: ${drill.does.toLowerCase()}`;
    rowBoil.textContent = BOIL[Number(fullBoil)];
    this.elBlows.innerHTML = blows.length
      ? blows
          .map(
            (b) => `<div class="prac-blow${b.mine ? '' : ' taken'}">
          <span class="prac-name">${b.mine ? '' : 'You: '}${b.name}${b.times > 1 ? ` x${b.times}` : ''}</span><strong>${b.dmg}</strong>
          ${b.note ? `<span class="prac-note">${b.note}</span>` : ''}</div>`
          )
          .join('')
      : '<div class="prac-note">Hit something and its damage shows up here</div>';
    this.elSum.innerHTML = streak.hits
      ? `<div class="${streak.over ? 'over' : ''}"><span>In a row: ${streak.hits} ${streak.hits === 1 ? 'hit' : 'hits'}</span><strong>${streak.dmg}</strong></div>
        <div><span>Best in a row</span><strong>${best}</strong></div>`
      : '';
  }
}
