import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createPersonalFeature} from '../src/features/personal.mjs';
import {createPyqFeature} from '../src/features/pyq.mjs';
import {filterQuestions} from '../src/domains/pyq/index.mjs';
import {preparationQuestionScope,preparationQuestionsHref,preparationScheduleHref} from '../src/features/preparation-workflow.mjs';

const browser=vm.createContext({window:{UI_ICONS:{}}});
for(const file of ['src/ui/components.js','dist/research-data.js','dist/difficulty-data.js']){
 vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),browser);
}
const {TerminalComponents:C,RESEARCH,TOUGHNESS}=browser.window;
const marksById=new Map(TOUGHNESS.rows.map(question=>[question.id,question]));
const questions=RESEARCH.questions.map(question=>({...question,toughness:marksById.get(question.id)}));
const question=questions.find(row=>row.subject==='Networks');
const paramsFrom=href=>new URLSearchParams(href.split('?')[1]||'');

test('preparation links resolve exact PYQ metadata and omit unmatched private topic text',()=>{
 const family=preparationQuestionScope(questions,question.subject.toLowerCase(),question.topic_family.toLowerCase());
 assert.deepEqual(family,{subject:question.subject,topic:question.topic_family});
 const micro=preparationQuestionScope(questions,question.subject,question.microtopic);
 assert.equal(micro.subtopic,question.microtopic);
 assert(filterQuestions(questions.filter(row=>row.subject===question.subject),micro).some(row=>row.id===question.id));
 const freeform=preparationQuestionScope(questions,question.subject,'Private draft & personal note');
 assert.equal(freeform.unmatchedTopic,true);
 assert.equal(preparationQuestionsHref(freeform),'#questions?prep=1&subject=Networks');
 assert.equal(preparationQuestionScope(questions,'Unknown subject',question.topic_family),null);
});

test('reviewed-only fallback topics keep their exact question cohort',()=>{
 const synthetic=[{id:'reviewed',subject:'Networks',topic:'Named review topic'},{id:'family',subject:'Networks',topic_family:'Another category',topic:'Named review topic'}];
 const scope=preparationQuestionScope(synthetic,'Networks','Named review topic');
 assert.equal(scope.topicField,'reviewed_topic');
 assert.deepEqual(filterQuestions(synthetic,scope).map(row=>row.id),['reviewed']);
});

test('PYQ preparation links clear previous scope and restore exact context on revisit',()=>{
 const desired=preparationQuestionScope(questions,question.subject,question.microtopic);
 let hash=preparationQuestionsHref(desired),scope=questions.slice(-8),page=4,applied;
 const feature=createPyqFeature({
  C,icon:()=>'',session:()=>({status:'anonymous'}),params:()=>paramsFrom(hash),
  scopeRows:()=>scope,questions:()=>questions,rows:()=>feature.filterRows(scope),
  query:()=>'',page:()=>page,setPage:value=>{page=value;},band:()=>'',render(){},
  applyResearchParams(params){applied=params;scope=questions.filter(row=>params.get('subject')==='all'||row.subject===params.get('subject'));},
 });
 feature.state.collection='bookmarks';
 feature.state.marks='0';
 const expectScope=questions.filter(row=>row.subject===question.subject&&row.microtopic===question.microtopic);
 const content=feature.renderers.questions();
 assert.deepEqual(feature.filterRows(scope).map(row=>row.id),expectScope.map(row=>row.id));
 assert.equal(applied.get('quality'),'all');
 assert.equal(page,0);
 assert(content.includes(C.escape(preparationScheduleHref(question.subject,question.microtopic))));
 feature.leaveQuestions();
 scope=questions.slice(0,2);
 feature.renderers.questions();
 assert.deepEqual(feature.filterRows(scope).map(row=>row.id),expectScope.map(row=>row.id));
 hash=preparationQuestionsHref();
 feature.renderers.questions();
 assert.equal(feature.filterRows(scope).length,questions.length);
});

test('schedule handoffs retain the sign-in gate, then prefill assignments without writing a plan',async()=>{
 let session={status:'anonymous',capabilities:{devAuth:true}};
 let hash=preparationScheduleHref(question.subject,question.topic_family);
 const requests=[];
 const feature=createPersonalFeature({
  C,icon:()=>'',session:()=>session,params:()=>paramsFrom(hash),
  subjects:()=>RESEARCH.subjects,questions:()=>questions,
  api:async(path,options)=>{requests.push({path,options});return {tasks:[],limit:520,offset:0};},
 });
 assert.match(feature.renderers['study-plan'](),/Sign in locally/);
 assert.doesNotMatch(feature.renderers['study-plan'](),/name="topic"/);
 assert.equal(requests.length,0);
 session={status:'authenticated',user:{id:'fixture-student'}};
 await feature.load('study-plan');
 assert(feature.renderers['study-plan']().includes('value="'+C.escape(question.topic_family)+'" required'));
 const next=questions.find(row=>row.subject!==question.subject);
 hash=preparationScheduleHref(next.subject,next.topic_family);
 const html=feature.renderers['study-plan']();
 assert(html.includes('value="'+C.escape(next.subject)+'" selected'));
 assert(html.includes('value="'+C.escape(next.topic_family)+'" required'));
 hash=preparationScheduleHref();
 assert.match(feature.renderers['study-plan'](),/name="topic" type="text" value="" required/);
 assert.equal(requests.length,1);
 assert.equal(requests[0].options.method,undefined);
});
