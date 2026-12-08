// All values come from the authenticated ledgers. A missing response count
// stays missing when plotting accuracy, including tests with no answers.
const fmt = new Intl.NumberFormat('en', {maximumFractionDigits: 1});
const percentage = value => fmt.format(value) + '%';
const shortDate = value => new Date(value).toLocaleDateString('en', {month:'short', day:'numeric', year:'numeric'});
const measures = {score:'Score', accuracy:'Accuracy'};

export function previewMockScore(score,total){
 if(score==null||String(score).trim()==='')return 'Enter your score to preview the result.';
 const marks=Number(score),maximum=Number(total);
 if(!Number.isFinite(maximum)||maximum<1||maximum>1000)return 'Enter maximum marks from 1 to 1,000.';
 if(!Number.isFinite(marks)||marks < -maximum||marks>maximum)return 'Check the score against the maximum marks.';
 return fmt.format(marks)+' of '+fmt.format(maximum)+' marks · '+percentage(100*marks/maximum);
}

export function workload(tasks, status, subject) {
 const groups = new Map();
 const rows = [];
 for (const task of tasks) {
  if (status === 'open' && task.completed || status === 'done' && !task.completed) continue;
  const entry = groups.get(task.subject) || {subject:task.subject, open:0, done:0, count:0};
  entry.count++;
  if (Number.isFinite(task.minutes)) entry[task.completed ? 'done' : 'open'] += task.minutes;
  groups.set(task.subject, entry);
  if (!subject || subject === task.subject) rows.push(task);
 }
 const subjects = [...groups.values()].sort((a,b) => b.open+b.done-a.open-a.done || String(a.subject).localeCompare(String(b.subject),'en'));
 return {subjects, rows};
}

export function workloadChart(model, scope, escape) {
 const peak = Math.max(1,...model.subjects.map(row => row.open+row.done));
 const tools = [['all','All tasks'],['open','Open'],['done','Completed']].map(([key,label]) =>
  '<button type="button" data-personal-work-status="'+key+'" aria-pressed="'+(scope.status===key)+'">'+label+'</button>').join('');
 const bands = model.subjects.map(({subject,open,done,count}) => {
  const minutes = open+done;
  return '<button type="button" class="workload-band" data-personal-work-subject="'+escape(subject)+'" aria-pressed="'+(scope.subject===subject)+'" aria-label="'+escape(subject+', '+count+' tasks, '+open+' open minutes, '+done+' completed minutes')+'">'+
   '<span>'+escape(subject)+'</span><i class="workload-track" aria-hidden="true"><i style="width:'+(100*open/peak)+'%"></i><i style="width:'+(100*done/peak)+'%"></i></i><b>'+fmt.format(minutes)+' min</b></button>';
 }).join('');
 return '<div class="personal-work-scope"><div role="group" class="personal-explore-switch" aria-label="Filter task status">'+tools+'</div>'+
  (scope.subject?'<button type="button" class="text-link personal-clear-work" data-personal-work-subject="">Show all subjects</button>':'')+'</div>'+
  (bands?'<div class="workload-bands" role="group" aria-label="Filter tasks by subject">'+bands+'</div><div class="workload-key"><span>Open minutes</span><span>Completed minutes</span></div>':'');
}

export function mockSeries(attempts, measure) {
 return attempts.map(a => {
  if (measure === 'score') return a.percentage;
  if (!Number.isInteger(a.correct) || a.correct<0 || !Number.isInteger(a.incorrect) || a.incorrect<0 || a.correct+a.incorrect===0) return null;
  return 100*a.correct/(a.correct+a.incorrect);
 });
}

const xFor = (i,length) => length===1 ? 360 : 40+i*648/(length-1);
const yFor = (value,min) => 128-(value-min)/(100-min)*109;
const point = value => value.toFixed(2);

function historyPlot(attempts, values, measure, minimum, focus, escape) {
 const segments = [];
 let connected = false;
 const isolated = [];
 values.forEach((value,i) => {
  if (value===null) {connected=false; return;}
  const x = xFor(i,values.length), y = yFor(value,minimum);
  segments.push((connected?'L':'M')+point(x)+' '+point(y));
  if (!connected && values[i+1]==null) isolated.push('<circle cx="'+point(x)+'" cy="'+point(y)+'" r="3"/>');
  connected=true;
 });
 const ticks = minimum<0 ? [100,0,minimum] : [100,50,0];
 const ends=attempts.length===1?[[0,'middle']]:[[0,'start'],[attempts.length-1,'end']];
 return '<svg viewBox="0 0 720 162" preserveAspectRatio="none" role="img" aria-label="'+measures[measure]+' percentage by recorded attempt in chronological order">'+
  '<title>'+measures[measure]+' by recorded attempt</title><desc data-mock-description>'+escape(focus.announcement)+'</desc>'+
  ticks.map(v=>'<path class="mock-gridline" d="M40 '+point(yFor(v,minimum))+' H688"/><text x="1" y="'+point(yFor(v,minimum)+4)+'">'+fmt.format(v)+'%</text>').join('')+
  ends.map(([index,anchor])=>'<text class="mock-axis-date" x="'+point(xFor(index,attempts.length))+'" y="154" text-anchor="'+anchor+'">'+escape(shortDate(attempts[index].takenAt))+'</text>').join('')+
  '<path class="mock-score-line" d="'+segments.join(' ')+'"/><g class="mock-isolated">'+isolated.join('')+'</g>'+
  '<line class="mock-cursor" data-mock-cursor x1="'+point(focus.x)+'" x2="'+point(focus.x)+'" y1="8" y2="137"/>'+
  '<circle class="mock-bead" data-mock-bead cx="'+point(focus.x)+'" cy="'+point(focus.y??0)+'" visibility="'+(focus.y===null?'hidden':'visible')+'" r="5"/></svg>';
}

export function mockFocus(attempt, index, length, value, measure, minimum, escape) {
 const x=xFor(index,length), y=value===null?null:yFor(value,minimum),day=shortDate(attempt.takenAt);
 const available=value===null?'Accuracy unavailable':percentage(value);
 const description=measure==='score' ? fmt.format(attempt.score)+' of '+fmt.format(attempt.total)+' marks' :
  value===null?'No answered-response count for this attempt':fmt.format(attempt.correct)+' correct of '+fmt.format(attempt.correct+attempt.incorrect)+' answered';
 const notes=Array.isArray(attempt.topicNotes)?attempt.topicNotes.filter(note=>Number.isInteger(note?.errors)&&note.errors>0):[];
 const detail='<div class="mock-readout"><div><span>Attempt '+(index+1)+' of '+length+' · '+escape(day)+'</span><strong>'+escape(attempt.title)+'</strong></div><div><b>'+available+'</b><small>'+escape(description)+'</small></div></div>'+
  (notes.length?'<p class="mock-evidence-note">Recorded errors · '+notes.map(note=>escape(note.subject+' / '+note.topic)+' ('+fmt.format(note.errors)+')').join(', ')+'</p>':'');
 return {x,y,detail,announcement:attempt.title+', '+day+', '+available+', '+description};
}

export function mockExplorer(attempts, values, state, focus, escape) {
 const toolbar=Object.entries(measures).map(([key,label])=>'<button type="button" data-personal-mock-measure="'+key+'" aria-pressed="'+(state.measure===key)+'">'+label+'</button>').join('');
 const chart=historyPlot(attempts,values,state.measure,state.minimum,focus,escape);
 return '<div data-personal-mock-explorer class="personal-mock-explorer"><div class="mock-scope-tools"><div class="personal-explore-switch" role="group" aria-label="Mock chart measure">'+toolbar+'</div>'+
  (attempts.length>1?'<span>Drag to inspect an attempt</span>':'')+'</div><div class="mock-history-stage">'+chart+
  (attempts.length>1?'<input data-personal-mock-index type="range" min="0" max="'+(attempts.length-1)+'" step="1" value="'+state.index+'" aria-label="Inspect recorded mock attempt" aria-valuetext="'+escape(focus.announcement)+'">':'')+'</div>'+
  '<div data-mock-detail>'+focus.detail+'</div></div>';
}
