import {buildPreparationDashboard} from './preparation-dashboard-model.mjs';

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

  function guest(session) {
    let priorView;
    try { priorView = globalThis.localStorage?.getItem('gate-primary-view'); } catch {}
    const ready = session.status !== 'loading' && session.status !== 'unavailable';
    return '<section class="prep-home-hero" aria-labelledby="prepHomeWelcome"><div><h2 id="prepHomeWelcome">Know what to study first.</h2>' +
      '<p>Use past papers to choose a starting point, then open the questions behind it.</p><div class="prep-home-actions">' +
      action({route: 'planner', label: 'Open Study Planner'}, 'button prep-home-primary') +
      (ready ? action(authRoutes, 'button') : '') + '</div></div></section>' +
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
      section('prepHomeMocks', 'Mock performance', mockPerformance(model), link('mocks', 'Open Mock Analytics')) +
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
