import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildStudyPriorities,studyPrioritiesCsv} from '../src/domains/study-priorities.mjs';

const context={window:{}};vm.createContext(context);
vm.runInContext(readFileSync(new URL('../dist/research-data.js',import.meta.url),'utf8'),context);
const corpus=context.window.RESEARCH.questions;
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10,`${actual} differs from ${expected}`);

test('study priority counts and annual shares reconcile with the unchanged research dataset',()=>{
 const model=buildStudyPriorities(corpus);
 assert.equal(model.totalQuestions,520);assert.equal(model.yearCount,8);assert.equal(model.subjectCount,10);assert.equal(model.excludedQuestions,0);
 assert.deepEqual([...model.earlierPeriod.years],[2019,2020,2021,2022]);assert.deepEqual([...model.recentPeriod.years],[2023,2024,2025,2026]);
 assert.equal(model.topSubject.subject,'General Aptitude');assert.equal(model.topSubject.questionCount,80);near(model.topSubject.share,80/520*100);
 assert.equal(model.topThreeQuestionCount,205);near(model.topThreeShare,205/520*100);
 assert.equal(model.rows.reduce((sum,row)=>sum+row.questionCount,0),model.totalQuestions);near(model.rows.reduce((sum,row)=>sum+row.share,0),100);
 for(const row of model.rows){
  assert.equal(row.questionCount,corpus.filter(question=>question.subject===row.subject).length);
  near(row.share,row.questionCount/corpus.length*100);
  for(const year of row.annual){const questions=corpus.filter(question=>question.year===year.year);assert.equal(year.totalQuestions,questions.length);assert.equal(year.questionCount,questions.filter(question=>question.subject===row.subject).length);near(year.share,year.questionCount/questions.length*100);}
 }
 const math=model.rows.find(row=>row.subject==='Engineering Mathematics');near(math.trendPp,(32/260-39/260)*100);
 assert.deepEqual(model.rows.filter(row=>row.questionCount===38).map(row=>row.subject),['Electromagnetics','Networks']);
});

test('annual trends retain zero-subject years and do not weight a larger paper more heavily',()=>{
 const rows=[{subject:'A',year:2018},{subject:'B',year:2018},{subject:'B',year:2020},{subject:'A',year:2022},{subject:'A',year:2022},{subject:'B',year:2022}];
 const model=buildStudyPriorities(rows),a=model.rows.find(row=>row.subject==='A');
 assert.deepEqual(model.years,[2018,2020,2022]);assert.deepEqual(a.annual.map(row=>row.questionCount),[1,0,2]);
 near(a.earlierShare,50);near(a.recentShare,(0+2/3*100)/2);near(a.trendPp,(0+2/3*100)/2-50);
 assert(!model.years.includes(2019),'absent years are not fabricated');
});

test('empty or incomplete metadata stays explicit; one year cannot manufacture a trend',()=>{
 const empty=buildStudyPriorities([]);assert.equal(empty.topSubject,null);assert.equal(empty.totalQuestions,0);assert.equal(empty.topThreeShare,0);assert.deepEqual(empty.rows,[]);
 const model=buildStudyPriorities([{subject:'A',year:2026},{subject:'B',year:null},{subject:'',year:2026},{subject:'C',year:NaN}]);
 assert.equal(model.excludedQuestions,3);assert.equal(model.totalQuestions,1);assert.equal(model.rows[0].trendPp,null);assert.equal(model.rows[0].earlierShare,null);assert.equal(model.rows[0].recentShare,100);
 assert.throws(()=>buildStudyPriorities({}),/array/);
});

test('CSV carries the same unrounded counts/shares, safely quotes labels and leaves absent trends blank',()=>{
 const model=buildStudyPriorities(corpus),csv=studyPrioritiesCsv(model);
 assert.equal(csv.trimEnd().split('\r\n').length,11);assert(csv.includes('"1","General Aptitude","80","520","'+(80/520*100)+'"'));
 const hostile=studyPrioritiesCsv(buildStudyPriorities([{subject:'=HYPERLINK("https://example.test")',year:2026}]));
 assert(hostile.includes('"\'=HYPERLINK(""https://example.test"")"'));assert(hostile.endsWith(',""\r\n'));
 assert.equal(studyPrioritiesCsv(buildStudyPriorities([])).trimEnd().split('\r\n').length,1);
});
