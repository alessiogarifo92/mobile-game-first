import { VIEW } from '../core/layout';
import { REDUCED_MOTION_QUERY, prefersReducedMotion } from '../core/motion';
import { makeQr, qrPath } from '../core/qr';
import { SHARE_LABEL, SHARE_URL, type ShareOutcome } from '../core/share';
import { copyGameLink, copyInto, shareGame, shareSheet } from './share';
import { t } from './store';
import { THEME, css } from './theme';

const SVG = 'http://www.w3.org/2000/svg';
/** `state` of the history entry the open view stands on. */
const ENTRY = 'mix-share';
const COPIED_MS = 3000;

let shown = false;

export const shareViewOpen = (): boolean => shown;

function svg(viewBox: string, paths: readonly { d: string; fill?: string; stroke?: string; width?: number }[]): SVGSVGElement {
  const el = document.createElementNS(SVG, 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('aria-hidden', 'true');
  for (const { d, fill = 'none', stroke, width } of paths) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', fill);
    if (stroke) for (const [k, v] of [['stroke', stroke], ['stroke-width', String(width)], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']] as const) path.setAttribute(k, v);
    el.append(path);
  }
  return el;
}

/**
 * The game's QR code with "Share" and "Copy link" (#324): `full` covers the screen (from the settings), `sheet` rises
 * from the bottom over the map (from the card after a win). An HTML dialog above the canvas, like the save code panel
 * (codePanel.ts), so a relayout of the scene behind it does not close it. It stands on a history entry of its own:
 * the browser's Back, and Android's through MainActivity, close it instead of leaving the game.
 */
export function openShareView(kind: 'full' | 'sheet', onClose: () => void = () => undefined): void {
  if (shown) return;
  // Sizes follow the game's scale, like its own panels; text never below 16 px.
  const k = (document.querySelector('canvas')?.getBoundingClientRect().width || 360) / VIEW.width;
  const px = (n: number, min = 0) => `${Math.max(min, Math.round(n * k))}px`;
  const full = kind === 'full';
  const ground = full ? THEME.inkCss : THEME.bgCss;
  const front = full ? THEME.paperCss : THEME.inkCss;
  const inset = (side: string) => `max(env(safe-area-inset-${side}, 0px), var(--safe-area-inset-${side}, 0px))`;

  const dialog = document.createElement('dialog');
  dialog.id = 'share-view';
  dialog.dataset.kind = kind;
  dialog.setAttribute('aria-labelledby', 'share-title');
  dialog.tabIndex = -1;
  Object.assign(dialog.style, {
    position: 'fixed', inset: '0', margin: '0', border: 'none', width: '100%', maxWidth: '100%', height: '100%', maxHeight: '100%',
    boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: '0', outline: 'none',
    background: full ? ground : `${css(THEME.ink)}99`, color: front,
    fontFamily: THEME.font.body.family, fontWeight: THEME.font.body.weight, touchAction: 'pan-y', overscrollBehavior: 'contain',
  });
  const panel = document.createElement('div');
  Object.assign(panel.style, {
    position: 'relative', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', overflowY: 'auto',
    width: '100%', maxWidth: px(VIEW.width), margin: full ? '0 auto' : 'auto auto 0', background: ground, textAlign: 'center',
    padding: `calc(${full ? px(36, 16) : px(44, 22)} + ${full ? inset('top') : '0px'}) calc(${px(48, 20)} + ${inset('right')}) calc(${px(44, 18)} + ${inset('bottom')}) calc(${px(48, 20)} + ${inset('left')})`,
    ...(full ? { flex: '1 1 auto' } : { flex: '0 1 auto', borderRadius: `${px(THEME.radius.panel * 1.5, 16)} ${px(THEME.radius.panel * 1.5, 16)} 0 0` }),
  });

  const close = document.createElement('button');
  close.type = 'button';
  close.id = 'share-close';
  close.setAttribute('aria-label', t('share.close'));
  const closeIcon = svg('0 0 24 24', [{ d: 'M5 5L19 19M19 5L5 19', stroke: front, width: 2.6 }]);
  Object.assign(closeIcon.style, { width: px(42, 20), height: px(42, 20) });
  close.append(closeIcon);
  Object.assign(close.style, {
    position: 'absolute', top: `calc(${px(20, 8)} + ${full ? inset('top') : '0px'})`, [full ? 'left' : 'right']: `calc(${px(20, 8)} + ${inset(full ? 'left' : 'right')})`,
    width: px(88, 44), height: px(88, 44), display: 'grid', placeItems: 'center', border: 'none', background: 'transparent', padding: '0', cursor: 'pointer',
  });

  const title = document.createElement('h2');
  title.id = 'share-title';
  title.textContent = full ? 'Mix & Splash' : t('share.row');
  Object.assign(title.style, {
    margin: full ? 'auto 0 0' : '0', padding: `0 ${px(80, 40)}`, flex: 'none', fontFamily: THEME.font.head.family, fontWeight: THEME.font.head.weight,
    fontSize: px(full ? THEME.type.lg : THEME.type.md, full ? 24 : 18), lineHeight: '1.2',
  });

  const qr = makeQr(SHARE_URL);
  const code = svg(`0 0 ${qr.size} ${qr.size}`, [{ d: qrPath(qr), fill: THEME.inkCss }]);
  code.id = 'share-qr';
  code.setAttribute('shape-rendering', 'crispEdges');
  // Always dark on white, whatever is around it; the quiet zone is part of the picture.
  Object.assign(code.style, {
    flex: 'none', display: 'block', width: `min(${px(full ? 500 : 400, 190)}, 46vh)`, height: 'auto', aspectRatio: '1', background: '#ffffff',
    borderRadius: px(THEME.radius.panel, 12), margin: `${px(full ? 44 : 28, 12)} 0 ${px(28, 12)}`,
  });

  const scan = document.createElement('p');
  scan.textContent = t('share.scan');
  Object.assign(scan.style, { margin: '0', flex: 'none', fontSize: px(THEME.type.md * 0.9, 16), lineHeight: '1.3' });
  const link = document.createElement('p');
  link.id = 'share-link';
  link.textContent = SHARE_LABEL;
  Object.assign(link.style, {
    margin: `${px(8, 4)} 0 0`, flex: 'none', fontSize: px(THEME.type.sm, 14), lineHeight: '1.3', overflowWrap: 'anywhere', color: full ? css(THEME.belt) : THEME.subCss,
    userSelect: 'text', webkitUserSelect: 'text', textWrap: 'balance',
  });
  // Always there, so what it says is read out and nothing moves when it appears.
  const status = document.createElement('p');
  status.id = 'share-status';
  status.setAttribute('role', 'status');
  Object.assign(status.style, { margin: full ? `${px(12, 6)} 0 auto` : `${px(12, 6)} 0`, flex: 'none', minHeight: '2.6em', textWrap: 'balance', fontSize: px(THEME.type.sm, 16), lineHeight: '1.3' });

  const buttons = document.createElement('div');
  Object.assign(buttons.style, { flex: 'none', width: '100%', display: 'flex', flexDirection: 'column', gap: px(24, 12) });
  const pill = (id: string, name: string, solid: boolean, icon?: SVGSVGElement) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    if (icon) b.append(icon);
    b.append(name);
    Object.assign(b.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: px(16, 8), minHeight: px(104, 48), width: '100%', borderRadius: '999px', cursor: 'pointer',
      background: solid ? front : 'transparent', color: solid ? ground : front, border: `2px solid ${front}`,
      fontFamily: THEME.font.head.family, fontWeight: THEME.font.head.weight, fontSize: px(THEME.type.md, 18),
    });
    buttons.append(b);
    return b;
  };

  let open = true;
  let timer: number | undefined;
  const say = (outcome: ShareOutcome) => {
    window.clearTimeout(timer);
    status.textContent = outcome === 'copied' ? t('share.copied') : outcome === 'failed' ? t('share.failed') : '';
    if (outcome === 'copied') timer = window.setTimeout(() => (status.textContent = ''), COPIED_MS);
    // The whole address, ready for the system's own Copy.
    if (outcome === 'failed') {
      link.textContent = SHARE_URL;
      window.getSelection()?.selectAllChildren(link);
    }
  };
  const copy = copyInto(dialog);
  const sheet = shareSheet();
  if (sheet) {
    const icon = svg('0 0 24 24', [
      { d: 'M8.2 10.8L15.8 6.2M8.2 13.2L15.8 17.8', stroke: ground, width: 2 },
      ...[[6, 12], [18, 5], [18, 19]].map(([x, y]) => ({ d: `M${x! - 3} ${y}a3 3 0 1 0 6 0a3 3 0 1 0-6 0`, fill: ground })),
    ]);
    Object.assign(icon.style, { width: px(44, 20), height: px(44, 20) });
    pill('share-send', t('share.button'), true, icon).addEventListener('click', () => void shareGame(sheet, copy).then(say));
  }
  pill('share-copy', t('share.copy'), !sheet).addEventListener('click', () => void copyGameLink(copy).then(say));

  const finish = () => {
    if (!open) return;
    open = false;
    shown = false;
    window.clearTimeout(timer);
    window.removeEventListener('popstate', finish);
    dialog.close();
    dialog.remove();
    onClose();
  };
  // Every way out goes through the history entry, so Back never finds a leftover one.
  const leave = () => {
    if (!open) return;
    const own = history.state === ENTRY;
    finish();
    if (own) history.back();
  };
  close.addEventListener('click', leave);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    leave();
  });
  // Chrome closes a dialog itself on a second Back or Esc, whatever `cancel` says.
  dialog.addEventListener('close', leave);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) leave();
  });
  // The map listens to the keys on the window: under the dialog the arrows would change room.
  dialog.addEventListener('keydown', (e) => e.stopPropagation());

  if (full) panel.append(close, title, code, scan, link, status, buttons);
  else panel.append(title, code, scan, link, status, buttons, close);
  dialog.append(panel);
  document.body.append(dialog);
  shown = true;
  if (history.state !== ENTRY) history.pushState(ENTRY, '');
  window.addEventListener('popstate', finish);
  dialog.showModal();
  // The dialog itself takes the focus: no button opens with a focus ring nobody asked for.
  dialog.focus();

  dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: THEME.motion.reducedMs });
  if (!full && !prefersReducedMotion(window.matchMedia?.(REDUCED_MOTION_QUERY))) panel.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: THEME.motion.jamMs, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
}
