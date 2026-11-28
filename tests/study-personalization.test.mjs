import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
import {applyStudyPreferences,normalizeStudyPreferences} from '../src/domains/study-personalization.mjs';
const context={window:{}};vm.createContext(context);vm.runInContext(readFileSync(new URL('../dist/research-data.js',import.meta.url),'utf8'),context);
const base=buildMarksStudyPriorities(context.window.RESEARCH.questions),near=(a,b)=>assert(Math.abs(a-b)<1e-10);

test('default and common-only preferences retain strict marks ranking; weeks are context only',()=>{
 for(const input of [{},{weeksAvailable:12},{strengths:{'General Aptitude':'Weak','Engineering Mathematics':'Strong'}}]){
  const model=applyStudyPreferences(base,input);assert.equal(model.personalized,false);assert.deepEqual(model.coreRows.map(r=>r.subject),base.coreRows.map(r=>r.subject));
  for(const row of model.coreRows){near(row.priorityScore,row.share);assert.equal(row.trendFactor,1);}
  assert(model.commonRows.every(r=>r.rank===null&&r.suggestedOrder===null&&r.priorityScore===null));
 }
 assert.equal(applyStudyPreferences(base,{weeksAvailable:12}).preferences.weeksAvailable,12);
});

test('core strengths apply the documented factors and reorder without changing any historical statistic',()=>{
 const source=JSON.stringify(base),model=applyStudyPreferences(base,{strengths:{'Digital Circuits':'Weak','Communications':'Strong'},weeksAvailable:8});
 assert.equal(model.personalized,true);assert.equal(model.coreRows[0].subject,'Digital Circuits');
 for(const row of model.coreRows){const original=base.coreRows.find(r=>r.subject===row.subject);assert.equal(row.marks,original.marks);assert.equal(row.share,original.share);assert.equal(row.trendPp,original.trendPp);assert.equal(row.topics,original.topics);near(row.priorityScore,row.share*row.weaknessFactor*row.trendFactor);assert.equal(row.suggestedOrder,row.rank);}
 const digital=model.coreRows.find(r=>r.subject==='Digital Circuits');near(digital.weaknessFactor,1.3);near(digital.trendFactor,1.01);
 assert.equal(JSON.stringify(base),source);near(model.topThreeCoreShare,model.coreRows.slice(0,3).reduce((sum,r)=>sum+r.share,0));
});

test('preferences validate untrusted storage, ignore unknown subjects and do not invent a calendar',()=>{
 for(const bad of [null,[],true,'broken'])assert.deepEqual(normalizeStudyPreferences(bad,['A']),{strengths:{A:'Average'},weeksAvailable:null});
 assert.equal(normalizeStudyPreferences({strengths:{A:{toString:null}}},['A']).strengths.A,'Average');
 const model=applyStudyPreferences(base,{strengths:{'Digital Circuits':'Impossible',Unknown:'Weak'},weeksAvailable:-1});
 assert.equal(model.personalized,false);assert(!Object.hasOwn(model.preferences.strengths,'Unknown'));assert.equal(model.preferences.weeksAvailable,null);
 for(const weeksAvailable of [0,1.5,Infinity,'12',Number.MAX_SAFE_INTEGER+1])assert.equal(normalizeStudyPreferences({weeksAvailable},[]).weeksAvailable,null);
});

test('unknown trends are neutral, extreme trends are bounded, and missing marks retain count fallback',()=>{
 const input=buildMarksStudyPriorities([{subject:'Networks',year:2026},{subject:'Analog Circuits',year:2026,marks:2}]);
 input.coreRows[0].trendPp=500;input.coreRows[1].trendPp=-500;
 const model=applyStudyPreferences(input,{strengths:{Networks:'Weak'}});assert.equal(model.basis,'question_count');assert.equal(model.totalMarks,null);assert.deepEqual(model.coreRows.map(r=>r.trendFactor).sort(),[.8,1.2]);
 const noTrend=applyStudyPreferences(buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:1}]),{strengths:{Networks:'Weak'}});assert.equal(noTrend.coreRows[0].trendFactor,1);near(noTrend.coreRows[0].priorityScore,130);
});
