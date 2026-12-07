// Half-open 50-point bins on the published 0–1000 GATE score scale.
// The final bin includes 1000. Four neighbouring bins form one selectable band.
const STEP = 50;
const BINS = 20;
const GROUP = 4;
const format = new Intl.NumberFormat('en', {maximumFractionDigits: 2});
const records = count => format.format(count) + (count === 1 ? ' record' : ' records');
const valid = value => Number.isFinite(value) && value >= 0 && value <= 1000;
const indexFor = value => Math.min(BINS - 1, Math.floor(value / STEP));
const bandName = band => band === 4 ? '800 to 1000' : (band * 200) + ' to under ' + ((band + 1) * 200);

export const programmeCutoff = row => row.metric === 'gate_score' ? row.cutoff : null;
export const roundCutoff = row => row.metric === 'gate_score' ? row.closingScore : null;

export function cutoffBandRows(rows, band, readScore) {
 if (band === null) return rows;
 return rows.filter(row => {
  const value = readScore(row);
  return valid(value) && Math.floor(indexFor(value) / GROUP) === band;
 });
}

export function cutoffSpectrum({rows, readScore, band, score, approximate, kind, route, unavailable = ''}) {
 const counts = Array(BINS).fill(0);
 let numeric = 0;
 for (const row of rows) {
  const value = readScore(row);
  if (!valid(value)) continue;
  counts[indexFor(value)]++;
  numeric++;
 }
 const peak = Math.max(1, ...counts);
 const empty = unavailable || (numeric ? '' : rows.length ? 'These records have no numeric GATE score references.' : 'No records match these filters.');
 const marked = !empty && valid(score);
 const markerText = marked ? (approximate ? 'Model score ' : 'Your score ') + format.format(score) : '';
 const metric = kind === 'round' ? 'closing score' : 'lower reference';
 const action = kind === 'round' ? 'data-atlas-action="band"' : 'data-admissions-action="band" data-admissions-section="' + route + '"';
 const totals = Array.from({length: BINS / GROUP}, (_, i) =>
  counts.slice(i * GROUP, (i + 1) * GROUP).reduce((sum, value) => sum + value, 0));
 const bands = totals.map((total, i) => {
  const bars = counts.slice(i * GROUP, (i + 1) * GROUP);
  const description = bandName(i) + ' GATE points, ' + records(total);
  return '<button type="button" class="cutoff-spectrum-band" ' + action + ' data-cutoff-band="' + i + '" data-band-hint="' + bandName(i) + ' · ' + records(total) + '" aria-label="' + description + '" title="' + description + '" aria-pressed="' + (band === i) + '">' +
   bars.map(n => '<i aria-hidden="true" style="--bar-height:' + (100 * n / peak).toFixed(2) + '%"></i>').join('') + '</button>';
 }).join('');
 const caption = band === null ? 'Select a score band to filter records.' : records(totals[band]) + ' from ' + bandName(band) + '. Select again to clear.';
 return '<figure class="cutoff-spectrum" data-cutoff-spectrum aria-label="Historical GATE score distribution">' +
  '<figcaption><span>Historical cutoff distribution</span><strong data-spectrum-count>' + (unavailable ? '—' : format.format(numeric)) + '</strong><small>' + metric + (numeric === 1 ? '' : 's') + '</small></figcaption>' +
  '<div class="cutoff-spectrum-chart" ' + (empty ? 'hidden' : '') + '><div class="cutoff-spectrum-field">' + bands +
  '<span class="cutoff-spectrum-marker" aria-hidden="true" style="left:' + (marked ? score / 10 : 0) + '%" ' + (marked ? '' : 'hidden') + '></span></div>' +
  '<div class="cutoff-spectrum-axis" aria-hidden="true"><span>0</span><span>200</span><span>400</span><span>600</span><span>800</span><span>1000</span></div></div>' +
  '<div class="cutoff-spectrum-caption"><span data-spectrum-caption role="status">' + (empty || caption) + '</span><strong data-spectrum-score ' + (marked ? '' : 'hidden') + '>' + markerText + '</strong></div>' +
  '</figure>';
}

// Keep the bars and native buttons mounted so filtering can animate their actual
// height change and keyboard focus survives selecting a band.
export function patchCutoffSpectrum(root, html) {
 if (!root?.ownerDocument) return;
 const template = root.ownerDocument.createElement('template');
 template.innerHTML = html;
 const next = template.content.firstElementChild;
 for (const selector of ['[data-spectrum-count]', '[data-spectrum-caption]', '[data-spectrum-score]']) {
  const element = root.querySelector(selector), updated = next.querySelector(selector);
  if (element.textContent !== updated.textContent) element.textContent = updated.textContent;
  element.hidden = updated.hidden;
 }
 const marker = root.querySelector('.cutoff-spectrum-marker'), updatedMarker = next.querySelector('.cutoff-spectrum-marker');
 marker.style.left = updatedMarker.style.left;
 marker.hidden = updatedMarker.hidden;
 root.querySelector('.cutoff-spectrum-chart').hidden = next.querySelector('.cutoff-spectrum-chart').hidden;
 const bands = root.querySelectorAll('[data-cutoff-band]');
 next.querySelectorAll('[data-cutoff-band]').forEach((updated, index) => {
  const button = bands[index];
  for (const name of ['title', 'aria-pressed', 'aria-label', 'data-band-hint']) button.setAttribute(name, updated.getAttribute(name));
  for (let i = 0; i < GROUP; i++) button.children[i].style.cssText = updated.children[i].style.cssText;
 });
}
