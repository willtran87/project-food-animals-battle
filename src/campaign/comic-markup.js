// @ts-check
/**
 * Comic spread page markup: masthead, ledger, panels, balloons and footer (`src/campaign/comic-markup.js`).
 */
import { classifyBalloonMode } from './comic-layers.js';
import { classifySfxTheme } from '../core/narrative-audio.js';

/** Keep a name and its `(qualifier)` whole, so a long plate wraps between them. @param {string} name */
function speakerPlate(name) {
  const m = /^(.*?)\s*(\([^)]*\))$/.exec(name);
  return m ? `<span class="spk-part">${m[1]}</span> <span class="spk-part">${m[2]}</span>` : name;
}

/**
 * @param {import('./comic-data.js').ComicSpreadSpec} spread
 * @param {{ ctaLabel?: string, badgeLabel?: string, onPrevSpread?: (() => void) | null, onExitArchive?: (() => void) | null } | null} archiveOpts
 * @returns {string}
 */
export function renderSpreadHtml(spread, archiveOpts) {
  const ledgerHtml = spread.ledger
    .map(
      (item, li) =>
        `<span class="comic-ledger-chip${item.warn ? ' warn' : ''}" style="--chip-i:${li}">${item.label}: <b>${item.value}</b></span>`
    )
    .join('');

  const panelsHtml = spread.panels
    .map((p, idx) => {
      const capHtml = p.caption ? `<div class="comic-caption">${p.caption}</div>` : '';
      const bMode = classifyBalloonMode(p);
      const speakerBadgeIcon = bMode.includes('balloon-comms')
        ? `<span class="comms-eq" aria-hidden="true"><i></i><i></i><i></i></span>`
        : bMode === 'balloon-ai'
          ? `<span class="ai-led" aria-hidden="true"></span>`
          : '';
      const isRev = Boolean(p.reply && !p.speechPos && p.speechAlign === 'right' && p.reply.align !== 'right');
      const speechHtml = p.speech
        ? `<div class="comic-balloon ${bMode}${p.speechPos === 'top-right' || (!p.speechPos && p.speechAlign === 'right' && (!p.reply || isRev)) ? ' pos-right' : ''}${p.speaker ? ' has-speaker' : ''}">
             ${p.speaker ? `<span class="comic-balloon-speaker">${speakerBadgeIcon}${speakerPlate(p.speaker)}</span>` : ''}
             <span class="comic-balloon-copy">&ldquo;${p.speech}&rdquo;</span>
           </div>`
        : '';
      const rSpk = p.reply?.speaker || '';
      const rAlign = p.reply?.pos ? (p.reply.pos === 'top-right' ? ' pos-right' : '') : isRev || p.reply?.align === 'left' ? '' : ' pos-right';
      const rMode = classifyBalloonMode(/** @type {any} */ ({ speaker: rSpk, shot: p.shot }));
      const rIcon = rMode.includes('balloon-comms')
        ? `<span class="comms-eq" aria-hidden="true"><i></i><i></i><i></i></span>`
        : rMode === 'balloon-ai'
          ? `<span class="ai-led" aria-hidden="true"></span>`
          : '';
      const replyHtml = p.reply
        ? `<div class="comic-balloon comic-reply-balloon ${rMode}${rAlign} has-speaker">
             <span class="comic-balloon-speaker">${rIcon}${speakerPlate(rSpk)}</span>
             <span class="comic-balloon-copy">&ldquo;${p.reply.speech}&rdquo;</span>
           </div>`
        : '';
      const lowSpeech = p.speechPos ? '' : speechHtml;
      const lowReply = p.reply?.pos ? '' : replyHtml;
      const topHtml = p.speechPos || p.reply?.pos ? `<div class="comic-panel-top">${p.speechPos ? speechHtml : ''}${p.reply?.pos ? replyHtml : ''}</div>` : '';
      const telHtml = p.telemetry
        ? `<div class="comic-telemetry${p.telemetryAlert ? ' alert' : ''}">${p.telemetry}</div>`
        : '';
      const sfxTheme = p.sfx ? classifySfxTheme(p.sfx) : '';
      const sfxPosCls = p.sfxPos ? ` sfx-pos-${p.sfxPos}` : '';
      const sfxHtml = p.sfx ? `<div class="comic-sfx ${sfxTheme}${sfxPosCls}">${p.sfx}</div>` : '';
      const promptHtml = p.interactivePrompt
        ? `<div class="comic-interactive-prompt">
             <span class="cip-key">[${p.interactivePrompt.keyLabel}]</span>
             <span class="cip-label">${p.interactivePrompt.label}</span>
           </div>`
        : '';
      const extraCls = p.borderlessDawn ? ' borderless-dawn' : '';
      const isWideSplash = (spread.layout === 'triptych' && idx === 2) || (spread.layout === 'finale' && idx === 3);
      const initW = isWideSplash ? 1200 : 820;
      const initH = isWideSplash ? 344 : 424;

      return `
        <div class="comic-panel${extraCls}" data-panel-idx="${idx}">
          <canvas class="comic-panel-canvas" width="${initW}" height="${initH}"></canvas>
          <div class="comic-panel-halftone"></div>
          <span class="comic-panel-num">${idx + 1}</span>
          ${capHtml}
          ${sfxHtml}
          ${promptHtml}
          ${topHtml}
          <div class="comic-panel-bottom">
            ${lowSpeech && lowReply ? `<div class="comic-dialogue-row${isRev ? ' dir-reverse' : ''}">${lowSpeech}${lowReply}</div>` : `${lowSpeech}${lowReply}`}
            ${telHtml}
          </div>
        </div>
      `;
    })
    .join('');

  const dotsHtml = spread.panels
    .map((_, i) => `<span class="comic-dot" data-comic-dot="${i}"></span>`)
    .join('');

  const archiveBadgeHtml = archiveOpts?.badgeLabel
    ? `<span class="comic-archive-pill">${archiveOpts.badgeLabel}</span>`
    : '';
  const archiveBtnsHtml = archiveOpts
    ? `${archiveOpts.onPrevSpread ? `<button class="comic-btn" data-comic-act="prev-spread" id="comic-btn-prev-spread">&larr; Prev Spread</button>` : ''}
       <button class="comic-btn" data-comic-act="reveal-all" id="comic-btn-reveal-all">Reveal All</button>
       <button class="comic-btn" data-comic-act="exit-archive" id="comic-btn-exit-archive">Comic Archive <kbd>Esc</kbd></button>`
    : `<button class="comic-btn" data-comic-act="skip">Skip Spread <kbd>Esc</kbd></button>`;

  return `
    <div class="comic-sheet">
      <div class="comic-masthead">
        <div class="comic-issue-badge">
          <span class="comic-corner-seal">OFF THE MENU</span>
          <span class="comic-stamp">${spread.issueLabel}</span>
          <span class="comic-issue-title">${spread.title}</span>
          ${archiveBadgeHtml}
        </div>
        <div class="comic-ledger-bar">${ledgerHtml}</div>
      </div>

      <div class="comic-grid layout-${spread.layout}">
        ${panelsHtml}
      </div>

      <div class="comic-footer">
        <div class="comic-progress-dots">
          ${dotsHtml}
          <span id="comic-step-label">PANEL 1 OF ${spread.panels.length}</span>
        </div>
        <div class="comic-actions">
          <button class="comic-btn" data-comic-act="auto" id="comic-btn-auto">Auto-Read <kbd>A</kbd></button>
          <button class="comic-btn" data-comic-act="zoom" id="comic-btn-zoom">Focus Panel <kbd>V</kbd></button>
          ${archiveBtnsHtml}
          <button class="comic-btn primary" data-comic-act="next" id="comic-btn-next">
            Next Panel <kbd>Space</kbd>
          </button>
        </div>
      </div>
    </div>
  `;
}
