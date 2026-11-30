import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join,basename,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {buildStudySnapshot} from '../scripts/build-study-snapshot.mjs';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
import {marksStudyPrioritiesCsv} from '../src/domains/study-export.mjs';
import {studyHeroSummary,studyPercent} from '../src/domains/study-presentation.mjs';

const startupSource=await readFile(new URL('../src/app/startup.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture({hash='',preference=null,storageBlocked=false}={}){
 const attributes=new Map(),scripts=[],nodes=new Map(),handlers=new Map(),documentHandlers=new Map(),timers=new Map();let nextTimer=0,reloads=0;
 for(const id of ['startupState','startupFallback','startupSkeleton','startupError','retryStartup','mainContent','startupSlow'])nodes.set(id,{hidden:id==='startupState'||id==='startupError'||id==='startupSlow',removed:false,events:{},classList:{add(){}},setAttribute(key,value){this[key]=value;},removeAttribute(key){delete this[key];},remove(){this.removed=true;},addEventListener(key,fn){this.events[key]=fn;},focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;}});
 const document={baseURI:'https://example.test/terminal/',documentElement:{setAttribute:(key,value)=>attributes.set(key,value),removeAttribute:key=>attributes.delete(key)},getElementById:id=>nodes.get(id),createElement:()=>({}),body:{appendChild:node=>scripts.push(node)},addEventListener:(name,fn)=>documentHandlers.set(name,fn)};
 const location={hash,reload(){reloads++;}},history={replaceState(_state,_title,value){location.hash=value;}};
 const window={addEventListener:(name,fn)=>handlers.set(name,fn),removeEventListener:name=>handlers.delete(name)};
 Object.defineProperty(window,'localStorage',{get(){if(storageBlocked)throw Error('Storage blocked');return {getItem:()=>preference};}});
 const context=vm.createContext({window,document,location,history,URL,Array,Error,setTimeout(fn,delay){const id=++nextTimer;timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(startupSource,context);
 return {window,document,location,nodes,scripts,timers,attributes,documentHandlers,handlers,reloads:()=>reloads};
}

test('the home route is the default and explicit preparation and research links still win',()=>{
 assert.equal(fixture().location.hash,'#home');
 assert.equal(fixture({preference:'lab'}).location.hash,'#home');
 assert.equal(fixture({preference:'unknown'}).location.hash,'#home');
 assert.equal(fixture({storageBlocked:true}).location.hash,'#home');
 assert.equal(fixture({hash:'#planner',preference:'lab'}).location.hash,'#planner');
 assert.equal(fixture({hash:'#lab?subject=Networks',storageBlocked:true}).location.hash,'#lab?subject=Networks');
 assert.equal(fixture({hash:'#rank?year=2025',preference:'lab',storageBlocked:true}).location.hash,'#rank?year=2025');
});

test('assets load in order before readiness and the public dataset is required',async()=>{
 const app=fixture(),expected=['ui-icons.js','foundation.js','research-data.js','difficulty-data.js','difficulty.js','difficulty-extras.js','topic-ledger.js','quality-data.js','terminal.js','quality.js','study.js','trading.js','atlas.js','workspace.js','v5-math.js','v5.js','interface.js','features.js'];
 assert.equal(app.nodes.get('startupFallback').hidden,false,'the real static answer remains visible before scripts finish');
 for(let index=0;index<expected.length;index++){
  assert.equal(app.scripts.length,index+1,'the next dependency waits for the current one');
  assert.equal(app.scripts[index].src,'https://example.test/terminal/'+expected[index]);
  assert.equal(app.window.TerminalBoot.ready,false);
  if(expected[index]==='research-data.js')app.window.RESEARCH={questions:[]};
  app.scripts[index].onload();await flush();
 }
 assert.equal(app.window.TerminalBoot.ready,true);assert.equal(app.window.TerminalBoot.failed,false);
 assert.equal(app.nodes.get('startupState').removed,true);assert.equal(app.nodes.get('startupFallback').removed,true);
 assert.equal(app.attributes.has('data-starting'),false);assert.equal(app.timers.size,0);
});

test('a failed or missing dataset stops dependent scripts and preserves a retry plus static content',async()=>{
 for(const failure of ['network','missing-data']){
  const app=fixture();app.scripts[0].onload();await flush();app.scripts[1].onload();await flush();
  if(failure==='network')app.scripts[2].onerror();else app.scripts[2].onload();await flush();
  assert.equal(app.scripts.length,3);assert.equal(app.window.TerminalBoot.failed,true);assert.equal(app.window.TerminalBoot.ready,false);
  assert.equal(app.nodes.get('startupFallback').hidden,false);assert.equal(app.nodes.get('startupSkeleton').hidden,true);assert.equal(app.nodes.get('startupError').hidden,false);
  app.nodes.get('retryStartup').events.click();assert.equal(app.reloads(),1);
 }
 const timeout=fixture();[...timeout.timers.values()].find(timer=>timer.delay===45000).fn();await flush();assert.equal(timeout.window.TerminalBoot.failed,true);assert.equal(timeout.scripts.length,1);
});

test('the skip link focuses visible content without changing the routed hash',()=>{
 const app=fixture({hash:'#lab'});let prevented=0;
 const event={target:{closest:()=>({})},preventDefault(){prevented++;}};
 app.documentHandlers.get('click')(event);assert.equal(app.location.hash,'#lab');assert.equal(app.nodes.get('startupFallback').focused,true);
 app.window.TerminalBoot.complete();app.documentHandlers.get('click')(event);assert.equal(app.nodes.get('mainContent').focused,true);assert.equal(app.nodes.get('mainContent').scrolled,true);assert.equal(app.location.hash,'#lab');assert.equal(prevented,2);
});

test('slow assets get a friendly message while the computed answer remains visible',()=>{
 const app=fixture();assert.equal(app.nodes.get('startupSlow').hidden,true);
 [...app.timers.values()].find(timer=>timer.delay===3000).fn();
 assert.equal(app.nodes.get('startupSlow').hidden,false);assert.equal(app.nodes.get('startupFallback').hidden,false);assert.equal(app.window.TerminalBoot.failed,false);
 app.window.TerminalBoot.fail();assert.equal(app.timers.size,0);assert.equal(app.nodes.get('startupSlow').hidden,true);
});

test('noncritical resource errors do not discard the dataset, while runtime errors retain recovery',()=>{
 const app=fixture(),onError=app.handlers.get('error');
 for(const tagName of ['LINK','IMG']){onError({target:{tagName}});assert.equal(app.window.TerminalBoot.failed,false);}
 onError({target:app.window});assert.equal(app.window.TerminalBoot.failed,true);assert.equal(app.nodes.get('startupFallback').hidden,false);assert.equal(app.timers.size,0);
});

test('build-time no-JavaScript content and downloadable priorities match the canonical question records',async()=>{
 const source=await readFile(new URL('../dist/research-data.js',import.meta.url),'utf8'),context={window:{}};vm.createContext(context);vm.runInContext(source,context);
 const model=buildMarksStudyPriorities(context.window.RESEARCH.questions),root=await mkdtemp(join(tmpdir(),'gate-study-snapshot-'));
 try{
  await mkdir(resolve(root,'dist'),{recursive:true});await mkdir(resolve(root,'src/ui'),{recursive:true});
  await writeFile(resolve(root,'dist/research-data.js'),source);
  await writeFile(resolve(root,'src/ui/index.html'),await readFile(new URL('../src/ui/index.html',import.meta.url),'utf8'));
  const html=await buildStudySnapshot(root),fallback=html.match(/<main id="startupFallback"[\s\S]*?<\/main>/)?.[0];
  assert(fallback);assert(fallback.includes(studyHeroSummary(model).title));assert.match(fallback,/Communications, Analog Circuits and Digital Circuits/);assert.match(fallback,/248 of 800 recorded marks/);assert.match(fallback,/Analog Circuits and Signals and Systems show the biggest rise/);assert.match(fallback,/Future papers can differ/);
  assert.match(fallback,/<dt>Annual papers<\/dt><dd>8<\/dd>/);assert.match(fallback,/<dt>Subjects<\/dt><dd>10<\/dd>/);assert.match(fallback,/2019–2026/);
  const coreList=fallback.match(/<ol>([\s\S]*?)<\/ol>/)?.[1];assert(coreList);assert.equal((coreList.match(/<li>/g)||[]).length,model.coreRows.length);assert(!coreList.includes('General Aptitude'));assert(!coreList.includes('Engineering Mathematics'));for(const row of model.coreRows){assert(coreList.includes(studyPercent(row.share)));for(const annual of row.annual)assert(coreList.includes(annual.year+': '+annual.marks));}
  assert.equal((fallback.match(/<li>/g)||[]).length,model.rows.length);assert.match(fallback,/Fixed sections: prepare alongside the core subjects/);assert(!/\b(?:IRT|RCAI|data dictionary|ambiguous tags)\b/.test(fallback));
  assert.match(fallback,/href="study-priorities.csv"/);assert.match(html,/<noscript>[\s\S]*#startupState\{display:none!important\}/);
  assert.equal(await readFile(resolve(root,'dist/study-priorities.csv'),'utf8'),marksStudyPrioritiesCsv(model),'default static CSV matches the same marks model');
  const exported=JSON.parse(await readFile(resolve(root,'dist/study-priorities.json'),'utf8'));assert.equal(exported.totalQuestions,model.totalQuestions);assert.equal(exported.rows[0].share,model.rows[0].share);
 }finally{
  assert.equal(dirname(root),resolve(tmpdir()));assert(basename(root).startsWith('gate-study-snapshot-'));await rm(root,{recursive:true,force:true});
 }
});
