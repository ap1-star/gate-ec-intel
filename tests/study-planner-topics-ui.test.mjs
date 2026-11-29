import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
import {studyPlannerHtml,createStudyPlannerFeature} from '../src/features/study-planner.mjs';
import {studyTopicsHtml,studyTopicEvidenceHref,handleStudyTopicSort} from '../src/features/study-planner-topics.mjs';
import {studySnapshotHtml} from '../scripts/build-study-snapshot.mjs';
import {studyPercent} from '../src/domains/study-presentation.mjs';

test('every core subject exposes all topics, both ranks and actual year and recent frequencies',()=>{
 const host=createResearchHost(),model=buildMarksStudyPriorities(host.run('R.questions')),html=host.render('planner');
 assert.equal((html.match(/<details class="study-topics"/g)||[]).length,model.coreRows.length);
 for(const row of model.coreRows){
  const detail=studyTopicsHtml(row,model);assert(detail.includes('<summary>All topics in '+row.subject+'</summary>'));assert(detail.includes('Shares below are of '+row.subject+' marks, not the whole paper.'));assert(detail.includes('Recent frequency covers 2024–2026.'));
  assert.equal((detail.match(/data-study-topic=/g)||[]).length,row.topics.length);
  for(const topic of row.topics){assert(detail.includes(topic.marks+' '+(topic.marks===1?'mark':'marks')+' · '+studyPercent(topic.subjectShare)+' of this subject'));assert(detail.includes('Recent: '+topic.recentQuestionCount+' '+(topic.recentQuestionCount===1?'question':'questions')+' in '+topic.recentPaperCount+' of '+topic.totalRecentPapers+' papers'));assert(detail.includes('Marks share rank #'+topic.marksRank+' · Years-appeared rank #'+topic.repeatRank));assert(detail.includes('Appeared in '+topic.yearsAppeared+' of 8 observed years'));}
  assert(detail.includes('aria-label="Sort topics in '+row.subject+'"'));assert(detail.includes('role="status" aria-live="polite"'));
 }
 const communications=model.coreRows.find(row=>row.subject==='Communications'),first=communications.topics[0];assert.equal(first.topic,'Information Theory and Coding');assert.equal(first.marks,27);assert.equal(first.recentQuestionCount,8);assert.equal(first.recentPaperCount,3);assert.equal(first.totalRecentPapers,3);
 const snapshot=studySnapshotHtml(model);assert.equal((snapshot.match(/<details class="study-topics snapshot-topics"/g)||[]).length,model.coreRows.length);assert(snapshot.includes(studyPercent(first.subjectShare)+' of this subject'));assert(!snapshot.includes('See questions'),'native static topic details do not promise a JavaScript-only filter action');assert(!snapshot.includes('data-study-topic-sort aria-label'),'no inactive sorting control is shown without JavaScript');assert.equal((snapshot.match(/data-study-topic=/g)||[]).length,model.coreRows.reduce((count,row)=>count+row.topics.length,0));
});

test('all displayed topic evidence links reproduce the exact real question cohort',()=>{
 const host=createResearchHost(),model=buildMarksStudyPriorities(host.run('R.questions'));
 for(const row of model.coreRows)for(const topic of row.topics){
  const href=studyTopicEvidenceHref(row.subject,topic,model),params=new URLSearchParams(href.split('?')[1]);
  assert(href.startsWith('#lab?'));assert.equal(params.get('subject'),row.subject);assert.equal(params.get('topic'),topic.topic);assert.equal(params.get('from'),'2019');assert.equal(params.get('to'),'2026');assert.equal(params.get('quality'),'all');assert.equal(params.get('studyEvidence'),'1');
  const html=host.render('lab',Object.fromEntries(params));assert.equal(host.run('labTopic.rows.length'),topic.questionCount,row.subject+' / '+topic.topic);assert.equal(host.run('annual().reduce((sum,value)=>sum+value,0)'),topic.marks);assert(host.run('labTopic.rows').every(q=>q.subject===row.subject&&q.topic_family===topic.topic));assert(html.includes('Question wording data is not available here.'));assert.equal((html.match(/data-question=/g)||[]).length,topic.questionCount);
 }
});

test('native topic sorting reorders existing nodes without rerendering the workspace or moving control focus',()=>{
 const nodes=[{dataset:{studyTopicMarksRank:'1',studyTopicRepeatRank:'3'}},{dataset:{studyTopicMarksRank:'2',studyTopicRepeatRank:'1'}},{dataset:{studyTopicMarksRank:'3',studyTopicRepeatRank:'2'}}];
 const list={children:[...nodes],appendChild(node){this.children.splice(this.children.indexOf(node),1);this.children.push(node);}},status={textContent:''},root={open:true,querySelector:selector=>selector==='.study-topic-list'?list:status};
 let focusCalls=0,renders=0;const control={value:'years',options:[{textContent:'Marks share'}],focus(){focusCalls++;},closest:selector=>selector==='[data-study-topic-sort]'?control:selector==='.study-topics'?root:null},event={target:control};
 const feature=createStudyPlannerFeature({render(){renders++;}});
 assert.equal(feature.handleChange(event),true);assert.deepEqual(list.children,[nodes[1],nodes[2],nodes[0]]);assert.equal(status.textContent,'Ordered by years appeared.');assert.equal(root.open,true);assert.equal(renders,0);assert.equal(focusCalls,0);
 control.value='marks';assert.equal(handleStudyTopicSort(event),true);assert.deepEqual(list.children,nodes);assert.equal(status.textContent,'Ordered by marks share.');
 control.value='invalid';assert.equal(handleStudyTopicSort(event),false);assert.deepEqual(list.children,nodes);assert.equal(handleStudyTopicSort({target:{closest:()=>null}}),false);
});

test('missing topics stay explicit, reviewed-topic fallbacks are escaped, and unidentified papers remain years',()=>{
 const records=[{year:2025,subject:'Communications',marks:2},{year:2026,subject:'Communications',marks:1}],missing=buildMarksStudyPriorities(records),row=missing.coreRows[0];
 assert.equal(studyTopicsHtml(row,missing),'<p class="study-topics-unavailable">Topic data not available yet</p>');assert(studySnapshotHtml(missing).includes('Topic data not available yet'));
 const partial=buildMarksStudyPriorities([{...records[0],topic_family:'Coding'},records[1]]),detail=studyTopicsHtml(partial.coreRows[0],partial);assert(detail.includes('Topic data is missing for 1 question record (1 mark)'));assert(detail.includes('Shares still use the full subject total'));assert(detail.includes('of 2 observed years'));
 const raw=buildMarksStudyPriorities([{...records[0],topic:'<img src=x onerror=alert(1)>'}]),rawHtml=studyTopicsHtml(raw.coreRows[0],raw);assert(rawHtml.includes('&lt;img'));assert(!rawHtml.includes('<img'));assert(!rawHtml.includes('See questions'),'unidentified records do not get links');
 assert(studyPlannerHtml(raw).includes('Topic data not available yet')===false);
});
