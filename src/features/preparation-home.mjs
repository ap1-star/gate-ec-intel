import {buildPreparationDashboard} from './preparation-dashboard-model.mjs';
import {buildMarksStudyPriorities} from '../domains/study-priorities.mjs';

const number = new Intl.NumberFormat('en-IN', {maximumFractionDigits: 2});
const calendarDate = new Intl.DateTimeFormat('en-IN', {dateStyle: 'medium', timeZone: 'UTC'});
const localDate = new Intl.DateTimeFormat('en-IN', {dateStyle: 'medium'});
const format = value => Number.isFinite(value) ? number.format(value) : 'Unavailable';
const formatDate = (value, formatter) => Number.isFinite(Date.parse(value)) ? formatter.format(new Date(value)) : 'Date unavailable';
const authRoutes = {route: 'dashboard', params: {return: 'home'}, label: 'Sign in or create an account'};
const tools = [
  ['planner', 'Study Planner', 'Choose what to study using historical marks and topic patterns.', 'rows-3'],
  ['study-plan', 'Study Schedule', 'Turn priorities into dated tasks and record completion.', 'rows-3'],
  ['questions', 'PYQ Intelligence', 'Practice matching past-paper questions.', 'file-text'],
  ['mocks', 'Mock Analytics', 'Record results and identify topics to revisit.', 'activity'],
];
const publicTools = [
  tools[2],
  ['lab', 'Research Lab', 'Explore historical distributions, methods and source records.', 'flask-conical'],
  ['admissions', 'Admissions', 'Explore rank estimates, programmes and historical cutoffs.', 'database'],
  ['recruitment', 'Careers', 'Find technical exams and review official eligibility evidence.', 'network'],
];
const destinations = new Set(['dashboard', 'planner', 'study-plan', 'questions', 'mocks', 'profile', 'rank', 'lab', 'admissions', 'recruitment']);

export function createPreparationHomeFeature(bridge, personal) {
  const C = bridge.C, E = C.escape, icon = bridge.icon || C.icon;
  let historicalModel, selectedYear = null;
  const href = ({route, params = {}}) => {
    const query = new URLSearchParams(params).toString();
    return '#' + (destinations.has(route) ? route : 'planner') + (query ? '?' + query : '');
  };
  const action = (item, className = 'prep-home-link') =>
    '<a class="' + className + '" href="' + E(href(item)) + '">' + E(item.label) + '</a>';
  const link = (route, label, params) => action({route, label, params});
  const section = (id, title, body, toolbar = '') =>
    '<section class="prep-home-panel" aria-labelledby="' + id + '"><div class="prep-home-section-head"><h2 id="' + id + '">' + E(title) +
    '</h2>' + toolbar + '</div>' + body + '</section>';
  const empty = message => '<p class="prep-home-empty">' + E(message) + '</p>';
  const toolList = entries => '<ul class="prep-home-tool-list">' + entries.map(([route, name, description, symbol]) =>
    '<li><a href="#' + route + '">' + icon(symbol) + '<span><strong>' + E(name) + '</strong><small>' +
    E(description) + '</small></span>' + icon('arrow-up-right') + '</a></li>').join('') + '</ul>';

  function paperMix(previousYear = null) {
    historicalModel ??= buildMarksStudyPriorities(bridge.questions?.() || []);
    const {years, coreRows, basis} = historicalModel;
    if (!years.length || !coreRows.length) return empty('Historical core-subject records are unavailable.');
    const year = selectedYear ?? years.at(-1);
    const field = basis === 'marks' ? 'marks' : 'questionCount';
    const unit = basis === 'marks' ? 'marks' : 'questions';
    const paper = coreRows.map(row => ({
      subject: row.subject,
      annual: row.annual.find(item => item.year === year),
      previous: row.annual.find(item => item.year === previousYear),
    })).sort((a, b) => b.annual[field] - a.annual[field] || a.subject.localeCompare(b.subject, 'en'));
    const peak = Math.max(1, ...paper.map(row => row.annual[field]));
    const earlierPeak = Math.max(1, ...paper.map(row => row.previous?.[field] ?? 0));
    const leader = paper[0].annual[field];
    const leading = paper.filter(row => row.annual[field] === leader).map(row => row.subject);
    const description = leader === 0 ? 'No core-subject questions in this year.' :
      leading.join(' and ') + (leading.length > 1 ? ' tied at ' : ' led with ') + format(leader) + ' ' + unit + '.';
    const options = years.map(value => '<button type="button" data-prep-paper-year="' + value + '" aria-pressed="' +
      (year === value) + '">' + value + '</button>').join('');
    return '<section class="prep-paper-mix" aria-labelledby="prepMixTitle"><div class="prep-mix-intro"><h2 id="prepMixTitle">Which core subjects carried the most ' + unit + '?</h2>' +
      '<p class="prep-mix-description" role="status">' + E(year + ' · ' + description) + '</p>' +
      (historicalModel.fallbackNote ? '<p class="prep-home-note">' + E(historicalModel.fallbackNote) + '</p>' : '') +
      '<div class="prep-mix-years" role="group" aria-label="Choose an exam year">' + options + '</div></div>' +
      '<ol class="prep-mix-rows" aria-label="Highest allocations in ' + year + '">' + paper.filter(row => row.annual[field] > 0).slice(0, 3).map(row => {
        const count = row.annual[field], size = count / peak, oldSize = previousYear ? (row.previous?.[field] ?? 0) / earlierPeak : size;
        const url = href({route:'questions', params:{prep:'1', paperYear:year, subject:row.subject}});
        return '<li><a href="' + E(url) + '" aria-label="' + E('Open ' + row.subject + ' questions from ' + year + ', ' + count + ' ' + unit) + '">' +
          '<span>' + E(row.subject) + '</span><strong>' + format(count) + ' ' + unit + '</strong>' +
          '<span class="prep-mix-track" aria-hidden="true"><i style="--mix-scale:' + size + ';--mix-from:' + oldSize + '"></i></span></a></li>';
      }).join('') + '</ol></section>';
  }

  function guest(session) {
    let priorView;
    try { priorView = globalThis.localStorage?.getItem('gate-primary-view'); } catch {}
    const ready = session.status !== 'loading' && session.status !== 'unavailable';
    return '<section class="prep-home-hero" aria-labelledby="prepHomeWelcome"><div><h2 id="prepHomeWelcome">Know what to study first.</h2>' +
      '<p>Use past papers to choose a starting point, then open the questions behind it.</p><div class="prep-home-actions">' +
      action({route: 'planner', label: 'Open Study Planner'}, 'button prep-home-primary') +
      (ready ? action(authRoutes, 'button') : '') + '</div></div></section>' + paperMix() +
      section('prepHomeExplore', 'Explore GATE EC', toolList(publicTools),
        priorView === 'lab' ? link('lab', 'Resume Research Lab') : '') +
      (ready ? '<p class="prep-home-note">An account saves your goals, study tasks and mock results. The Study Planner and research tools are available to everyone.</p>' : '');
  }

  function summary(label, value, detail) {
    return '<div class="prep-home-metric"><dt>' + E(label) + '</dt><dd><strong>' + E(value) +
      '</strong><small>' + E(detail) + '</small></dd></div>';
  }

  function overview(model) {
    const {targets, syllabusProgress: coverage, mockPerformance: mocks} = model;
    const latest = mocks?.latest;
    return '<dl class="prep-home-metrics" aria-label="Preparation at a glance">' +
      summary('Target marks', targets.marks == null ? 'Not set' : format(targets.marks) + ' / 100', 'Your GATE EC marks goal') +
      summary('Target rank', targets.rank == null ? 'Not set' : 'AIR ' + format(targets.rank), 'Your all-India rank goal') +
      summary('Syllabus progress', coverage ? format(coverage.completedTopics) + ' / ' + format(coverage.totalTopics) : 'Unavailable',
        'Historical topic groups matched by completed Study Schedule tasks') +
      summary('Latest mock', latest ? format(latest.score) + ' / ' + format(latest.total) : 'No attempts', latest ? formatDate(latest.takenAt, localDate) : 'Record a result in Mock Analytics') +
      '</dl>';
  }

  function upcoming(model) {
    const rows = model.upcomingTasks || [];
    const overdue = model.overdueTaskCount;
    return (rows.length ? '<ul class="prep-home-records">' + rows.map(task =>
      '<li><div><strong>' + E(task.topic) + '</strong><small>' + E(task.subject) + '</small></div><div class="prep-home-record-meta"><time datetime="' +
      E(task.date) + '">' + E(formatDate(task.date, calendarDate)) + '</time><small>' + E(format(task.minutes)) + ' min</small></div></li>').join('') +
      '</ul>' : empty(overdue == null ? 'Upcoming task data is unavailable.' : 'No upcoming tasks are saved.')) +
      (overdue > 0 ? '<p class="prep-home-note">' + E(format(overdue)) + ' overdue ' + (overdue === 1 ? 'task' : 'tasks') + ' in Study Schedule.</p>' : '');
  }

  function revision(model) {
    const rows = model.revisionPriorities || [];
    if (!rows.length) return empty('Add topic errors to a mock attempt to identify revision priorities.');
    return '<p class="prep-home-note">Ordered by the errors you recorded in recent mocks.</p><ul class="prep-home-records">' + rows.map(row =>
      '<li><div><strong>' + E(row.topic) + '</strong><small>' + E(row.subject) + '</small></div><div class="prep-home-record-meta"><span>' +
      E(format(row.errors)) + (row.errors === 1 ? ' error' : ' errors') + '</span>' + (row.action ? action(row.action) : '') + '</div></li>').join('') +
      '</ul>';
  }

  function mockPerformance(model) {
    const mocks = model.mockPerformance;
    if (!mocks?.latest) return empty(mocks?.attemptCount === 0 ? 'No mock attempts are recorded.' : 'Mock performance is unavailable.');
    const change = mocks.change;
    return '<dl class="prep-home-mock-stats">' +
      summary('Recorded attempts', format(mocks.attemptCount), 'Your total saved attempts') +
      summary('Recent mean', Number.isFinite(mocks.mean) ? format(mocks.mean) + '%' : 'Unavailable',
        'Across ' + format(mocks.recentAttemptCount) + ' recent ' + (mocks.recentAttemptCount === 1 ? 'attempt' : 'attempts')) +
      summary('Recent change', Number.isFinite(change) ? (change > 0 ? '+' : '') + format(change) + ' pp' : 'Needs two attempts',
        'First to last normalized score in the recent set') +
      '</dl>';
  }

  function authenticated(session, resource) {
    const welcome = session.user?.displayName ? 'Welcome, ' + session.user.displayName : 'Your preparation';
    const header = '<section class="prep-home-hero" aria-labelledby="prepHomeWelcome"><div><h2 id="prepHomeWelcome">' + E(welcome) +
      '</h2><p>Your goals, study tasks and actual mock results in one place.</p></div><div class="prep-home-actions">' +
      action({route: 'profile', label: 'Edit targets'}, 'button') + '</div></section>';
    if (resource?.status === 'error') return header + C.ErrorState({
      title: 'Preparation data could not be loaded',
      description: resource.error,
      actionHtml: '<button type="button" class="button" data-prep-home-retry>Retry</button>',
    }) + section('prepHomeWorkflow', 'Preparation tools', toolList(tools));
    if (resource?.status !== 'ready') return header + C.LoadingSkeleton({label: 'Loading your preparation data'});
    const model = buildPreparationDashboard({session, dashboard: resource.data, questions: bridge.questions()});
    const next = model.recommendation;
    return header + overview(model) +
      (next ? '<section class="prep-home-next" aria-labelledby="prepHomeNext"><div><h2 id="prepHomeNext">Recommended next step</h2><strong>' +
        E(next.title) + '</strong><p>' + E(next.detail) + '</p></div>' +
        (next.action ? action(next.action, 'button prep-home-primary') : '') + '</section>' : '') +
      '<div class="prep-home-grid">' +
      section('prepHomeUpcoming', 'Upcoming tasks', upcoming(model), link('study-plan', 'Open schedule')) +
      section('prepHomeRevision', 'Revision priorities', revision(model), link('questions', 'Open PYQs')) +
      '</div>' +
      section('prepHomeMocks', 'Mock performance', mockPerformance(model), link('mocks', 'Open Mock Analytics')) + paperMix() +
      section('prepHomeWorkflow', 'Preparation tools', toolList(tools));
  }

  function renderHome() {
    const session = bridge.session();
    const body = session.status === 'authenticated' ? authenticated(session, personal.dashboardState()) : guest(session);
    return '<div class="prep-home">' + body + '</div>';
  }

  function load() {
    return personal.load('dashboard');
  }

  async function handleClick(event) {
    const choice = event.target.closest?.('[data-prep-paper-year]');
    if (choice) {
      const year = Number(choice.dataset.prepPaperYear);
      if (!historicalModel?.years.includes(year)) return;
      const previous = selectedYear ?? historicalModel.years.at(-1);
      if (year === previous) return;
      selectedYear = year;
      const panel = choice.closest('.prep-paper-mix');
      if (!panel?.ownerDocument) { bridge.render(); return; }
      const template = panel.ownerDocument.createElement('template');
      template.innerHTML = paperMix(previous);
      const next = template.content;
      panel.querySelector('.prep-mix-description').textContent = next.querySelector('.prep-mix-description').textContent;
      for (const button of panel.querySelectorAll('[data-prep-paper-year]')) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.prepPaperYear) === year));
      }
      const list = panel.querySelector('.prep-mix-rows'), updatedList = next.querySelector('.prep-mix-rows');
      list.innerHTML = updatedList.innerHTML;
      list.setAttribute('aria-label', updatedList.getAttribute('aria-label'));
      return;
    }
    if (!event.target.closest?.('[data-prep-home-retry]')) return;
    const pending = personal.load('dashboard', true);
    bridge.render();
    await pending;
    if (bridge.currentRoute() === 'home') bridge.render();
  }

  return {
    renderers: {home: renderHome},
    names: {home: 'Preparation home'},
    descriptions: {home: 'Plan, practice and review for GATE Electronics and Communication.'},
    load,
    handleClick,
  };
}
