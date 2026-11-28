import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
import {studyPlannerHtml} from '../src/features/study-planner.mjs';
import {studyTopicsHtml,studyTopicEvidenceHref} from '../src/features/study-planner-topics.mjs';
import {studySnapshotHtml} from '../scripts/build-study-snapshot.mjs';
import {studyPercent} from '../src/domains/study-presentation.mjs';

test('every core subject has a native top-topic disclosure with marks shares and actual recent frequency',()=>{
 const host=createResearchHost(),model=buildMarksStudyPriorities(host.run('R.questions')),html=host.render('planner');
 assert.equal((html.match(/<details class="study-topics"/g)||[]).length,model.coreRows.length);
 for(const row of model.coreRows){
  const detail=studyTopicsHtml(row,model);assert(detail.includes('<summary>Top topics in '+row.subject+'</summary>'));assert(detail.includes('Shares below are of '+row.subject+' marks, not the whole paper.'));assert(detail.includes('Recent frequency covers 2024–2026.'));
  assert.equal((detail.match(/data-study-topic=/g)||[]).length,Math.min(5,row.topics.length));
  for(const topic of row.topics.slice(0,5)){assert(detail.includes(topic.marks+' '+(topic.marks===1?'mark':'marks')+' · '+studyPercent(topic.subjectShare)+' of this subject'));assert(detail.includes('Recent: '+topic.recentQuestionCount+' '+(topic.recentQuestionCount===1?'question':'questions')+' in '+topic.recentPaperCount+' of '+topic.totalRecentPapers+' papers'));}
 }
 const communications=model.coreRows.find(row=>row.subject==='Communications'),first=communications.topics[0];assert.equal(first.topic,'Information Theory and Coding');assert.equal(first.marks,27);assert.equal(first.recentQuestionCount,8);assert.equal(first.recentPaperCount,3);assert.equal(first.totalRecentPapers,3);
 const snapshot=studySnapshotHtml(model);assert.equal((snapshot.match(/<details class="study-topics snapshot-topics"/g)||[]).length,model.coreRows.length);assert(snapshot.includes(studyPercent(first.subjectShare)+' of this subject'));assert(!snapshot.includes('Inspect topic questions'),'native static topic details do not promise a JavaScript-only filter action');
});

test('all displayed topic evidence links reproduce the exact real question cohort',()=>{
 const host=createResearchHost(),model=buildMarksStudyPriorities(host.run('R.questions'));
 for(const row of model.coreRows)for(const topic of row.topics.slice(0,5)){
  const href=studyTopicEvidenceHref(row.subject,topic,model),params=new URLSearchParams(href.split('?')[1]);
  assert(href.startsWith('#questions?'));assert.equal(params.get('subject'),row.subject);assert.equal(params.get('topic'),topic.topic);assert.equal(params.get('from'),'2019');assert.equal(params.get('to'),'2026');assert.equal(params.get('quality'),'all');assert.equal(params.get('studyEvidence'),'1');
  host.render('questions',Object.fromEntries(params));assert.equal(host.run('selectedQuestionRows().length'),topic.questionCount,row.subject+' / '+topic.topic);assert.equal(host.run('selectedQuestionRows().reduce((sum,q)=>sum+q.marks,0)'),topic.marks);assert(host.run('selectedQuestionRows()').every(q=>q.subject===row.subject&&q.topic_family===topic.topic));
 }
});

test('missing topics stay explicit, reviewed-topic fallbacks are escaped, and unidentified papers remain years',()=>{
 const records=[{year:2025,subject:'Communications',marks:2},{year:2026,subject:'Communications',marks:1}],missing=buildMarksStudyPriorities(records),row=missing.coreRows[0];
 assert.equal(studyTopicsHtml(row,missing),'<p class="study-topics-unavailable">Topic data not available yet</p>');assert(studySnapshotHtml(missing).includes('Topic data not available yet'));
 const partial=buildMarksStudyPriorities([{...records[0],topic_family:'Coding'},records[1]]),detail=studyTopicsHtml(partial.coreRows[0],partial);assert(detail.includes('Topic data is missing for 1 question record (1 mark)'));assert(detail.includes('Shares still use the full subject total'));assert(detail.includes('of 2 observed years'));
 const raw=buildMarksStudyPriorities([{...records[0],topic:'<img src=x onerror=alert(1)>'}]),rawHtml=studyTopicsHtml(raw.coreRows[0],raw);assert(rawHtml.includes('&lt;img'));assert(!rawHtml.includes('<img'));assert(!rawHtml.includes('Inspect topic questions'),'a reviewed-topic fallback cannot use a misleading topic-family filter');
 assert(studyPlannerHtml(raw).includes('Topic data not available yet')===false);
});
