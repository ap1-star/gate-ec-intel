import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';
import {createStudyPlannerFeature,STUDY_PREFERENCES_KEY,STUDY_VIEW_KEY} from '../src/features/study-planner.mjs';

const records=createResearchHost().run('R.questions');
function globals(values,run){const previous=new Map(Object.keys(values).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));for(const [key,value]of Object.entries(values))Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});try{return run();}finally{for(const[key,descriptor]of previous)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
function fixture({raw=null,blocked=false}={}){
 const memory=new Map(raw===null?[]:[[STUDY_PREFERENCES_KEY,raw]]),focused=[],nodes=new Map();let renders=0,questionReads=0;
 const storage={getItem(key){if(blocked)throw Error('Blocked');return memory.get(key)??null;},setItem(key,value){if(blocked)throw Error('Blocked');memory.set(key,value);},removeItem(key){if(blocked)throw Error('Blocked');memory.delete(key);}};
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,{textContent:'',focus:()=>focused.push(id)});return nodes.get(id);}};
 const bridge={questions(){questionReads++;return records;},render(){renders++;},params:()=>new URLSearchParams(),navigate(){}};
 const feature=createStudyPlannerFeature(bridge),values={localStorage:storage,location:{hash:'#planner'},document};
 return {feature,memory,focused,nodes,document,bridge,values,run:fn=>globals(values,fn),renders:()=>renders,questionReads:()=>questionReads};
}
function changeStrength(subject,value){const target={dataset:{studyStrength:subject},value,closest:selector=>selector==='[data-study-strength]'?target:null};return {target};}
function changeWeeks(value){const target={value,error:'',reported:false,closest:selector=>selector==='[data-study-weeks]'?target:null,setCustomValidity(message){this.error=message;},reportValidity(){this.reported=true;}};return {target};}
function resetEvent(){const target={closest:selector=>selector==='[data-study-reset]'?target:null};return {target};}

test('public controls are lazy, include every subject, and preserve the initial marks-based answer',()=>{
 const app=fixture();assert.equal(app.questionReads(),0,'registration does not require a complete question bridge');
 app.run(()=>{app.feature.beforeRender('planner');const html=app.feature.renderers.planner();assert.equal(app.questionReads(),1);assert.equal((html.match(/data-study-strength=/g)||[]).length,10);assert(html.indexOf('id="studyInsight"')<html.indexOf('id="studyAdjustTitle"'));assert.match(html,/Default order: recorded marks share\./);assert.match(html,/aria-live="polite"/);assert.match(html,/id="studyWeeksAvailable"[^>]*min="1" step="1"/);assert.match(html,/data-study-reset/);assert.equal(app.feature.getModel().personalized,false);assert.equal(app.feature.getModel().coreRows[0].subject,'Communications');assert.equal(app.memory.has(STUDY_PREFERENCES_KEY),false,'browsing does not create a preference record');});
});

test('core choices reorder and persist without changing the recorded marks, then Reset restores defaults',()=>{
 const app=fixture();app.run(()=>{
  app.feature.beforeRender('planner');const before=app.feature.getModel(),marks=before.rows.map(row=>[row.subject,row.marks]).sort();
  assert.equal(app.feature.handleChange(changeStrength('Communications','Strong')),true);assert.equal(app.renders(),1);const model=app.feature.getModel();assert.equal(model.personalized,true);assert.equal(model.coreRows[0].subject,'Analog Circuits');assert(model.coreRows.find(row=>row.subject==='Communications').rank>1);assert.deepEqual(model.rows.map(row=>[row.subject,row.marks]).sort(),marks);assert.equal(model.topThreeCoreMarks,237);
  app.feature.afterShellRender();assert.equal(app.focused.at(-1),'studyStrength-Communications');assert.match(app.feature.renderers.planner(),/237 of 800 recorded marks/);assert.match(app.feature.renderers.planner(),/Study priority score:/);
  const saved=JSON.parse(app.memory.get(STUDY_PREFERENCES_KEY));assert.equal(saved.strengths.Communications,'Strong');
  const reloaded=createStudyPlannerFeature(app.bridge);reloaded.beforeRender('planner');assert.equal(reloaded.getModel().preferences.strengths.Communications,'Strong');assert.deepEqual(reloaded.getModel().coreRows.map(row=>row.subject),model.coreRows.map(row=>row.subject));
  assert.equal(app.feature.handleClick(resetEvent()),true);assert.equal(app.memory.has(STUDY_PREFERENCES_KEY),false);assert.equal(app.memory.get(STUDY_VIEW_KEY),'planner');assert.equal(app.feature.getModel().personalized,false);assert.equal(app.feature.getModel().coreRows[0].subject,'Communications');assert(Object.values(app.feature.getModel().preferences.strengths).every(value=>value==='Average'));app.feature.afterShellRender();assert.equal(app.focused.at(-1),'studyPreferencesReset');
 });
});

test('common-section choices and weeks persist as context without activating core weights or rerendering on weeks blur',()=>{
 const app=fixture();app.run(()=>{
  app.feature.beforeRender('planner');const baseline=app.feature.getModel().coreRows.map(row=>row.subject);
  app.feature.handleChange(changeStrength('General Aptitude','Weak'));assert.equal(app.feature.getModel().personalized,false);assert.equal(app.feature.getModel().commonRows.find(row=>row.subject==='General Aptitude').userStrength,'Weak');assert(app.feature.getModel().commonRows.every(row=>row.rank===null&&row.priorityScore===null));
  const priorRenders=app.renders();app.feature.handleChange(changeWeeks('10'));assert.equal(app.renders(),priorRenders,'a blur-triggered change preserves a pending download/reset click target');assert.equal(app.feature.getModel().preferences.weeksAvailable,10);assert.equal(app.feature.getModel().personalized,false);assert.deepEqual(app.feature.getModel().coreRows.map(row=>row.subject),baseline);assert.match(app.document.getElementById('studyOrderStatus').textContent,/10 weeks saved as planning context/);
  const saved=JSON.parse(app.memory.get(STUDY_PREFERENCES_KEY));assert.equal(saved.weeksAvailable,10);assert.equal(saved.strengths['General Aptitude'],'Weak');app.feature.handleChange(changeWeeks(''));assert.equal(app.feature.getModel().preferences.weeksAvailable,null);assert(!app.document.getElementById('studyOrderStatus').textContent.includes('weeks saved'));
  assert.equal(app.questionReads(),1,'preference changes reuse the canonical baseline');
 });
});

test('invalid inputs and corrupted or blocked storage cannot fabricate strengths or prevent this-visit planning',()=>{
 const corrupted=fixture({raw:'{broken'});corrupted.run(()=>{corrupted.feature.beforeRender('planner');assert.equal(corrupted.feature.getModel().personalized,false);assert.match(corrupted.feature.renderers.planner(),/Saved choices could not be read/);assert.equal(corrupted.feature.handleChange(changeStrength('Communications','Invented')),false);const invalid=changeWeeks('1.5');assert.equal(corrupted.feature.handleChange(invalid),true);assert(invalid.target.reported);assert.match(invalid.target.error,/whole number/);assert.equal(corrupted.feature.getModel().preferences.weeksAvailable,null);assert.equal(corrupted.renders(),0);});
 const blocked=fixture({blocked:true});blocked.run(()=>{assert.doesNotThrow(()=>blocked.feature.beforeRender('planner'));assert.match(blocked.feature.renderers.planner(),/Browser storage is unavailable/);assert.doesNotThrow(()=>blocked.feature.handleChange(changeStrength('Networks','Weak')));assert.equal(blocked.feature.getModel().personalized,true);assert.equal(blocked.feature.getModel().preferences.strengths.Networks,'Weak');assert.doesNotThrow(()=>blocked.feature.handleClick(resetEvent()));assert.equal(blocked.feature.getModel().personalized,false);});
});
