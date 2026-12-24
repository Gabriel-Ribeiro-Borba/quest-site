/* Quest — Orbi, o mascote: um planetinha azul com anel amarelo ("o mundo do conhecimento").
   Q.orbi(expr, { size, cls, label }) devolve o SVG. expr: 'normal' | 'feliz' | 'triste' | 'pensa'.
   Q.orbiSet(el, expr) troca a expressão de um Orbi já na tela, com um pulinho. */
(function () {
  const Q = window.Q = window.Q || {};
  const BLUE = '#3E63DD', BLUE_D = '#2A47A8', SPOT = '#5677E6', ZAP = '#FFC61A', DIM = '#C9BE96', EYE = '#FBFCFF';

  const spark = (cx, cy, r) => `<path class="orbi-spark" d="M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z" fill="${ZAP}"/>`;

  function face(e) {
    const s = 1.45, y = 50, d = 11, x = 50;
    let g = '';
    [x - d, x + d].forEach((ex, i) => {
      if (e === 'feliz') { g += `<path d="M${ex - 4 * s} ${y + 1.5 * s}Q${ex} ${y - 5.5 * s} ${ex + 4 * s} ${y + 1.5 * s}" fill="none" stroke="${EYE}" stroke-width="${2.8 * s}" stroke-linecap="round"/>`; return; }
      const ox = e === 'pensa' ? 1.6 * s : 0, oy = e === 'pensa' ? -1.6 * s : 0;
      g += `<ellipse cx="${ex + ox}" cy="${y + oy}" rx="${3.4 * s}" ry="${5.2 * s}" fill="${EYE}"/>`;
      if (e === 'triste') {
        const a = i === 0 ? 0.6 * s : -2.6 * s, b = i === 0 ? -2.6 * s : 0.6 * s;
        g += `<path d="M${ex - 5 * s} ${y - 7 * s}H${ex + 5 * s}V${y + b}L${ex - 5 * s} ${y + a}Z" fill="${BLUE}"/>`;
      }
    });
    const my = y + 8 * s;
    if (e === 'feliz') g += `<path d="M${x - 4.5 * s} ${my - s}Q${x} ${my + 6 * s} ${x + 4.5 * s} ${my - s}Z" fill="${EYE}" stroke="${EYE}" stroke-width="${1.2 * s}" stroke-linejoin="round"/>`;
    else if (e === 'triste') g += `<path d="M${x - 3 * s} ${my + 2 * s}Q${x} ${my - .6 * s} ${x + 3 * s} ${my + 2 * s}" fill="none" stroke="${EYE}" stroke-width="${2 * s}" stroke-linecap="round"/>`;
    else if (e === 'pensa') g += `<path d="M${x - 1 * s} ${my + .8 * s}H${x + 3.5 * s}" stroke="${EYE}" stroke-width="${2 * s}" stroke-linecap="round"/>`;
    else g += `<path d="M${x - 3 * s} ${my}Q${x} ${my + 2.6 * s} ${x + 3 * s} ${my}" fill="none" stroke="${EYE}" stroke-width="${2 * s}" stroke-linecap="round"/>`;
    return g;
  }

  // Só o desenho (sem <svg>), para reaproveitar em logos.
  function body(e = 'normal') {
    const ring = e === 'triste' ? DIM : ZAP;
    return `<ellipse cx="50" cy="54" rx="46" ry="11" transform="rotate(-14 50 54)" fill="none" stroke="${ring}" stroke-width="5"/>
      <circle cx="50" cy="57" r="29" fill="${BLUE_D}"/><circle cx="50" cy="54" r="29" fill="${BLUE}"/>
      <circle cx="67" cy="38" r="4" fill="${SPOT}"/><circle cx="34" cy="70" r="3" fill="${SPOT}"/>
      <ellipse cx="38" cy="36" rx="7" ry="4" fill="#fff" opacity=".22" transform="rotate(-35 38 36)"/>
      ${face(e)}
      <path d="M4 54A46 11 0 0 0 96 54" transform="rotate(-14 50 54)" fill="none" stroke="${ring}" stroke-width="5"/>
      ${e === 'feliz' ? spark(86, 18, 8) + spark(14, 22, 5) : e === 'triste' ? '' : spark(86, 18, 5)}`;
  }

  Q.orbiBody = body;
  Q.orbi = function (e = 'normal', o = {}) {
    const size = o.size || 96;
    const a11y = o.label ? `role="img" aria-label="${o.label}"` : 'aria-hidden="true"';
    return `<span class="orbi ${o.cls || ''}" data-orbi="${e}" style="--orbi:${size}px"><svg viewBox="0 0 100 100" ${a11y}>${body(e)}</svg></span>`;
  };
  Q.orbiSet = function (el, e) {
    if (!el) return;
    el.dataset.orbi = e;
    el.querySelector('svg').innerHTML = body(e);
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  };
})();
