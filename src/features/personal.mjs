/** Personal/community views use actual server records, never generated candidate data. */
import {preparationHandoffHtml,preparationQuestionScope,preparationQuestionsHref,preparationScheduleHref} from './preparation-workflow.mjs';
import {workload,workloadChart,mockSeries,mockFocus,mockExplorer,previewMockScore} from './personal-explorers.mjs';

const FALLBACK_SUBJECTS=['Analog Circuits','Communications','Control Systems','Digital Circuits','Electromagnetics','Electronic Devices','Engineering Mathematics','General Aptitude','Networks','Signals and Systems'];
const PRIVATE=new Set(['dashboard','profile','planner','mocks','reminders','admin']);
const CATEGORIES=[['GEN','General'],['GEN_EWS','EWS'],['OBC_NCL','OBC-NCL'],['SC','SC'],['ST','ST']];
export function validCalendarDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [y,m,d]=value.split('-').map(Number),x=new Date(Date.UTC(y,m-1,d));return y>=2000&&y<=2200&&x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d;}
export function localDateValue(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function localDateTimeValue(d=new Date()){return `${localDateValue(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
export function zonedDateTimeToISO(value,timeZone){
 const match=String(value).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/);if(!match||!validCalendarDate(match[1])||+match[2]>23||+match[3]>59)throw Error('Choose a valid due date and time.');
 let formatter;try{formatter=new Intl.DateTimeFormat('en-CA',{timeZone:String(timeZone),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});}catch{throw Error('Enter a valid IANA timezone.');}
 const [year,month,day]=match[1].split('-').map(Number),target=Date.UTC(year,month-1,day,+match[2],+match[3]);
 const wall=time=>{const p=Object.fromEntries(formatter.formatToParts(new Date(time)).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);};
 let guess=target;for(let i=0;i<4;i++){const delta=wall(guess)-target;if(!delta)break;guess-=delta;}
 if(wall(guess)!==target)throw Error('That clock time does not exist in the selected timezone. Choose another time.');
 if([-7200000,-3600000,-1800000,1800000,3600000,7200000].some(delta=>wall(guess+delta)===target))throw Error('That clock time is ambiguous during a timezone change. Choose another time.');
 return new Date(guess).toISOString();
}
function scheduleDates(v){
 if(!validCalendarDate(v.startDate)||!validCalendarDate(v.endDate))throw Error('Choose valid calendar dates.');
 const start=Date.parse(v.startDate+'T00:00:00Z'),end=Date.parse(v.endDate+'T00:00:00Z'),days=(end-start)/86400000+1,minutes=Number(v.dailyMinutes);
 if(days<1||days>366)throw Error('Plan dates must be ordered and span at most 366 days.');
 if(!Number.isInteger(minutes)||minutes<5||minutes>720)throw Error('Use 5–720 whole minutes per study day.');
 if(!['daily','weekly'].includes(v.mode))throw Error('Choose daily or weekly planning.');const weekday=Number(v.weekday);if(v.mode==='weekly'&&(!Number.isInteger(weekday)||weekday<0||weekday>6))throw Error('Choose a weekly study day.');
 const dates=[];for(let t=start;t<=end;t+=86400000){const d=new Date(t);if(v.mode==='weekly'&&d.getUTCDay()!==weekday)continue;dates.push(d.toISOString().slice(0,10));}if(!dates.length)throw Error('The selected weekday is outside these dates.');return dates;
}
export function buildStudyTasks(v){
 const dates=scheduleDates(v),subject=String(v.subject||'').trim(),topic=String(v.topic||'').trim();
 if(!subject||subject.length>100||!topic||topic.length>200)throw Error('Choose a subject and topic of at most 200 characters.');
 return dates.map(date=>({date,subject,topic,minutes:Number(v.dailyMinutes)}));
}
export function schedulePreview(v){
 try{
  const days=scheduleDates(v),minutes=days.length*Number(v.dailyMinutes);
  return days.length+' '+(days.length===1?'assignment':'assignments')+' · '+minutes.toLocaleString('en')+' planned minutes · '+days[0]+(days.length>1?' to '+days.at(-1):'');
 }catch(error){return error.message;}
}
export function summarizeMockAttempts(input){
 const attempts=[...(Array.isArray(input)?input:[])].filter(a=>Number.isFinite(a.score)&&Number.isFinite(a.total)&&a.total>0&&Number.isFinite(Date.parse(a.takenAt))).sort((a,b)=>Date.parse(a.takenAt)-Date.parse(b.takenAt)).map(a=>({...a,percentage:a.score/a.total*100}));
 const errors=new Map();for(const a of attempts)for(const n of a.topicNotes||[]){if(!Number.isInteger(n.errors)||n.errors<=0)continue;const key=n.subject+'\u0000'+n.topic,row=errors.get(key)||{subject:n.subject,topic:n.topic,errors:0};row.errors+=n.errors;errors.set(key,row);}
 const values=attempts.map(a=>a.percentage),accuracy=attempts.filter(a=>Number.isInteger(a.correct)&&Number.isInteger(a.incorrect)&&a.correct+a.incorrect>0).map(a=>({id:a.id,value:a.correct/(a.correct+a.incorrect)*100}));
 return {attempts,n:attempts.length,latest:attempts.at(-1)||null,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,change:values.length>1?values.at(-1)-values[0]:null,accuracy,recordedErrors:[...errors.values()].sort((a,b)=>b.errors-a.errors)};
}
export function parseTopicNotes(raw){const lines=String(raw||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(lines.length>30)throw Error('Record at most 30 topic notes.');return lines.map(line=>{const p=line.split('|').map(s=>s.trim()),errors=Number(p[2]);if(p.length!==3||!p[0]||!p[1]||p[0].length>100||p[1].length>200||!Number.isInteger(errors)||errors<1||errors>200)throw Error('Use: subject | topic | error count, one per line.');return {subject:p[0],topic:p[1],errors};});}
export function createPersonalFeature(bridge){
 const C=bridge.C,E=C.escape,icon=bridge.icon||C.icon;
 const state={generation:0,cache:new Map(),inflight:new Map(),identity:undefined,busy:false,error:'',message:'',drafts:{},expanded:new Set(),replies:new Map(),search:'',subject:'',offset:0,days:28,authView:'login'};
 let taskScope={status:'all',subject:''},mockMeasure='score',selectedMock=null,chartState=null;
 const session=()=>bridge.session?.()||{status:'unavailable'},owner=s=>s?.user?.isOwner===true,subjects=()=>bridge.subjects?.()||FALLBACK_SUBJECTS;
 const arr=v=>Array.isArray(v)?v:Array.isArray(v?.items)?v.items:[];
 const n=(v,d=0)=>Number.isFinite(v)?new Intl.NumberFormat('en',{maximumFractionDigits:d}).format(v):'—';
 const date=(v,time=false)=>{const d=new Date(v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en',time?{dateStyle:'medium',timeStyle:'short'}:{dateStyle:'medium'}).format(d):'Date unavailable';};
 const current=()=>{const route=globalThis.location?.hash?.split('?')[0]?.slice(1)||'dashboard';return route==='study-plan'?'planner':route;};
 async function api(path,options={}){const r=await bridge.api(path,options);if(r?.status==='error'||r?.status==='unavailable')throw Error(r.message||'The service is unavailable.');return r?.status==='ok'?r.data:r;}
 const panel=(title,description,body,tools='')=>`<section class="panel personal-panel"><div class="panel-head"><div><h2>${E(title)}</h2>${description?`<p class="panel-description">${E(description)}</p>`:''}</div>${tools}</div><div class="panel-content">${body}</div></section>`;
 const table=(headers,rows)=>C.DataTable({headers,rowsHtml:rows.join('')}),empty=(title,description,actionHtml='')=>C.EmptyState({title,description,actionHtml});
 const button=(action,label,data='')=>`<button class="button" data-personal-action="${action}" ${data} ${state.busy?'disabled':''}>${label}</button>`;
 const link=(route,label,params={})=>`<button class="text-link" data-personal-go="${E(route==='planner'?'study-plan':route)}" data-personal-params="${E(JSON.stringify(params))}">${E(label)} ${icon('arrow-up-right')}</button>`;
 const options=(pairs,value)=>pairs.map(p=>{const [k,l]=Array.isArray(p)?p:[p,p];return `<option value="${E(k)}" ${String(k)===String(value)?'selected':''}>${E(l)}</option>`;}).join('');
 const draft=(form,key,fallback='')=>state.drafts[form]?.[key]??fallback;
 const field=(f,key,label,type='text',fallback='',attrs='')=>`<label class="personal-field"><span>${E(label)}</span><input name="${E(key)}" type="${type}" value="${E(draft(f,key,fallback))}" ${attrs}></label>`;
 const select=(f,key,label,pairs,fallback='')=>`<label class="personal-field"><span>${E(label)}</span><select name="${E(key)}">${options(pairs,draft(f,key,fallback))}</select></label>`;
 const submit=label=>`<button class="button personal-primary" type="submit" ${state.busy?'disabled':''}>${state.busy?'Saving…':E(label)}</button>`;
 function resetUser(){state.generation++;state.identity=undefined;state.cache.clear();state.inflight.clear();state.replies.clear();state.expanded.clear();state.drafts={};state.error='';state.message='';state.busy=false;taskScope={status:'all',subject:''};mockMeasure='score';selectedMock=null;chartState=null;}
 function sync(){const s=session(),key=s.status==='authenticated'?String(s.user?.id||s.user?.userId||'authenticated'):'none';if(state.identity!==key){resetUser();state.identity=key;}return s;}

 const notices=()=> (state.error?`<div class="personal-notice personal-notice-error" role="alert">${E(state.error)}</div>`:'')+(state.message?`<div class="personal-notice" role="status">${E(state.message)}</div>`:'');
 function account(s){const website=s.user?.authProvider==='credentials'||s.capabilities?.credentialAuth&&!s.capabilities?.platformAuth;return `<div class="personal-account-bar"><span>${C.SourceBadge({label:s.user?.development?'Local development account':website?'Website account':'Private candidate workspace',iconName:'database'})}<span>${E(s.user?.displayName||'Signed-in candidate')}</span></span><div>${link('profile','Profile')}${s.capabilities?.devAuth||website?button('logout','Sign out'):s.capabilities?.platformAuth?'<a class="text-link" href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out</a>':''}</div></div>`;}
 function gate(route){
  const s=sync();if(s.status==='loading')return C.LoadingSkeleton({label:'Checking workspace session'});
  if(s.status==='authenticated')return route==='admin'&&!owner(s)?C.ErrorState({title:'Owner access required',description:'Only the configured owner can view these aggregates.',actionHtml:link('dashboard','Return to your workspace')}):null;
  if(s.status==='unavailable')return C.ErrorState({title:'Account services are not connected here',description:'This deployment has no active database-backed account service. Public research and career tools remain available. The local full-stack development service is separate.',actionHtml:button('retry','Check connection')+' '+link('monitor','Open public research')});
  const portable=s.capabilities?.credentialAuth===true;
  const params=bridge.params?.()||new URLSearchParams();
  const returnRoute=route==='dashboard'&&params.get('return')==='home'?'home':
   route==='planner'?'study-plan'+(params.size?'?'+params.toString():''):route;
  const signin=s.capabilities?.platformAuth?`<a class="button personal-auth-provider" href="${portable?'/auth/chatgpt':'/signin-with-chatgpt'}?return_to=${encodeURIComponent('/#'+returnRoute)}" target="_top">Continue with ChatGPT ${icon('arrow-up-right')}</a>`:'';
  const registration=state.authView==='register',formName=registration?'register':'login';
  const passwordField=(name,label,autocomplete)=>`<div class="personal-auth-password">${field(name,'password',label,'password','','required minlength="12" maxlength="128" autocomplete="'+autocomplete+'"')}<button type="button" data-personal-action="toggle-password" aria-label="Show password" aria-pressed="false">Show</button></div>`;
  const fields=registration?`${field('register','displayName','Your name','text','','required minlength="2" maxlength="80" autocomplete="name"')}${field('register',portable?'email':'username',portable?'Email address':'New username',portable?'email':'text','','required minlength="3" maxlength="'+(portable?'254':'64')+'" autocomplete="'+(portable?'email':'username')+'"')}${passwordField('register','Create a password','new-password')}`:`${field('login','username',portable?'Email or existing username':'Username','text','','required minlength="3" maxlength="'+(portable?'254':'64')+'" autocomplete="username"')}${passwordField('login','Password','current-password')}`;
  const form=portable||s.capabilities?.devAuth?`<div class="personal-auth-switch" role="group" aria-label="Account action"><button type="button" data-personal-action="auth-login" aria-pressed="${!registration}">Sign in</button><button type="button" data-personal-action="auth-register" aria-pressed="${registration}">Create account</button></div><form class="personal-auth-form" data-personal-form="${formName}">${fields}${registration?`<p class="personal-auth-hint">Use 12–128 characters. ${portable?'Your email is a sign-in ID; email alerts require separate address verification.':'This account is stored only in the development database.'}</p>`:''}${submit(registration?portable?'Create email account':'Create local account':portable?'Sign in with email':'Sign in locally')}</form>`:'';
  return `<section class="personal-auth-layout"><div class="personal-auth-intro"><span class="personal-auth-eyebrow">YOUR WORKSPACE</span><h2>Keep your next move<br> in one place.</h2><p>Save opportunities, plan your preparation and follow your progress.</p><ul><li><b>Build a shortlist</b><span>Keep the programmes and pathways you want to revisit.</span></li><li><b>Make preparation visible</b><span>Store study plans and your actual mock results.</span></li><li><b>Stay in control</b><span>Review your preferences and delete your records anytime.</span></li></ul>${link('monitor','Continue with public research')}</div><div class="personal-auth-card"><div class="personal-auth-heading"><span class="personal-auth-eyebrow">${portable?'EMAIL & PASSWORD':s.capabilities?.devAuth?'Local development sign-in':'SECURE SIGN-IN'}</span><h2>${registration?'Create your workspace':'Welcome back'}</h2><p>${registration?'Your website account starts here.':'Sign in to pick up where you left off.'}</p></div>${notices()}${form}${signin?`${form?'<div class="personal-auth-divider"><span>or continue with</span></div>':''}${signin}`:''}${!signin&&!form?'<p class="muted">Sign-in is not available from this deployment.</p>':''}<p class="personal-auth-footnote">Public research and career exploration are always available without an account.</p></div></section>`;
 }
 function resource(route){const r=state.cache.get(route);if(!r||r.status==='loading')return {html:C.LoadingSkeleton({label:'Loading '+names[route].toLowerCase()})};return r.status==='error'?{html:C.ErrorState({title:'Workspace data could not be loaded',description:r.error,actionHtml:button('retry','Retry')})}:{data:r.data};}
 function wrap(route,renderer){sync();const denied=PRIVATE.has(route)?gate(route):null;const shell=body=>`<div class="personal-workspace personal-workspace-${E(route)}">${body}</div>`;if(denied)return shell(denied);const r=resource(route);return shell(notices()+(PRIVATE.has(route)?account(session()):'')+(r.html||renderer(r.data)));}
 const names={dashboard:'Candidate dashboard',profile:'Candidate profile',planner:'Study planner',mocks:'Mock-test analytics',reminders:'Reminders & notifications',forum:'Discussion forum',admin:'Owner metrics'};
 const descriptions={dashboard:'Your saved decisions, preparation queue and recorded results.',profile:'Private study preferences and reminder choices.',planner:'Date-aware planning from your own subject and topic assignments.',mocks:'Your entered performance, separate from official examination statistics.',reminders:'Saved revision reminders and actual in-app delivery records.',forum:'Candidate discussion, separate from verified research evidence.',admin:'Protected aggregate operations without individual candidate records.'};
 async function collectLedger(path,{key='items',limit=100}={}){
  const generation=state.generation,identity=state.identity,maxRecords=10000,rows=[],seen=new Set();let offset=0,first;
  for(;;){
   const requested=Math.min(limit,maxRecords-rows.length+1),page=await api(path+'?'+new URLSearchParams({limit:String(requested),offset:String(offset)}));
   if(generation!==state.generation||identity!==state.identity)throw Error('The account changed while records were loading.');
   const batch=page?.[key],size=page?.limit??requested;
   if(!Array.isArray(batch)||!Number.isInteger(size)||size<1||size>requested||batch.length>size||(page?.offset!==undefined&&page.offset!==offset))throw Error('The service returned an invalid ledger page. Retry this workspace.');
   if(!first)first=page;
   for(const row of batch){if(row?.id!==undefined){const id=String(row.id);if(seen.has(id))throw Error('Records changed while the ledger was loading. Retry this workspace.');seen.add(id);}rows.push(row);}
   if(rows.length>maxRecords)throw Error('This ledger exceeds the 10,000-record workspace limit. No partial statistics are shown.');
   if(batch.length<size)return {...first,[key]:rows,loadedCount:rows.length};
   offset+=batch.length;
  }
 }
 async function load(route,force=false){
  if(route==='study-plan')route='planner';
  if(!Object.hasOwn(names,route))return;const s=sync();if(PRIVATE.has(route)&&(s.status!=='authenticated'||route==='admin'&&!owner(s)))return;if(!force&&state.cache.get(route)?.status==='ready')return;if(state.inflight.has(route))return state.inflight.get(route);state.cache.set(route,{status:'loading'});
  const identity=state.identity,generation=state.generation,task=(async()=>{try{let data;if(route==='dashboard')data=await api('/api/dashboard?date='+localDateValue());else if(route==='profile')data=await api('/api/profile');else if(route==='planner')data=await collectLedger('/api/planner',{key:'tasks',limit:520});else if(route==='mocks'){const [mocks,deadlines]=await Promise.all([collectLedger('/api/mocks'),collectLedger('/api/mock-deadlines')]);data={mocks,deadlines};}else if(route==='reminders'){const [reminders,notifications,profile]=await Promise.all([collectLedger('/api/reminders'),collectLedger('/api/notifications'),api('/api/profile')]);data={reminders,notifications,profile};}else if(route==='forum')data=await api('/api/forum?'+new URLSearchParams({search:state.search,subject:state.subject,offset:String(state.offset),limit:'20'}));else if(route==='admin')data=await api('/api/admin/metrics?days='+state.days);if(state.identity===identity&&state.generation===generation)state.cache.set(route,{status:'ready',data});}catch(e){if(state.identity===identity&&state.generation===generation)state.cache.set(route,{status:'error',error:e?.message||'The service is unavailable.'});}finally{if(state.generation===generation)state.inflight.delete(route);}})();state.inflight.set(route,task);await task;
 }
 function dashboardState(){return sync().status==='authenticated'?state.cache.get('dashboard'):undefined;}
 function dashboardView(data){
  const counts=data?.counts||{},tasks=data?.tasks||[],mocks=data?.mocks||[],estimates=data?.estimates||[],notifications=data?.notifications||[];
  const progress=Number.isFinite(counts.tasks)&&counts.tasks>0&&Number.isFinite(counts.completedTasks)?counts.completedTasks/counts.tasks*100:null;
  const cards=[['Planned tasks',counts.tasks,'Your stored schedule'],['Study completion',progress,Number.isFinite(progress)?`${n(counts.completedTasks)} completed tasks`:'Create a plan to measure progress'],['Mock attempts',counts.mocks,'Candidate-entered records'],['Saved estimates',counts.estimates,'Versioned model outputs']].map(([label,value,detail],i)=>C.StatCard({label,valueHtml:n(value,i===1?1:0)+(i===1&&Number.isFinite(value)?'<span>%</span>':''),detailHtml:E(detail)})).join('');
  return `<div class="metrics">${cards}</div><div class="personal-grid">${panel('Study queue','Upcoming assignments from your planner.',tasks.length?table(['Date','Assignment','Duration','Status'],tasks.slice(0,8).map(t=>`<tr><td>${E(t.date||t.plannedDate)}</td><td>${E(t.subject)}<small>${E(t.topic)}</small></td><td>${n(t.minutes)} min</td><td>${t.completed?'Complete':'Planned'}</td></tr>`)):empty('No saved study tasks','Choose your dates and topic to create a plan.',link('planner','Create a study plan')),link('planner','Open planner'))}${panel('Saved decisions','Model estimates are not official ranks.',estimates.length?table(['Saved','Input','Estimate','Reference'],estimates.slice(0,5).map(r=>{const x=r.estimate||r,i=r.input||x.request||{};return `<tr><td>${E(date(r.createdAt))}</td><td>${n(i.marks??x.marks,2)} marks</td><td>AIR ${n(x.rank)}</td><td>${E(i.year??x.year)}<small>${E(x.method||'Method unavailable')}</small></td></tr>`;})):empty('No saved estimates','Run Rank Intelligence and save a supported result.',link('rank','Open Rank Intelligence')))}${panel('Recent mock attempts','Your results stay separate from the official research corpus.',mocks.length?table(['Attempt','Date','Score'],mocks.slice(0,5).map(m=>`<tr><td>${E(m.title)}</td><td>${E(date(m.takenAt))}</td><td>${n(m.score,2)} / ${n(m.total)}</td></tr>`)):empty('No attempts recorded','Add a real result to begin your history.',link('mocks','Record an attempt')),link('mocks','Open mock analytics'))}${panel('Notifications','Only messages actually stored by the delivery service appear here.',notifications.length?notifications.slice(0,5).map(x=>`<article class="personal-list-item"><strong>${E(x.title)}</strong><p>${E(x.body)}</p><small>${E(date(x.createdAt,true))}</small></article>`).join(''):empty('No notifications','Durable delivery requires an active server-side runner.'),link('reminders','Manage reminders'))}</div><div class="personal-summary-links">${link('questions','Research bookmarked questions',{collection:'bookmarks'})}<span>${n(counts.bookmarks)} bookmarks · ${n(counts.reminders)} reminders</span></div>`;
 }
 function profileView(p){
  const targets=field('profile','targetMarks','Target marks out of 100 (optional)','number',p?.targetMarks??'','min="0" max="100" step="any"')+
   field('profile','targetRank','Target all-India rank (optional)','number',p?.targetRank??'','min="1" max="1000000000" step="1"');
  const preferences=select('profile','category','Category',CATEGORIES,p?.category||'GEN')+
   field('profile','targetYear','Target year','number',p?.targetYear||new Date().getFullYear()+1,'required min="2020" max="2040"')+
   field('profile','examDate','Exam date (optional)','date',p?.examDate||'')+
   field('profile','dailyMinutes','Daily study minutes','number',p?.dailyMinutes??120,'required min="5" max="720" step="1"')+
   select('profile','reminderPreference','Reminder preference',[['none','No reminders'],['in_app','In-app notifications']],p?.reminderPreference||'none')+
   field('profile','displayName','Community display name','text',p?.displayName||session().user?.displayName||'','maxlength="80" minlength="2"');
  return panel('Preparation preferences','Saved only for your authenticated account.',
   `<form data-personal-form="profile"><div class="personal-form-grid">${targets}${preferences}</div><p class="personal-form-note">Leave either target blank to clear it. The display name accompanies community contributions. Email delivery is not configured.</p><div class="personal-form-actions">${submit('Save preferences')}<a class="text-link" href="#home">Back to preparation home</a></div></form>`);
 }
 function practiceLink(subject,topic){
  const scope=preparationQuestionScope(bridge.questions?.(),subject,topic);
  if(!scope)return '<span class="muted">No matching PYQ subject</span>';
  const label=scope.topic||scope.subtopic?'Practice PYQs':'Browse subject questions';
  return '<a class="text-link prep-table-link" href="'+E(preparationQuestionsHref(scope))+'">'+label+'</a>'+(scope.unmatchedTopic?'<small>No exact PYQ tag for this assignment.</small>':'');
 }
 function taskLedger(tasks){
  if(!tasks.length)return empty('No saved tasks','A plan appears here only after it is stored successfully.');
  const model=workload(tasks,taskScope.status,taskScope.subject),practiceByAssignment=new Map();
  const cells=model.rows.map(t=>{
   const key=JSON.stringify([t.subject,t.topic]);
   if(!practiceByAssignment.has(key))practiceByAssignment.set(key,practiceLink(t.subject,t.topic));
   return '<tr><td>'+E(t.date||t.plannedDate)+'</td><td>'+E(t.subject)+'<small>'+E(t.topic)+'</small></td><td>'+n(t.minutes)+' min</td><td>'+practiceByAssignment.get(key)+'</td><td>'+button('toggle-task',t.completed?'Mark incomplete':'Complete task','data-personal-id="'+E(t.id)+'" data-personal-completed="'+!t.completed+'"')+'</td></tr>';
  });
  return workloadChart(model,taskScope,E)+'<p class="workload-result" role="status">'+n(cells.length)+' of '+n(tasks.length)+' saved tasks'+(taskScope.subject?' · '+E(taskScope.subject):'')+'</p>'+
   (cells.length?table(['Date','Assignment','Duration','Practice','Completion'],cells):empty('No tasks in this view','Choose another status or subject to see your saved assignments.'));
 }
 function draftSchedulePreview(){
  const today=localDateValue();
  return schedulePreview({startDate:draft('planner','startDate',today),endDate:draft('planner','endDate',today),mode:draft('planner','mode','daily'),weekday:draft('planner','weekday',1),dailyMinutes:draft('planner','dailyMinutes',60)});
 }
 function plannerView(data){
  const tasks=Array.isArray(data?.tasks)?data.tasks:[],complete=tasks.filter(t=>t.completed).length,minutes=tasks.reduce((s,t)=>s+(Number.isFinite(t.minutes)?t.minutes:0),0),params=bridge.params?.()||new URLSearchParams();
  const initialSubject=subjects().includes(params.get('subject'))?params.get('subject'):'';
  const requestedTopic=params.get('topic')?.trim()||'',initialTopic=requestedTopic.length<=200?requestedTopic:'';
  const query=params.toString();
  if(state.drafts.plannerPrefill!==query){
   state.drafts.plannerPrefill=query;
   if(state.drafts.planner&&(initialSubject||initialTopic))state.drafts.planner={...state.drafts.planner,...(initialSubject?{subject:initialSubject}:{}),topic:initialTopic};
  }
  const handoff=preparationHandoffHtml(E,{
   title:initialSubject?'Continue with '+initialSubject:'Connect your schedule to practice',
   description:initialSubject||initialTopic?'Review the assignment and add dates to save it to your schedule.':'Use study priorities to pick an assignment, then practice matching past questions from the task ledger.',
   links:[
    {href:'#planner',label:'Study priorities'},
    {href:preparationQuestionsHref(preparationQuestionScope(bridge.questions?.(),initialSubject,initialTopic)),label:'Browse past questions'},
    {href:'#mocks',label:'Mock Analytics'}
   ]
  });
  if(taskScope.subject&&!tasks.some(t=>t.subject===taskScope.subject))taskScope.subject='';
  const ledger=panel('Saved task ledger','Select a subject to inspect its assignments and planned minutes.','<div data-personal-task-ledger>'+taskLedger(tasks)+'</div>');
  return handoff+`<div class="metrics personal-metrics-three">${C.StatCard({label:'Scheduled tasks',valueHtml:n(tasks.length),detailHtml:'Stored in your account'})}${C.StatCard({label:'Completed',valueHtml:n(complete),detailHtml:tasks.length?`${n(complete/tasks.length*100,1)}% of scheduled tasks`:'No tasks scheduled'})}${C.StatCard({label:'Planned duration',valueHtml:n(minutes)+'<span> min</span>',detailHtml:'Sum of entered task durations'})}</div>`+(tasks.length?ledger:'')+panel('Build a schedule','Choose the dates on which to repeat this assignment.',`<form data-personal-form="planner"><div class="personal-form-grid">${field('planner','title','Plan title','text','','required minlength="2" maxlength="120"')}${select('planner','mode','Planning pattern',[['daily','Daily'],['weekly','Weekly']],'daily')}${field('planner','startDate','Start date','date',localDateValue(),'required')}${field('planner','endDate','End date','date',localDateValue(),'required')}${field('planner','dailyMinutes','Minutes per study day','number','60','required min="5" max="720" step="1"')}${select('planner','weekday','Weekly study day',[[1,'Monday'],[2,'Tuesday'],[3,'Wednesday'],[4,'Thursday'],[5,'Friday'],[6,'Saturday'],[0,'Sunday']],1)}${select('planner','subject','Subject',subjects(),initialSubject||subjects()[0])}${field('planner','topic','Topic assignment','text',initialTopic,'required maxlength="200"')}</div><output class="schedule-preview" data-personal-preview aria-live="polite"><span>Draft schedule</span><b>${E(draftSchedulePreview())}</b></output><p class="personal-form-note">Weekly plans use the selected weekday. Date-only assignments retain their calendar date. Revision delivery uses a separate reminder record.</p><div class="personal-form-actions">${submit('Save study plan')}${link('reminders','Create a revision reminder')}${link('topics','Inspect research topics')}</div></form>`)+(tasks.length?'':ledger);
 }
 function chartFor(summary){
  if(!summary.n){chartState=null;return empty('No progress history','Record an actual attempt to see normalized marks over time.');}
  const attempts=summary.attempts,values=mockSeries(attempts,mockMeasure),minimum=Math.min(0,...values.filter(Number.isFinite));
  const found=attempts.findIndex(a=>String(a.id)===selectedMock),index=found<0?attempts.length-1:found;
  chartState={attempts,values,minimum,index,measure:mockMeasure};
  const focus=mockFocus(attempts[index],index,attempts.length,values[index],mockMeasure,minimum,E);
  return mockExplorer(attempts,values,chartState,focus,E);
 }
 function mocksView(data){
  const attempts=arr(data?.mocks),deadlines=arr(data?.deadlines),summary=summarizeMockAttempts(attempts),latest=summary.latest;
  const handoff=preparationHandoffHtml(E,{
   title:'Turn mock errors into revision',
   description:'Use your recorded error topics below to find matching past questions and choose a revision assignment.',
   links:[
    {href:preparationQuestionsHref(),label:'Browse past questions'},
    {href:'#study-plan',label:'Study schedule'}
   ]
  });
  const metrics=[['Recorded attempts',summary.n,'Your actual entries'],['Mean normalized marks',summary.mean,'Percentage of entered maximum'],['Latest normalized marks',latest?.percentage,'Latest by attempt date'],['First-to-latest change',summary.change,'Percentage points; descriptive only']].map(([label,value,detail])=>C.StatCard({label,valueHtml:n(value,1),detailHtml:E(detail)})).join('');
  const subjectFields=subjects().map(s=>field('mock','subject:'+s,s+' points','number','','step="0.01"')).join('');
  const chart=C.ChartPanel({title:'Recorded score history',description:'Attempts in date order. Inspect a result to see its marks and error notes.',bodyHtml:chartFor(summary),footHtml:'Score uses each attempt’s maximum marks. Accuracy uses correct and incorrect responses where recorded.'});
  const accuracies=new Map(summary.accuracy.map(row=>[row.id,row]));

  return handoff+`<div class="metrics">${metrics}</div>`+(summary.n?chart:'')+panel('Record an attempt','Enter results you actually achieved.',`<form data-personal-form="mock"><div class="personal-form-grid">${field('mock','title','Attempt title','text','','required minlength="2" maxlength="120"')}${field('mock','takenAt','Attempt date and time','datetime-local',localDateTimeValue(),'required')}${field('mock','score','Total score','number','','required step="0.01"')}${field('mock','total','Maximum marks','number','100','required min="1" max="1000" step="0.01"')}${field('mock','durationMinutes','Duration (minutes)','number','','required min="1" max="600" step="1"')}</div><output class="schedule-preview" data-personal-mock-preview aria-live="polite"><span>Draft score</span><b>${E(previewMockScore(draft('mock','score'),draft('mock','total',100)))}</b></output><details class="personal-details"><summary>Optional subject points and error evidence</summary><div class="personal-form-grid">${subjectFields}${field('mock','correct','Correct responses','number','','min="0" max="1000" step="1"')}${field('mock','incorrect','Incorrect responses','number','','min="0" max="1000" step="1"')}${field('mock','unattempted','Unattempted responses','number','','min="0" max="1000" step="1"')}</div><label class="personal-field"><span>Topic error notes — subject | topic | error count</span><textarea name="topicNotes" rows="3" maxlength="6000" placeholder="Enter only errors you recorded">${E(draft('mock','topicNotes'))}</textarea></label><p class="personal-form-note">If you supply subject points, enter the complete breakdown so it sums to the overall score. Different subject denominators do not establish relative proficiency. Accuracy needs actual response counts; topic analysis uses your explicit error counts.</p></details>${submit('Save actual attempt')}</form>`)+(summary.n?'':chart)+panel('Recorded error topics','Descriptive counts from your explicit notes.',summary.recordedErrors.length?table(['Subject / topic','Errors','Next action'],summary.recordedErrors.map(x=>`<tr><td>${E(x.subject)}<small>${E(x.topic)}</small></td><td>${n(x.errors)}</td><td><div class="prep-inline-actions">${practiceLink(x.subject,x.topic)}<a class="text-link prep-table-link" href="${E(preparationScheduleHref(x.subject,x.topic))}">Schedule revision</a></div></td></tr>`)):empty('No topic error evidence','Add explicit topic error counts before a weakness view can be supported.'))+panel('Attempt history','No sample attempts are generated.',summary.n?table(['Attempt / date','Score','Duration','Accuracy'],[...summary.attempts].reverse().map(a=>{const accuracy=accuracies.get(a.id);return `<tr><td>${E(a.title)}<small>${E(date(a.takenAt,true))}</small></td><td>${n(a.score,2)} / ${n(a.total)}<small>${n(a.percentage,1)}%</small></td><td>${n(a.durationMinutes)} min</td><td>${accuracy?n(accuracy.value,1)+'%':'Not recorded'}</td></tr>`;})):empty('No mock results yet','Your entered history never changes the public research corpus.'))+panel('Next mock deadline','A stored deadline requires an active server runner for delivery.',`<form data-personal-form="deadline"><div class="personal-form-grid">${field('deadline','title','Mock or milestone','text','','required minlength="2" maxlength="160"')}${field('deadline','dueAt','Due date and time','datetime-local','','required')}${select('deadline','mockAttemptId','Link an owned attempt (optional)',[['','No linked attempt'],...attempts.map(a=>[a.id,a.title])],'')}${field('deadline','timezone','Timezone','text',Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Calcutta','required maxlength="80"')}</div>${submit('Save mock deadline')}</form>${deadlines.length?table(['Deadline','Due','Status','Action'],deadlines.map(d=>`<tr><td>${E(d.title)}</td><td>${E(date(d.dueAt,true))}</td><td>${E(d.scheduling||d.status||(d.completed?'complete':'saved'))}</td><td>${button('complete-deadline',d.completed?'Reopen':'Complete',`data-personal-id="${E(d.id)}" data-personal-completed="${!d.completed}"`)}</td></tr>`)):''}`);
 }
 function remindersView(data){
  const source=data?.reminders||{},rows=arr(source),notifications=arr(data?.notifications),scheduler=source.scheduler||{},preference=data?.profile?.reminderPreference;
  return `<div class="personal-notice"><span>${scheduler.active?'The server-side reminder runner is active.':'Records can be saved; durable delivery is not currently active.'} ${preference==='in_app'?'In-app notifications are enabled.':'Your profile currently disables in-app reminders.'}</span>${link('profile','Review preferences')}</div>`+panel('Create a revision reminder','Saved, active and delivered are separate states.',`<form data-personal-form="reminder"><div class="personal-form-grid">${field('reminder','title','Revision or milestone','text','','required minlength="2" maxlength="160"')}${field('reminder','dueAt','Due date and time','datetime-local','','required')}${field('reminder','timezone','Timezone','text',Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Calcutta','required maxlength="80"')}${select('reminder','cadence','Recurrence',[['once','One time'],['daily','Daily'],['weekly','Weekly']],'once')}</div><p class="personal-form-note">Delivery uses the portable server-side runner, never a browser timer. Email delivery is not connected.</p>${submit('Save reminder')}</form>`)+panel('Reminder ledger','Actual stored status for each record.',rows.length?table(['Reminder','Next due','Cadence / status','Action'],rows.map(r=>`<tr><td>${E(r.title)}</td><td>${E(date(r.nextDueAt||r.dueAt,true))}<small>${E(r.timezone)}</small></td><td>${E(r.cadence)}<small>${E(r.scheduling||r.status||(r.enabled?'saved':'paused'))}</small></td><td>${button('toggle-reminder',r.enabled?'Pause':'Enable',`data-personal-id="${E(r.id)}" data-personal-enabled="${!r.enabled}"`)}</td></tr>`)):empty('No reminders saved','Choose a due time to create a real reminder record.'))+panel('Notification centre','Delivered in-app messages only. Missing delivery is not success.',notifications.length?notifications.map(x=>`<article class="personal-notification"><div><strong>${E(x.title)}</strong><p>${E(x.body)}</p><small>${E(date(x.createdAt,true))}</small></div>${x.readAt?'<span class="status-label">Read</span>':button('read-notification','Mark read',`data-personal-id="${E(x.id)}"`)}</article>`).join(''):empty('No in-app messages','Messages appear only after actual server-side delivery.'));
 }
 function forumView(data){
  const s=sync(),threads=arr(data),signed=s.status==='authenticated';
  const filters=`<form class="personal-filter-row" data-personal-form="forum-filter"><label class="personal-field"><span>Search discussions</span><input name="search" value="${E(state.search)}" maxlength="100" placeholder="Title or discussion text"></label><label class="personal-field"><span>Subject</span><select name="subject">${options([['','All subjects'],...subjects()],state.subject)}</select></label><button class="button" type="submit">Apply filters</button></form>`;
  const create=signed?`<details class="personal-details"><summary>Start a discussion</summary><form data-personal-form="thread"><div class="personal-form-grid">${field('thread','title','Discussion title','text','','required minlength="5" maxlength="160"')}${select('thread','subject','Subject',subjects(),subjects()[0])}${field('thread','tags','Tags (comma separated)','text','','maxlength="200"')}</div><label class="personal-field"><span>Discussion</span><textarea name="body" required minlength="10" maxlength="5000" rows="4">${E(draft('thread','body'))}</textarea></label>${submit('Publish discussion')}</form></details>`:`<div class="personal-forum-signin"><p>Reading is public. Sign in to post, reply or vote.</p>${link('dashboard','Open sign-in')}</div>`;
  const cards=threads.map(t=>{const open=state.expanded.has(String(t.id)),reply=state.replies.get(String(t.id));return `<article class="personal-thread"><div class="personal-thread-head"><div><span>${E(t.subject)}</span><small>${E(t.authorDisplayName||'Candidate')} · ${E(date(t.createdAt))}</small></div><div>${button('vote-thread',`${n(t.votes)} votes`,`data-personal-id="${E(t.id)}" aria-label="Toggle vote for ${E(t.title)}"`)}${owner(s)&&t.canModerate?button('hide-thread','Hide',`data-personal-id="${E(t.id)}"`):''}</div></div><h3>${E(t.title)}</h3><p class="personal-user-text">${E(t.body)}</p>${Array.isArray(t.tags)&&t.tags.length?'<div class="personal-tags">'+t.tags.map(tag=>'<span>'+E(tag)+'</span>').join('')+'</div>':''}${button('toggle-replies',open?'Close replies':`${n(t.replyCount)} replies · View / reply`,`data-personal-id="${E(t.id)}" aria-expanded="${open}"`)}${open?`<div class="personal-replies">${!reply||reply.status==='loading'?'<p role="status">Loading replies…</p>':reply.status==='error'?`<p role="alert">${E(reply.error)}</p>${button('retry-replies','Retry replies',`data-personal-id="${E(t.id)}"`)}`:arr(reply.data).length?arr(reply.data).map(r=>`<article class="personal-reply"><div><strong>${E(r.authorDisplayName||'Candidate')}</strong><small>${E(date(r.createdAt))}</small></div><p class="personal-user-text">${E(r.body)}</p>${button('vote-reply',`${n(r.votes)} votes`,`data-personal-id="${E(r.id)}" data-personal-thread="${E(t.id)}" aria-label="Toggle reply vote"`)}${owner(s)&&r.canModerate?button('hide-reply','Hide',`data-personal-id="${E(r.id)}" data-personal-thread="${E(t.id)}"`):''}</article>`).join(''):'<p class="muted">No replies yet.</p>'}${signed?`<form data-personal-form="reply" data-personal-thread="${E(t.id)}"><label class="personal-field"><span>Your reply</span><textarea name="body" required minlength="2" maxlength="3000" rows="3">${E(draft('reply:'+t.id,'body'))}</textarea></label>${submit('Publish reply')}</form>`:'<p class="muted">Sign in to reply.</p>'}</div>`:''}</article>`;}).join('');
  return `<div class="personal-notice"><span>Candidate discussion is not verified research evidence. Do not post private personal information.</span></div>`+panel('Discussions','Filter the public conversation by subject or text.',filters+create+(threads.length?cards:empty('No matching discussions','A successful empty response contains no generated sample posts.'))+`<div class="personal-page-controls"><span>${n(data?.total??threads.length)} discussions</span>${state.offset?button('forum-previous','Previous'):''}${state.offset+threads.length<(data?.total??threads.length)?button('forum-next','Next'):''}</div>`);
 }
 function adminView(data){
  const health=data?.reminderHealth||{},adoption=data?.featureAdoption||[],usage=data?.usage||[];
  const cards=[['Registered accounts',data?.registeredUsers,'Aggregate total'],['Active accounts',data?.activeUsers,'Within selected period'],['Tracked delivery occurrences',health.attempted,'Unique non-skipped occurrences; retries do not increase this total'],['Occurrence delivery rate',health.deliveryRate,'Delivered ÷ tracked non-skipped occurrences']].map(([label,value,detail],i)=>C.StatCard({label,valueHtml:n(i===3&&Number.isFinite(value)?value*100:value,i===3?1:0)+(i===3&&Number.isFinite(value)?'<span>%</span>':''),detailHtml:E(detail)})).join('');
  return `<div class="personal-notice"><span>Owner-only aggregates. No email list, raw activity, study plans, IPs or unrestricted record exports.</span></div><div class="personal-admin-toolbar"><span>${E(data?.generatedAt?date(data.generatedAt,true):'Timestamp unavailable')}</span><div>${[7,28,90].map(days=>`<button class="button" data-personal-days="${days}" aria-pressed="${state.days===days}">${days} days</button>`).join('')}${button('retry','Refresh')}</div></div><div class="metrics">${cards}</div><div class="personal-grid">${panel('Feature adoption','Small segments stay suppressed.',adoption.length?table(['Feature','Events','Distinct accounts'],adoption.map(a=>`<tr><td>${E(a.feature)}</td><td>${a.suppressed?'Suppressed':n(a.events)}</td><td>${a.suppressed?'Suppressed':n(a.distinctUsers)}</td></tr>`)):empty('No measured adoption','No artificial engagement counts are displayed.'))}${panel('Usage by day','Zero and suppressed observations remain distinct.',usage.length?table(['Day','Observed events'],usage.map(u=>`<tr><td>${E(u.date)}</td><td>${u.suppressed?'Suppressed':n(u.events)}</td></tr>`)):empty('No measured activity','Only server-recorded aggregates are shown.'))}</div>`+panel('Reminder operations','Occurrence rate = delivered occurrences ÷ tracked non-skipped occurrences. Retries do not enlarge the denominator. Missing logs remain unavailable.',table(['Measure','Value'],[['Measurement',health.measurement||'unavailable'],['Delivered',n(health.delivered)],['Failed',n(health.failed)],['Last runner heartbeat',health.lastHeartbeatAt?date(health.lastHeartbeatAt,true):'Not reported']].map(([a,b])=>`<tr><td>${E(a)}</td><td>${E(b)}</td></tr>`)));
 }
 names['study-plan']='My study schedule';descriptions['study-plan']=descriptions.planner;
 const renderers={dashboard:()=>wrap('dashboard',dashboardView),profile:()=>wrap('profile',profileView),'study-plan':()=>wrap('planner',plannerView),mocks:()=>wrap('mocks',mocksView),reminders:()=>wrap('reminders',remindersView),forum:()=>wrap('forum',forumView),admin:()=>wrap('admin',adminView)};
 async function reload(route=current()){const generation=state.generation;state.cache.delete(route);await load(route,true);if(generation===state.generation)bridge.render();}
 async function mutate(action,message,route=current()){if(state.busy)return;const generation=state.generation;state.busy=true;state.error='';state.message='';bridge.render();try{await action();if(generation!==state.generation)return;state.message=message;state.cache.delete('dashboard');await reload(route);}catch(e){if(generation===state.generation)state.error=e?.message||'The action could not be completed.';}finally{if(generation===state.generation){state.busy=false;bridge.render();}}}
 async function loadReplies(id){const generation=state.generation,identity=state.identity;state.replies.set(String(id),{status:'loading'});bridge.render();try{const data=await collectLedger('/api/forum/'+encodeURIComponent(id)+'/replies');if(generation===state.generation&&identity===state.identity)state.replies.set(String(id),{status:'ready',data});}catch(e){if(generation===state.generation&&identity===state.identity)state.replies.set(String(id),{status:'error',error:e?.message||'Replies could not be loaded.'});}if(generation===state.generation&&identity===state.identity)bridge.render();}
 async function handleClick(event){
  const control=event.target.closest?.('[data-personal-work-status],[data-personal-work-subject],[data-personal-mock-measure]');
  if(control&&sync().status==='authenticated'){
   const {personalWorkStatus,personalWorkSubject,personalMockMeasure}=control.dataset;
   if(personalMockMeasure&&['score','accuracy'].includes(personalMockMeasure)&&chartState){
    if(personalMockMeasure===mockMeasure)return true;
    mockMeasure=personalMockMeasure;
    const html=chartFor({attempts:chartState.attempts,n:chartState.attempts.length});
    const explorer=control.closest('[data-personal-mock-explorer]');
    if(explorer?.parentElement){
     const targets=globalThis.document?.querySelectorAll('[data-personal-mock-explorer]')||[explorer];
     for(const target of targets){
      const host=target.parentElement;target.outerHTML=html;
      if(target===explorer)host.querySelector('[data-personal-mock-measure="'+mockMeasure+'"]')?.focus({preventScroll:true});
     }
    }else bridge.render();
    return true;
   }
   const tasks=state.cache.get('planner')?.data?.tasks;
   if(!Array.isArray(tasks))return false;
   if(personalWorkStatus&&['all','open','done'].includes(personalWorkStatus))taskScope.status=personalWorkStatus;
   else if(personalWorkSubject!==undefined&&(personalWorkSubject===''||tasks.some(t=>t.subject===personalWorkSubject)))taskScope.subject=taskScope.subject===personalWorkSubject?'':personalWorkSubject;
   else return false;
   const host=control.closest('[data-personal-task-ledger]');
   if(host){
    host.innerHTML=taskLedger(tasks);
    const next=[...host.querySelectorAll('button')].find(b=>personalWorkStatus?b.dataset.personalWorkStatus===personalWorkStatus:b.dataset.personalWorkSubject===personalWorkSubject);
    (next||host.querySelector('[data-personal-work-status="'+taskScope.status+'"]'))?.focus({preventScroll:true});
   }else bridge.render();
   return true;
  }
  const go=event.target.closest?.('[data-personal-go]');if(go){event.preventDefault();let params={};try{params=JSON.parse(go.dataset.personalParams||'{}');}catch{}if(go.dataset.personalGo===current())await reload();else bridge.navigate(go.dataset.personalGo,params);return true;}
  const range=event.target.closest?.('[data-personal-days]');if(range){state.days=Number(range.dataset.personalDays);await reload('admin');return true;}
  const t=event.target.closest?.('[data-personal-action]');if(!t)return false;event.preventDefault();const action=t.dataset.personalAction,id=t.dataset.personalId;
  if(action==='retry'){state.error='';if(session().status!=='authenticated')await bridge.refreshSession?.();await reload();}
  else if(action==='auth-login'||action==='auth-register'){state.authView=action==='auth-register'?'register':'login';state.error='';state.message='';bridge.render();}
  else if(action==='toggle-password'){const input=t.closest?.('.personal-auth-password')?.querySelector?.('input[name="password"]');if(input){const show=input.type==='password';input.type=show?'text':'password';t.textContent=show?'Hide':'Show';t.setAttribute('aria-label',show?'Hide password':'Show password');t.setAttribute('aria-pressed',String(show));}}
  else if(action==='logout')await mutate(async()=>{await api(session().capabilities?.credentialAuth?'/api/auth/logout':'/api/dev/logout',{method:'POST',body:{}});await bridge.refreshSession?.();sync();},'Signed out.');
  else if(action==='toggle-task')await mutate(()=>api('/api/planner/'+encodeURIComponent(id),{method:'PATCH',body:{completed:t.dataset.personalCompleted==='true'}}),'Task completion updated.','planner');
  else if(action==='complete-deadline')await mutate(()=>api('/api/mock-deadlines/'+encodeURIComponent(id),{method:'PATCH',body:{completed:t.dataset.personalCompleted==='true'}}),'Mock deadline updated.','mocks');
  else if(action==='toggle-reminder')await mutate(()=>api('/api/reminders/'+encodeURIComponent(id),{method:'PATCH',body:{enabled:t.dataset.personalEnabled==='true'}}),'Reminder status updated.','reminders');
  else if(action==='read-notification')await mutate(()=>api('/api/notifications/'+encodeURIComponent(id),{method:'PATCH',body:{read:true}}),'Notification marked read.','reminders');
  else if(action==='toggle-replies'){if(state.expanded.has(String(id)))state.expanded.delete(String(id));else{state.expanded.add(String(id));await loadReplies(id);}bridge.render();}
  else if(action==='retry-replies')await loadReplies(id);
  else if(action==='forum-next'||action==='forum-previous'){state.offset=Math.max(0,state.offset+(action==='forum-next'?20:-20));await reload('forum');}
  else if(action==='vote-thread'||action==='vote-reply'){if(session().status!=='authenticated'){bridge.navigate('dashboard');return true;}await mutate(()=>api('/api/forum/vote',{method:'POST',body:{entity:action==='vote-thread'?'thread':'reply',id}}),'Vote updated.','forum');if(t.dataset.personalThread)await loadReplies(t.dataset.personalThread);}
  else if(action==='hide-thread'||action==='hide-reply'){if(!owner(session()))return true;await mutate(()=>api('/api/forum/moderate',{method:'POST',body:{entity:action==='hide-thread'?'thread':'reply',id,hidden:true}}),'Contribution hidden.','forum');if(t.dataset.personalThread)await loadReplies(t.dataset.personalThread);}
  return true;
 }
 async function handleSubmit(event){
  const form=event.target.closest?.('form[data-personal-form]');if(!form)return false;event.preventDefault();const name=form.dataset.personalForm,v=Object.fromEntries(new FormData(form)),key=name==='reply'?'reply:'+form.dataset.personalThread:name;state.drafts[key]={...v};delete state.drafts[key].password;state.error='';state.message='';
  try{
   if(name==='forum-filter'){state.search=String(v.search||'').trim();state.subject=String(v.subject||'');state.offset=0;await reload('forum');return true;}
   if(name==='login'||name==='register'){const portable=session().capabilities?.credentialAuth===true;await mutate(async()=>{await api((portable?'/api/auth/':'/api/dev/')+name,{method:'POST',body:{...(portable&&name==='register'?{email:v.email}:{username:v.username}),password:v.password,...(name==='register'?{displayName:v.displayName}:{})}});state.drafts.login={};state.drafts.register={};await bridge.refreshSession?.();sync();if(session().status==='authenticated'&&current()==='dashboard'&&bridge.params?.().get('return')==='home')bridge.navigate('home');else await load(current(),true);},portable?(name==='login'?'Signed in.':'Website account created.'):(name==='login'?'Signed in to the local development database.':'Local account created.'));return true;}
   if(name==='profile'){
    const input={category:v.category,targetYear:Number(v.targetYear),examDate:String(v.examDate||'')||null,dailyMinutes:Number(v.dailyMinutes),reminderPreference:v.reminderPreference,displayName:v.displayName};
    for(const key of ['targetMarks','targetRank'])if(Object.hasOwn(v,key))input[key]=String(v[key]).trim()===''?null:Number(v[key]);
    if(input.examDate&&!validCalendarDate(input.examDate))throw Error('Choose a valid exam date.');
    await mutate(async()=>{await api('/api/profile',{method:'PATCH',body:input});delete state.drafts.profile;await bridge.refreshSession?.();},'Profile preferences saved.','profile');
   }
   else if(name==='planner'){const tasks=buildStudyTasks(v);await mutate(async()=>{await api('/api/planner',{method:'POST',body:{title:v.title,mode:v.mode,startDate:v.startDate,endDate:v.endDate,dailyMinutes:Number(v.dailyMinutes),tasks}});delete state.drafts.planner;},'Study plan saved.','planner');}
   else if(name==='mock'){
    const takenAt=new Date(String(v.takenAt));if(!Number.isFinite(takenAt.getTime()))throw Error('Choose a valid attempt date and time.');const input={title:v.title,takenAt:takenAt.toISOString(),score:Number(v.score),total:Number(v.total),durationMinutes:Number(v.durationMinutes),subjectScores:{},topicNotes:parseTopicNotes(v.topicNotes)};
    if(String(v.score).trim()===''||!Number.isFinite(input.score)||!Number.isFinite(input.total)||input.total<=0||input.score>input.total||input.score< -input.total)throw Error('Enter a valid score within the chosen maximum mark scale.');
    for(const s of subjects()){const raw=String(v['subject:'+s]??'').trim();if(!raw)continue;const value=Number(raw);if(!Number.isFinite(value))throw Error('Subject points must be valid numbers.');input.subjectScores[s]=value;}
    const counts=['correct','incorrect','unattempted'];if(counts.some(k=>String(v[k]||'').trim()!==''))for(const k of counts){if(String(v[k]||'').trim()===''||!Number.isInteger(Number(v[k]))||Number(v[k])<0)throw Error('Supply all response counts as non-negative whole numbers.');input[k]=Number(v[k]);}
    await mutate(async()=>{await api('/api/mocks',{method:'POST',body:input});delete state.drafts.mock;},'Actual mock attempt saved.','mocks');
   }else if(name==='reminder'||name==='deadline'){
    const dueAt=zonedDateTimeToISO(v.dueAt,v.timezone);
    const input={title:v.title,dueAt,timezone:v.timezone,...(name==='reminder'?{cadence:v.cadence}:v.mockAttemptId?{mockAttemptId:v.mockAttemptId}:{})};await mutate(async()=>{await api(name==='reminder'?'/api/reminders':'/api/mock-deadlines',{method:'POST',body:input});delete state.drafts[name];},'Record saved; its status shows actual delivery availability.',name==='reminder'?'reminders':'mocks');
   }else if(name==='thread'){const tags=[...new Set(String(v.tags||'').split(',').map(s=>s.trim()).filter(Boolean))];if(tags.length>5||tags.some(s=>s.length>30))throw Error('Use up to five tags of at most 30 characters.');await mutate(async()=>{await api('/api/forum',{method:'POST',body:{title:v.title,body:v.body,subject:v.subject,tags}});delete state.drafts.thread;},'Discussion published.','forum');}
   else if(name==='reply'){const id=form.dataset.personalThread;await mutate(async()=>{await api('/api/forum/'+encodeURIComponent(id)+'/replies',{method:'POST',body:{body:v.body}});delete state.drafts[key];},'Reply published.','forum');await loadReplies(id);}
  }catch(e){state.error=e?.message||'Check your input and try again.';bridge.render();}return true;
 }
 function exploreInput(event){
  const target=event.target;
  if(target?.dataset?.personalMockIndex!==undefined&&sync().status==='authenticated'&&chartState){
   const {attempts,values,minimum}=chartState,index=Number(target.value);
   if(!Number.isInteger(index)||index<0||index>=attempts.length)return false;
   selectedMock=String(attempts[index].id);
   if(index===chartState.index)return true;
   chartState.index=index;
   const focus=mockFocus(attempts[index],index,attempts.length,values[index],mockMeasure,minimum,E);
   for(const root of globalThis.document?.querySelectorAll('[data-personal-mock-explorer]')||[]){
    const cursor=root.querySelector('[data-mock-cursor]'),bead=root.querySelector('[data-mock-bead]'),slider=root.querySelector('[data-personal-mock-index]');
    cursor.setAttribute('x1',focus.x);cursor.setAttribute('x2',focus.x);
    bead.setAttribute('cx',focus.x);bead.setAttribute('cy',focus.y??0);bead.setAttribute('visibility',focus.y===null?'hidden':'visible');
    root.querySelector('[data-mock-description]').textContent=focus.announcement;
    slider.value=String(index);slider.setAttribute('aria-valuetext',focus.announcement);root.querySelector('[data-mock-detail]').innerHTML=focus.detail;
   }
   return true;
  }
  const form=target?.form;
  if(!['planner','mock'].includes(form?.dataset.personalForm)||sync().status!=='authenticated')return false;
  if(!target.name)return false;
  if(form.dataset.personalForm==='mock'){
   state.drafts.mock={...state.drafts.mock,[target.name]:target.value};
   if(target.name==='score'||target.name==='total'){
    const preview=form.querySelector('[data-personal-mock-preview] b');
    if(preview)preview.textContent=previewMockScore(form.elements.score.value,form.elements.total.value);
   }
   return true;
  }
  state.drafts.planner={...state.drafts.planner,[target.name]:target.value};
  const preview=form.querySelector('[data-personal-preview] b');
  if(preview)preview.textContent=draftSchedulePreview();
  return true;
 }
 return {renderers,names,descriptions,load,dashboardState,resetUser,handleClick,handleSubmit,handleChange:exploreInput,handleInput:exploreInput};
}
