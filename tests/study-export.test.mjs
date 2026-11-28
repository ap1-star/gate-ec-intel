import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
import {applyStudyPreferences} from '../src/domains/study-personalization.mjs';
import {marksStudyPrioritiesCsv,STUDY_PRIORITY_CSV_COLUMNS} from '../src/domains/study-export.mjs';

const context={window:{}};vm.createContext(context);vm.runInContext(readFileSync(new URL('../dist/research-data.js',import.meta.url),'utf8'),context);
const base=buildMarksStudyPriorities(context.window.RESEARCH.questions);
function parseCsv(text){
 const rows=[];let row=[],value='',quoted=false;
 for(let index=0;index<text.length;index++){
  const char=text[index];
  if(char==='"'){if(quoted&&text[index+1]==='"'){value+='"';index++;}else quoted=!quoted;}
  else if(char===','&&!quoted){row.push(value);value='';}
  else if((char==='\r'||char==='\n')&&!quoted){if(char==='\r'&&text[index+1]==='\n')index++;row.push(value);rows.push(row);row=[];value='';}
  else value+=char;
 }
 if(value||row.length){row.push(value);rows.push(row);}assert.equal(quoted,false);return rows;
}
const records=csv=>{const [header,...rows]=parseCsv(csv);return rows.map(row=>{assert.equal(row.length,header.length);return Object.fromEntries(header.map((key,index)=>[key,row[index]]));});};
const near=(actual,expected)=>assert(Math.abs(Number(actual)-expected)<1e-10);

test('default CSV has required columns, full precision, strict core marks order and unranked common sections',()=>{
 const csv=marksStudyPrioritiesCsv(base),[header]=parseCsv(csv),rows=records(csv),model=applyStudyPreferences(base,{});
 assert.deepEqual(header,[...STUDY_PRIORITY_CSV_COLUMNS]);assert.deepEqual(header,['rank','subject','group','marks','marks_share','trend_pp_change','user_strength','priority_score','suggested_order','ranking_basis','question_count','question_share']);
 assert.equal(rows.length,10);assert.deepEqual(rows.map(row=>row.subject),model.rows.map(row=>row.subject));assert(csv.endsWith('\r\n'));assert.equal(csv,marksStudyPrioritiesCsv(model));
 for(let index=0;index<model.coreRows.length;index++){const row=model.coreRows[index],exported=rows[index];assert.equal(exported.rank,String(row.rank));assert.equal(exported.suggested_order,String(row.suggestedOrder));assert.equal(exported.marks,String(row.marks));assert.equal(exported.marks_share,String(row.marksShare));assert.equal(exported.user_strength,'Average');assert.equal(exported.priority_score,String(row.priorityScore));assert.equal(exported.trend_pp_change,String(row.trendPp));assert.equal(exported.ranking_basis,'historical_marks_share');near(exported.question_share,row.questionCount/520*100);}
 const common=rows.filter(row=>row.group==='Common sections');assert.equal(common.length,2);assert(common.every(row=>row.rank===''&&row.suggested_order===''&&row.priority_score===''));
 const ga=common.find(row=>row.subject==='General Aptitude');assert.equal(ga.marks,'120');assert.equal(ga.marks_share,'15');assert.equal(ga.question_count,'80');assert.equal(ga.question_share,String(80/520*100));
});

test('personalized CSV follows displayed ranks, strengths and scores without changing historical statistics',()=>{
 const model=applyStudyPreferences(base,{strengths:{'Digital Circuits':'Weak','Communications':'Strong','General Aptitude':'Weak'},weeksAvailable:8}),source=JSON.stringify(model),rows=records(marksStudyPrioritiesCsv(model));
 assert.equal(rows[0].subject,'Digital Circuits');assert.deepEqual(rows.slice(0,8).map(row=>row.subject),model.coreRows.map(row=>row.subject));
 for(let index=0;index<8;index++){const row=model.coreRows[index],exported=rows[index];assert.equal(exported.rank,String(row.rank));assert.equal(exported.suggested_order,String(row.suggestedOrder));assert.equal(exported.user_strength,row.userStrength);assert.equal(exported.priority_score,String(row.priorityScore));assert.equal(exported.marks_share,String(row.marksShare));assert.equal(exported.marks,String(row.marks));}
 const ga=rows.find(row=>row.subject==='General Aptitude');assert.equal(ga.user_strength,'Weak');assert.equal(ga.priority_score,'');assert.equal(JSON.stringify(model),source,'exporting cannot change the displayed model');
});

test('count fallback leaves marks blank and labels actual count-based shares and priority scores',()=>{
 const model=applyStudyPreferences(buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:2},{subject:'Networks',year:2026},{subject:'Analog Circuits',year:2026,marks:2},{subject:'General Aptitude',year:2026,marks:1}]),{strengths:{Networks:'Weak'}}),rows=records(marksStudyPrioritiesCsv(model));
 assert(rows.every(row=>row.marks===''&&row.marks_share===''&&row.ranking_basis==='historical_question_count'&&row.trend_pp_change===''));
 for(let index=0;index<model.coreRows.length;index++){const row=model.coreRows[index];assert.equal(rows[index].priority_score,String(row.priorityScore));assert.equal(rows[index].question_share,String(row.questionShare));assert.equal(rows[index].question_count,String(row.questionCount));}
 assert.equal(rows[0].subject,'Networks');assert.equal(rows[0].question_share,'50');near(rows[0].priority_score,65);
});

test('CSV quotes complex labels, neutralizes textual formulas and retains numeric negative trends',()=>{
 const model=applyStudyPreferences(base,{});model.coreRows[0]={...model.coreRows[0],subject:' \t=HYPERLINK("https://example.test","a,b")\nlabel',trendPp:-1.25};model.otherRows=[{...model.commonRows[0],groupKey:'other',group:'Other subjects',subject:'+SUM(1,2)',rank:99,suggestedOrder:99,priorityScore:99}];
 const rows=records(marksStudyPrioritiesCsv(model));assert.equal(rows[0].subject,"' \t=HYPERLINK(\"https://example.test\",\"a,b\")\nlabel");assert.equal(rows[0].trend_pp_change,'-1.25');const other=rows.at(-1);assert.equal(other.subject,"'+SUM(1,2)");assert.equal(other.rank,'');assert.equal(other.suggested_order,'');assert.equal(other.priority_score,'');
});

test('empty models export a header; absent and non-finite numeric observations remain blank',()=>{
 assert.equal(parseCsv(marksStudyPrioritiesCsv(buildMarksStudyPriorities([]))).length,1);
 const model=applyStudyPreferences(buildMarksStudyPriorities([{subject:'Networks',year:2026,marks:1}]),{});model.coreRows[0]={...model.coreRows[0],priorityScore:NaN,trendPp:Infinity,marksShare:undefined};
 const [row]=records(marksStudyPrioritiesCsv(model));assert.equal(row.priority_score,'');assert.equal(row.trend_pp_change,'');assert.equal(row.marks_share,'');assert.throws(()=>marksStudyPrioritiesCsv(null),/study-priority model/);
});
