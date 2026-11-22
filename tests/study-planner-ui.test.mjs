import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';
import {buildStudyPriorities} from '../src/domains/study-priorities.mjs';
import {createStudyPlannerFeature,studyEvidenceHref,STUDY_VIEW_KEY} from '../src/features/study-planner.mjs';

function globals(values,run){
 const previous=new Map(Object.keys(values).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 for(const [key,value] of Object.entries(values))Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 try{return run();}finally{for(const [key,descriptor] of previous)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
}
function tabEvent(mode,key){const node={dataset:{studyMode:mode}},target={closest:selector=>selector==='[data-study-mode]'?node:null};return {key,target,prevented:false,preventDefault(){this.prevented=true;}};}

test('anonymous visitors receive the dataset-derived priority answer and one CSV action without using filters',()=>{
 const host=createResearchHost();host.element('#subject').value='Networks';host.element('#from').value='2024';host.element('#to').value='2024';
 const html=host.render('planner'),model=buildStudyPriorities(host.run('R.questions'));
 assert.match(html,/Start with General Aptitude\./);assert.match(html,/80 of 520 questions \(15\.4%\)/);
 assert.equal((html.match(/<li data-study-subject=/g)||[]).length,10);assert.equal((html.match(/class="button study-download"/g)||[]).length,1);
 assert.match(html,/href="study-priorities\.csv" download/);assert(!/\b(?:IRT|RCAI|ambiguous tags|data dictionary)\b/i.test(html));
 assert(!/Sign in|Account services are not connected/i.test(html));assert.equal(host.element('.scope-bar').hidden,true);
 assert.equal(host.element('#subject').value,'Networks','opening the public priorities does not erase saved Lab filters');
 for(const row of model.rows){const item=html.match(new RegExp('<li data-study-subject="'+row.subject+'">([\\s\\S]*?)<\\/li>'))?.[1];assert(item,row.subject);assert(item.includes(row.questionCount+' questions'));assert(item.includes((row.share).toFixed(1)+'%'));assert(item.includes('width:'+row.share+'%'));}
 assert.equal(host.window.TerminalRoutes.find('planner').access,'public');assert.equal(host.window.TerminalRoutes.find('study-plan').access,'authenticated');
 assert(host.render('study-plan').includes('Account services are not connected'),'the original private dated schedule remains available');
});

test('every evidence link resets only the requested analytical scope and reconciles Planner counts with the real Lab',()=>{
 const host=createResearchHost(),model=buildStudyPriorities(host.run('R.questions'));
 globals({location:host.context.location,localStorage:host.window.localStorage,document:host.document},()=>{
  for(const row of model.rows){
   host.element('#from').value='2026';host.element('#to').value='2026';host.element('#quality').value='changed';host.element('#subject').value='Networks';
   const href=studyEvidenceHref(row.subject,model),params=new URLSearchParams(href.split('?')[1]);
   assert(href.startsWith('#lab?'));assert.equal(params.get('subject'),row.subject);assert.equal(params.get('from'),'2019');assert.equal(params.get('to'),'2026');assert.equal(params.get('quality'),'all');
   const html=host.render('lab',Object.fromEntries(params));
   assert.equal(host.element('#subject').value,row.subject);assert.equal(host.element('#from').value,'2019');assert.equal(host.element('#to').value,'2026');assert.equal(host.element('#quality').value,'all');
   assert.equal(host.run('scope().length'),row.questionCount);assert(html.includes(row.questionCount+' of '+model.totalQuestions+' questions ('+row.share.toFixed(1)+'%)'));
   assert(host.element('.scope-bar').hidden===false,'full Lab filters remain available');assert(html.includes('Research Lab')||html.includes('Statistical laboratory')||html.includes('Annual subject allocations')||html.includes('Quick definitions'));
  }
 });
});

test('mode tabs expose one selected tab and support arrows, Home, End, click and focus restoration',()=>{
 const calls=[],memory=new Map(),location={hash:'#planner'},focused=[];
 const feature=createStudyPlannerFeature({questions:()=>[],params:()=>new URLSearchParams(),navigate:id=>{calls.push(id);location.hash='#'+id;}});
 const planner=feature.modeHtml('planner'),lab=feature.modeHtml('lab');
 assert.match(planner,/role="tablist" aria-label="Choose your view"/);assert.equal((planner.match(/role="tab"/g)||[]).length,2);
 assert.match(planner,/id="studyPlannerTab"[^>]*aria-selected="true" tabindex="0"/);assert.match(planner,/id="researchLabTab"[^>]*aria-selected="false" tabindex="-1"/);
 assert.match(lab,/id="researchLabTab"[^>]*aria-selected="true" tabindex="0"/);assert.match(lab,/href="#evidence">Methodology/);
 globals({location,localStorage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)},document:{getElementById:id=>({focus:()=>focused.push(id)})}},()=>{
  for(const [mode,key,expected] of [['planner','ArrowRight','lab'],['lab','ArrowLeft','planner'],['lab','Home','planner'],['planner','End','lab']]){
   const event=tabEvent(mode,key);assert.equal(feature.handleKeyDown(event),true);assert.equal(event.prevented,true);assert.equal(calls.at(-1),expected);assert.equal(memory.get(STUDY_VIEW_KEY),expected);feature.afterShellRender();assert.equal(focused.at(-1),expected==='planner'?'studyPlannerTab':'researchLabTab');
  }
  const ignored=tabEvent('planner','Enter');assert.equal(feature.handleKeyDown(ignored),false);assert.equal(ignored.prevented,false);
  const click=tabEvent('planner');assert.equal(feature.handleClick(click),true);assert.equal(click.prevented,true);assert.equal(calls.at(-1),'planner');
 });
});

test('blocked browser storage cannot prevent navigation, priority rendering or first-use definitions',()=>{
 const host=createResearchHost(),calls=[],location={hash:'#planner'},storage={getItem(){throw Error('Blocked');},setItem(){throw Error('Blocked');}};
 const feature=createStudyPlannerFeature({questions:()=>host.run('R.questions'),params:()=>new URLSearchParams(),navigate:id=>{calls.push(id);location.hash='#'+id;}});
 globals({location,localStorage:storage},()=>{
  assert.doesNotThrow(()=>feature.beforeRender('planner'));assert.match(feature.renderers.planner(),/80 of 520/);
  const event=tabEvent('planner','ArrowRight');assert.equal(feature.handleKeyDown(event),true);assert.equal(calls.at(-1),'lab');assert.doesNotThrow(()=>feature.beforeRender('lab'));
  const help=feature.helpHtml('lab');assert.match(help,/<details class="study-lab-help" open>/);assert.match(help,/role="tooltip"/);assert.match(help,/aria-describedby="studyTerm0"/);assert.match(help,/Item response theory/);
 });
});
