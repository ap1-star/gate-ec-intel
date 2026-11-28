import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
const context={window:{}};vm.createContext(context);vm.runInContext(readFileSync(new URL('../dist/research-data.js',import.meta.url),'utf8'),context);
const corpus=context.window.RESEARCH.questions,near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10,`${actual} differs from ${expected}`),marks=rows=>rows.reduce((total,row)=>total+row.marks,0);

test('every real topic reconciles marks, subject and full-corpus shares, and recent frequencies',()=>{
 const model=buildMarksStudyPriorities(corpus);assert.deepEqual([...model.topicRecentPeriod.years],[2024,2025,2026]);assert.equal(model.topicRecentPeriod.totalRecentPapers,3);assert.equal(model.topicRecentPeriod.recentUnit,'papers');
 for(const row of model.rows){
  assert.equal(row.topicsAvailable,true);assert.equal(row.topicGranularity,'topic_family');assert.equal(row.topicCoveragePercent,100);assert.equal(row.missingTopicQuestionCount,0);assert.equal(row.topics.reduce((total,topic)=>total+topic.marks,0),row.marks);near(row.topics.reduce((total,topic)=>total+topic.subjectShare,0),100);
  for(const topic of row.topics){
   const records=corpus.filter(q=>q.subject===row.subject&&q.topic_family===topic.topic),recent=records.filter(q=>q.year>=2024);
   assert.equal(topic.marks,marks(records));assert.equal(topic.questionCount,records.length);near(topic.subjectShare,marks(records)/row.marks*100);near(topic.shareOfTotal,marks(records)/model.totalMarks*100);
   assert.equal(topic.recentQuestionCount,recent.length);assert.equal(topic.recentMarks,marks(recent));assert.equal(topic.recentPaperCount,new Set(recent.map(q=>q.year+'|'+q.source.url)).size);assert.equal(topic.totalRecentPapers,3);near(topic.recentFrequencyPercent,topic.recentPaperCount/3*100);
  }
 }
 const coding=model.coreRows.find(row=>row.subject==='Communications').topics[0];assert.equal(coding.topic,'Information Theory and Coding');assert.equal(coding.marks,27);assert.equal(coding.questionCount,17);assert.equal(coding.recentQuestionCount,8);near(coding.subjectShare,27/86*100);
});

test('topic family takes precedence, fine-topic fallback is explicit, and missing tags do not renormalize shares',()=>{
 const model=buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:2,topic_family:'Family A',topic:'Fine A'},{subject:'Networks',year:2026,marks:1,topic:'Fine B'},{subject:'Networks',year:2026,marks:2,microtopic:'Not a topic fallback'},{subject:'Signals and Systems',year:2026,marks:1,topic_family:'Family A'}]),row=model.coreRows.find(row=>row.subject==='Networks');
 assert.deepEqual(row.topics.map(topic=>topic.topic),['Family A','Fine B']);assert.equal(row.topics[0].granularity,'topic_family');assert.equal(row.topics[1].granularity,'reviewed_topic');assert.equal(row.topicGranularity,'mixed');assert.equal(row.missingTopicQuestionCount,1);assert.equal(row.missingTopicMarks,2);near(row.topicCoveragePercent,2/3*100);
 near(row.topics[0].subjectShare,40);near(row.topics[0].shareOfTotal,2/6*100);near(row.topics[1].subjectShare,20);assert.equal(row.topicCoverage.knownMissingMarks,2);assert.equal(row.topicCoverage.fallbackQuestionCount,1);assert(!row.topics.some(topic=>/Unknown|Not a topic/.test(topic.topic)));
});

test('all missing topic labels stay unavailable; same spelling at distinct granularity is kept separate',()=>{
 const absent=buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:2,microtopic:'Detail only'}]).coreRows[0];assert.equal(absent.topicsAvailable,false);assert.deepEqual(absent.topics,[]);assert.equal(absent.topicGranularity,'unavailable');assert.equal(absent.missingTopicQuestionCount,1);assert.equal(absent.topicCoveragePercent,0);
 const mixed=buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:1,topic_family:'Circuits'},{subject:'Networks',year:2026,marks:1,topic:'Circuits'}]).coreRows[0];assert.equal(mixed.topics.length,2);assert.deepEqual(mixed.topics.map(topic=>topic.granularity),['topic_family','reviewed_topic']);
});

test('incomplete marks use the same global count basis for every topic and retain missing-label coverage',()=>{
 const model=buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:2,topic_family:'A'},{subject:'Networks',year:2026,marks:null,topic_family:'B'},{subject:'Networks',year:2026,marks:1,topic_family:'B'},{subject:'Networks',year:2026,marks:2}]),row=model.coreRows[0];
 assert.equal(model.basis,'question_count');assert.equal(row.topics[0].topic,'B');assert.equal(row.topics[0].questionCount,2);assert.equal(row.topics[0].marks,null);near(row.topics[0].subjectShare,50);near(row.topics[0].shareOfTotal,50);assert.equal(row.missingTopicQuestionCount,1);assert.equal(row.missingTopicMarks,null);assert.equal(row.topicCoverage.knownMissingMarks,2);assert(row.topics.every(topic=>topic.recentMarks===null));
});

test('recent frequency counts real source papers, ignores PDF fragments, and works with fewer than six years',()=>{
 const model=buildMarksStudyPriorities([{subject:'Networks',year:2025,marks:1,topic_family:'A',source:{url:'https://example.test/2025.pdf#page=1'}},{subject:'Networks',year:2025,marks:2,topic_family:'A',source:{url:'https://example.test/2025.pdf#page=2'}},{subject:'Networks',year:2025,marks:1,topic_family:'B',source:{url:'https://example.test/2025-set2.pdf'}},{subject:'Networks',year:2026,marks:2,topic_family:'B',source:{url:'https://example.test/2026.pdf'}}]);
 assert.equal(model.trendAvailable,false);assert.deepEqual(model.topicRecentPeriod.years,[2025,2026]);assert.equal(model.topicRecentPeriod.totalRecentPapers,3);assert.equal(model.topicRecentPeriod.recentUnit,'papers');
 const a=model.coreRows[0].topics.find(topic=>topic.topic==='A');assert.equal(a.recentQuestionCount,2);assert.equal(a.recentPaperCount,1);near(a.recentFrequencyPercent,1/3*100);
});

test('incomplete source identities consistently fall back to observed years rather than mixing paper keys',()=>{
 const model=buildMarksStudyPriorities([{subject:'Networks',year:2024,marks:2,topic_family:'A',source:{url:'https://example.test/2024.pdf'}},{subject:'Networks',year:2024,marks:1,topic_family:'A'},{subject:'Signals and Systems',year:2026,marks:1,topic_family:'B'}]);
 assert.equal(model.topicRecentPeriod.recentUnit,'observed_years');assert.equal(model.topicRecentPeriod.totalRecentPapers,2);assert.match(model.topicRecentPeriod.frequencyNote,/observed years instead of papers/);const a=model.coreRows.find(row=>row.subject==='Networks').topics[0];assert.equal(a.recentPaperCount,1);assert.equal(a.totalRecentPapers,2);near(a.recentFrequencyPercent,50);
});
