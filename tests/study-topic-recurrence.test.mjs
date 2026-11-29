import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildMarksStudyPriorities,mostRepeatedCoreTopics} from '../src/domains/study-priorities.mjs';

const context={window:{}};vm.createContext(context);vm.runInContext(readFileSync(new URL('../dist/research-data.js',import.meta.url),'utf8'),context);
const corpus=context.window.RESEARCH.questions,near=(a,b)=>assert(Math.abs(a-b)<1e-10);

test('all recorded topics retain marks ranks and independently ranked distinct observed-year coverage',()=>{
 const model=buildMarksStudyPriorities(corpus);
 for(const row of model.rows){
  const sorted=[...row.topics].sort((a,b)=>b.yearsAppeared-a.yearsAppeared||b.marks-a.marks||a.topic.localeCompare(b.topic,'en'));
  assert.deepEqual(row.topics.map(topic=>topic.marksRank),row.topics.map((_,index)=>index+1));assert(!Object.hasOwn(row,'topicsByRecurrence'),'do not serialize a duplicate topic list');
  for(const topic of row.topics){
   const questions=corpus.filter(q=>q.subject===row.subject&&q.topic_family===topic.topic),years=[...new Set(questions.map(q=>q.year))].sort((a,b)=>a-b);
   assert.deepEqual(topic.appearanceYears,years);assert.equal(topic.yearsAppeared,years.length);assert.equal(topic.totalObservedYears,8);near(topic.yearCoveragePercent,years.length/8*100);assert.equal(topic.repeatRank,sorted.indexOf(topic)+1);assert.equal(topic.identifiableQuestionCount,questions.length);
   assert(!Object.hasOwn(topic,'questionIds'));assert(!Object.hasOwn(topic,'questions'));
  }
 }
});

test('many questions and multiple paper sets in one year never inflate year repetition',()=>{
 const burst=Array.from({length:10},(_,index)=>({id:'burst-'+index,subject:'Networks',year:2024,marks:2,topic_family:'Burst',source:{url:'https://example.test/2024-set'+index+'.pdf'}}));
 const steady=[2019,2022,2026].map(year=>({id:'steady-'+year,subject:'Networks',year,marks:1,topic_family:'Steady'}));
 const model=buildMarksStudyPriorities([...burst,...steady]),row=model.coreRows[0],first=row.topics[0],second=row.topics[1];
 assert.equal(first.topic,'Burst');assert.equal(first.marksRank,1);assert.equal(first.repeatRank,2);assert.equal(first.yearsAppeared,1);assert.equal(first.questionCount,10);near(first.yearCoveragePercent,25);
 assert.equal(second.topic,'Steady');assert.equal(second.marksRank,2);assert.equal(second.repeatRank,1);assert.equal(second.yearsAppeared,3);assert.deepEqual(second.appearanceYears,[2019,2022,2026]);near(second.yearCoveragePercent,75);
});

test('partial and absent topic labels retain honest coverage, granularity and identifiable metadata',()=>{
 const model=buildMarksStudyPriorities([{id:'q1',subject:'Networks',year:2019,marks:2,topic_family:'A'},{id:' ',subject:'Networks',year:2026,marks:1,topic:'A'},{subject:'Networks',year:2026,marks:2},{id:'q4',subject:'Signals and Systems',year:2022,marks:1}]),row=model.coreRows.find(row=>row.subject==='Networks');
 assert.equal(row.topicGranularity,'mixed');assert.equal(row.missingTopicQuestionCount,1);assert.equal(row.topics.length,2);near(row.topicCoveragePercent,2/3*100);
 assert.equal(row.topics.find(topic=>topic.granularity==='topic_family').identifiableQuestionCount,1);assert.equal(row.topics.find(topic=>topic.granularity==='reviewed_topic').identifiableQuestionCount,0);
 for(const topic of row.topics){assert.equal(topic.totalObservedYears,3);assert.equal(topic.yearsAppeared,1);near(topic.yearCoveragePercent,1/3*100);}
 assert.equal(model.coreRows.find(row=>row.subject==='Signals and Systems').topicsAvailable,false);
});

test('count fallback ranks recurrence by distinct years first and uses question counts for ties',()=>{
 const model=buildMarksStudyPriorities([{subject:'Networks',year:2020,marks:2,topic_family:'B'},{subject:'Networks',year:2020,topic_family:'B'},{subject:'Networks',year:2020,marks:1,topic_family:'A'},{subject:'Networks',year:2026,marks:1,topic_family:'C'}]),row=model.coreRows[0];
 assert.equal(model.basis,'question_count');assert.deepEqual(row.topics.map(topic=>topic.topic),['B','A','C']);assert.deepEqual(row.topics.map(topic=>topic.repeatRank),[1,2,3]);assert(row.topics.every(topic=>topic.marks===null&&topic.yearsAppeared===1));
});

test('most repeated core topics include exactly those present in at least three distinct years',()=>{
 const model=buildMarksStudyPriorities(corpus);
 const actual=mostRepeatedCoreTopics(model);
 const expected=model.coreRows.flatMap(row=>row.topics.filter(topic=>new Set(corpus.filter(q=>q.subject===row.subject&&q.topic_family===topic.topic).map(q=>q.year)).size>=3).map(topic=>row.subject+'/'+topic.topic));
 assert.deepEqual(actual.map(topic=>topic.subject+'/'+topic.topic).sort(),expected.sort());
 assert.equal(actual.length,44);
 assert(actual.every((topic,index)=>index===0||actual[index-1].yearsAppeared>=topic.yearsAppeared));
});
