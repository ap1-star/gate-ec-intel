import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';
import {createStudyPlannerFeature,STUDY_PREFERENCES_KEY} from '../src/features/study-planner.mjs';
const questions=createResearchHost().run('R.questions');
function withStorage(value,run){const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key===STUDY_PREFERENCES_KEY?JSON.stringify(value):null}});try{return run();}finally{if(before)Object.defineProperty(globalThis,'localStorage',before);else delete globalThis.localStorage;}}
// The real corpus labels contain no quotes/newlines; JSON parses its quoted CSV cells.
const parse=text=>{const lines=text.trim().split('\r\n').map(line=>JSON.parse('['+line+']'));return lines.slice(1).map(cells=>Object.fromEntries(lines[0].map((name,i)=>[name,cells[i]])));};

test('the single CSV action exports the exact current visible order, strengths and scores',()=>{
 for(const strengths of [{},{Communications:'Strong','Digital Circuits':'Weak'},{'General Aptitude':'Weak'}])withStorage({strengths,weeksAvailable:8},()=>{
  const downloads=[],feature=createStudyPlannerFeature({questions:()=>questions,download:file=>downloads.push(file),params:()=>new URLSearchParams()});
  const model=feature.getModel(),html=feature.renderers.planner();let prevented=false;
  const target={closest:selector=>selector==='[data-study-download]'?{}:null};
  assert.equal(feature.handleClick({target,preventDefault(){prevented=true;}}),true);assert(prevented);assert.equal(downloads.length,1);assert.equal(downloads[0].filename,'gate-ec-study-priorities.csv');
  assert.equal((html.match(/data-study-download/g)||[]).length,1);const rows=parse(downloads[0].text),core=rows.filter(row=>row.group==='Core EC subjects');
  assert.deepEqual(core.map(row=>row.subject),model.coreRows.map(row=>row.subject));
  for(const [index,row]of core.entries()){const visible=model.coreRows[index];assert.equal(+row.rank,visible.rank);assert.equal(+row.suggested_order,visible.suggestedOrder);assert.equal(+row.marks,visible.marks);assert.equal(+row.marks_share,visible.marksShare);assert.equal(+row.priority_score,visible.priorityScore);assert.equal(row.user_strength,visible.userStrength);}
  assert(rows.filter(row=>row.group==='Common sections').every(row=>row.rank===''&&row.suggested_order===''&&row.priority_score===''));
 });
});
