import assert from 'node:assert/strict';
import test from 'node:test';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';

function clickExplorerControl(host, control, value) {
  const attribute = 'data-paper-' + control;
  const key = 'paper' + control[0].toUpperCase() + control.slice(1);
  const panel = {};
  const button = host.element('#test-' + control);
  button.dataset[key] = String(value);
  button.setAttribute(attribute, value);
  button.closest = selector => {
    if (selector === '.paper-explorer') return panel;
    if (selector.split(',').includes('[' + attribute + ']')) return button;
    return null;
  };
  const originalQuery = host.document.querySelectorAll;
  host.document.querySelectorAll = selector => selector === '.paper-explorer [' + attribute + ']' ? [button] : [];
  try {
    for (const handler of host.handlers.get('click')) handler({target:button});
  } finally {
    host.document.querySelectorAll = originalQuery;
  }
  assert.equal(host.document.activeElement, button, 'selected control retains focus');
  return panel.outerHTML;
}

function assertEvidence(html, year, rows, band = '') {
  const marks = rows.reduce((total, q) => total + q.marks, 0);
  const label = [rows.length, band, rows.length === 1 ? 'question' : 'questions'].filter(value => value !== '').join(' ');
  assert(html.includes('<strong>' + year + '</strong><span role="status">' + label + ' · ' + marks + (marks === 1 ? ' mark' : ' marks') + '</span>'));
  assert.deepEqual(Array.from(html.matchAll(/data-question="([^"]+)"/g), match => match[1]), rows.map(q => q.id));
  assert.equal(html.includes('No matching questions in this paper.'), rows.length === 0);
}

test('paper columns track annual counts and difficulty bands after applying Lab scope', () => {
  const host = createResearchHost();
  host.render('subjects');
  host.element('#from').value = '2021';
  host.element('#to').value = '2024';
  host.element('#subject').value = 'Communications';
  host.element('#quality').value = 'clear';
  const corpus = Array.from(host.run('R.questions'));
  const {easy, tough} = host.run('difficultyState');
  const years = [2021, 2022, 2023, 2024];
  const groups = years.map(year => corpus.filter(q => q.year === year && q.subject === 'Communications' && q.inference_eligible));
  const peak = Math.max(...groups.map(rows => rows.length));
  const html = host.run('paperExplorer()');
  assert.deepEqual(Array.from(html.matchAll(/data-paper-year="(\d+)"/g), match => Number(match[1])), years);
  years.forEach((year, index) => {
    const rows = groups[index];
    const counts = [rows.filter(q => q.toughness.score < easy).length,
      rows.filter(q => q.toughness.score >= easy && q.toughness.score < tough).length,
      rows.filter(q => q.toughness.score >= tough).length];
    const start = html.indexOf('data-paper-year="' + year + '"');
    const column = html.slice(start, html.indexOf('</button>', start));
    assert(column.includes(year + ', ' + rows.length + ' questions. Easy ' + counts[0] + ', Moderate ' + counts[1] + ', Tough ' + counts[2]));
    assert.deepEqual(Array.from(column.matchAll(/height:([\d.]+)%/g), match => Number(match[1])), counts.map(count => 100 * count / peak));
  });
  assertEvidence(html, years.at(-1), groups.at(-1));
});

test('year, format, and band controls update the exact source records and restore focus', () => {
  const host = createResearchHost();
  assert.match(host.render('distributions'), /aria-label="Explore papers by year"/);
  const year = 2021;
  const rows = Array.from(host.run('R.questions')).filter(q => q.year === year);
  assertEvidence(clickExplorerControl(host, 'year', year), year, rows);
  const toughCut = host.run('difficultyState.tough');
  const tough = rows.filter(q => q.toughness.score >= toughCut);
  assertEvidence(clickExplorerControl(host, 'band', 'Tough'), year, tough, 'Tough');
  assertEvidence(clickExplorerControl(host, 'mode', 'format'), year, rows);
  const numerical = rows.filter(q => q.type === 'NAT');
  assert(numerical.length > 0 && numerical.length < rows.length);
  assertEvidence(clickExplorerControl(host, 'band', 'NAT'), year, numerical, 'NAT');
  assertEvidence(clickExplorerControl(host, 'band', 'NAT'), year, rows);
  assert.equal(host.element('#subject').value, 'all');
});

test('difficulty exclusions and the selected score range also restrict the paper evidence', () => {
  const host = createResearchHost();
  const corpus = Array.from(host.run('R.questions'));
  const year = corpus.find(q => q.scoring_status === 'marks_to_all').year;
  host.render('difficulty');
  host.run("difficultyState.excludeMTA=true; difficultyState.confidence='high'");
  const difficultyRows = corpus.filter(q => q.year === year && q.toughness?.confidence === 'high' && q.scoring_status !== 'marks_to_all');
  assertEvidence(clickExplorerControl(host, 'year', year), year, difficultyRows);
  host.render('explorer');
  host.run('researchState.plotLow=45; researchState.plotHigh=55');
  const inBrush = corpus.filter(q => q.year === year && q.toughness?.score >= 45 && q.toughness.score <= 55);
  assertEvidence(host.run('paperExplorer()'), year, inBrush);
  const occupied = new Set(corpus.filter(q => q.year === year).map(q => q.toughness?.score));
  const missing = Array.from({length: 101}, (_, value) => value).find(score => !occupied.has(score));
  assert(missing !== undefined);
  host.run('researchState.plotLow=researchState.plotHigh=' + missing);
  assertEvidence(host.run('paperExplorer()'), year, []);
});
