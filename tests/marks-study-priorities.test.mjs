import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildMarksStudyPriorities,buildStudyPriorities,CORE_EC_SUBJECTS,COMMON_SECTIONS} from '../src/domains/study-priorities.mjs';

const context={window:{}};vm.createContext(context);
vm.runInContext(readFileSync(new URL('../dist/research-data.js',import.meta.url),'utf8'),context);
const corpus=context.window.RESEARCH.questions;
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10,`${actual} differs from ${expected}`);
const marks=rows=>rows.reduce((total,row)=>total+row.marks,0);

test('marks-based core ranks reconcile with all allocated paper marks while common sections stay separate',()=>{
 const model=buildMarksStudyPriorities(corpus);
 assert.equal(model.totalQuestions,520);assert.equal(model.totalMarks,800);assert.equal(model.knownMarks,800);assert.equal(model.marksAvailable,true);assert.equal(model.basis,'marks');assert.equal(model.fallbackNote,null);assert.equal(model.marksCoveragePercent,100);
 assert.equal(model.coreRows.length,8);assert.equal(model.commonRows.length,2);assert.equal(model.otherRows.length,0);
 assert.deepEqual(model.coreRows.map(row=>row.subject),['Communications','Analog Circuits','Digital Circuits','Signals and Systems','Electronic Devices','Control Systems','Electromagnetics','Networks']);
 assert.deepEqual(model.coreRows.map(row=>row.rank),[1,2,3,4,5,6,7,8]);assert(model.commonRows.every(row=>row.rank===null&&row.group==='Common sections'));
 assert.deepEqual(model.rows.map(row=>row.subject),[...model.coreRows,...model.commonRows].map(row=>row.subject));
 assert.equal(model.topThreeCoreMarks,248);near(model.topThreeCoreShare,31);assert.equal(model.topSubject.subject,'Communications');
 near(model.rows.reduce((total,row)=>total+row.share,0),100);assert.equal(model.rows.reduce((total,row)=>total+row.marks,0),800);
 for(const row of model.rows){
  const records=corpus.filter(q=>q.subject===row.subject);assert.equal(row.questionCount,records.length);assert.equal(row.marks,marks(records));near(row.marksShare,marks(records)/800*100);near(row.share,row.marksShare);
  for(const annual of row.annual){const paper=corpus.filter(q=>q.year===annual.year),subject=paper.filter(q=>q.subject===row.subject);assert.equal(annual.questionCount,subject.length);assert.equal(annual.marks,marks(subject));assert.equal(annual.totalMarks,marks(paper));near(annual.share,marks(subject)/marks(paper)*100);}
 }
 assert.equal(model.commonRows.find(row=>row.subject==='General Aptitude').marks,120);assert.equal(model.commonRows.find(row=>row.subject==='Engineering Mathematics').marks,102);
 assert.equal(buildStudyPriorities(corpus).topSubject.subject,'General Aptitude','legacy consumers retain their prior model until migration');
});

test('trends compare the earliest and latest three non-overlapping observed years and retain tied risers',()=>{
 const model=buildMarksStudyPriorities(corpus);
 assert.deepEqual([...model.earlierPeriod.years],[2019,2020,2021]);assert.deepEqual([...model.recentPeriod.years],[2024,2025,2026]);assert.equal(model.earlierPeriod.marks,300);assert.equal(model.recentPeriod.marks,300);
 for(const row of model.rows){const early=marks(corpus.filter(q=>q.subject===row.subject&&model.earlierPeriod.years.includes(q.year))),recent=marks(corpus.filter(q=>q.subject===row.subject&&model.recentPeriod.years.includes(q.year)));near(row.trendPp,(recent-early)/300*100);}
 assert.deepEqual(model.biggestRisingSubjects.map(row=>row.subject),['Analog Circuits','Signals and Systems']);near(model.biggestRisingSubject.trendPp,2);
});

test('one two-mark question outweighs one one-mark question without changing denominator or taxonomy',()=>{
 const model=buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:1},{subject:'Signals and Systems',year:2026,marks:2},{subject:'General Aptitude',year:2026,marks:2},{subject:'Unmapped subject',year:2026,marks:1}]);
 assert.equal(model.totalMarks,6);assert.equal(model.coreRows[0].subject,'Signals and Systems');near(model.coreRows[0].share,2/6*100);near(model.coreRows[1].share,1/6*100);
 assert.equal(model.commonRows[0].subject,'General Aptitude');assert.equal(model.otherRows[0].subject,'Unmapped subject');assert.equal(model.otherRows[0].groupKey,'other');assert.equal(model.rows.length,4);
 assert.equal(model.trendAvailable,false);assert(model.rows.every(row=>row.trendPp===null));assert.deepEqual(model.earlierPeriod.years,[]);assert.deepEqual(model.recentPeriod.years,[]);
 assert.equal(CORE_EC_SUBJECTS.length,8);assert.equal(COMMON_SECTIONS.length,2);
});

test('a single invalid mark switches the entire collection to counts and exposes known-mark coverage',()=>{
 for(const invalid of [undefined,null,0,3,'2',NaN]){
  const model=buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:2},{subject:'Networks',year:2026,marks:invalid},{subject:'Signals and Systems',year:2026,marks:2}]);
  assert.equal(model.basis,'question_count');assert.equal(model.totalMarks,null);assert.equal(model.knownMarks,4);assert.equal(model.validMarksQuestions,2);assert.equal(model.invalidMarksQuestions,1);near(model.marksCoveragePercent,2/3*100);assert.match(model.fallbackNote,/Marks data unavailable for 1 of 3/);
  assert.equal(model.topSubject.subject,'Networks');near(model.topSubject.share,2/3*100);assert(model.rows.every(row=>row.marks===null&&row.marksShare===null));assert(model.rows.every(row=>row.annual.every(annual=>annual.marks===null&&annual.totalMarks===null)));
 }
});

test('annual zeroes, missing calendar years and unequal paper totals use pooled observed period shares',()=>{
 const rows=[{subject:'Networks',year:2010,marks:2},{subject:'Signals and Systems',year:2010,marks:1},{subject:'Signals and Systems',year:2012,marks:1},{subject:'Networks',year:2014,marks:1},{subject:'Signals and Systems',year:2020,marks:2},{subject:'Networks',year:2022,marks:2},{subject:'Networks',year:2022,marks:2},{subject:'Networks',year:2026,marks:1}];
 const model=buildMarksStudyPriorities(rows),networks=model.coreRows.find(row=>row.subject==='Networks');
 assert.deepEqual(model.years,[2010,2012,2014,2020,2022,2026]);assert.deepEqual(networks.annual.map(row=>row.marks),[2,0,1,0,4,1]);assert.deepEqual(model.earlierPeriod.years,[2010,2012,2014]);assert.deepEqual(model.recentPeriod.years,[2020,2022,2026]);
 near(networks.earlierShare,3/5*100);near(networks.recentShare,5/7*100);near(networks.trendPp,(5/7-3/5)*100);assert(!model.years.includes(2011));
 const short=buildMarksStudyPriorities(rows.filter(row=>row.year!==2026));assert.equal(short.trendAvailable,false);assert(short.rows.every(row=>row.trendPp===null));
});

test('empty and invalid metadata stays explicit and alphabetical ties are deterministic',()=>{
 const empty=buildMarksStudyPriorities([]);assert.equal(empty.totalQuestions,0);assert.equal(empty.topSubject,null);assert.equal(empty.topThreeCoreShare,0);assert.deepEqual(empty.rows,[]);assert.equal(empty.trendAvailable,false);
 const model=buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:1},{subject:'Analog Circuits',year:2026,marks:1},{subject:'',year:2026,marks:1},{subject:'Signals and Systems',year:null,marks:1}]);
 assert.equal(model.excludedQuestions,2);assert.equal(model.totalQuestions,2);assert.equal(model.invalidMarksQuestions,0);assert.deepEqual(model.coreRows.map(row=>row.subject),['Analog Circuits','Networks']);assert.equal(model.biggestRisingSubject,null);assert.throws(()=>buildMarksStudyPriorities({}),/array/);
});
