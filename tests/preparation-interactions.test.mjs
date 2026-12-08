import assert from 'node:assert/strict';
import test from 'node:test';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';
import {createPreparationHomeFeature} from '../src/features/preparation-home.mjs';
import {createStudyPlannerFeature} from '../src/features/study-planner.mjs';

test('Home leads by the selected year and links its subject to just those question records', async () => {
  const host=createResearchHost(), questions=host.run('R.questions');
  const home=createPreparationHomeFeature({C:host.window.TerminalComponents,icon:()=>'',questions:()=>questions,session:()=>({status:'anonymous'}),render(){}},{});
  assert.match(home.renderers.home(),/data-prep-paper-year="2026" aria-pressed="true"/);
  const button={dataset:{prepPaperYear:'2021'},closest:()=>null};
  await home.handleClick({target:{closest:s=>s==='[data-prep-paper-year]'?button:null}});
  const html=home.renderers.home();
  assert.match(html,/2021 · Communications led with 16 marks/);
  assert.match(html,/aria-label="Open Communications questions from 2021, 16 marks"/);
  const library=host.render('questions',{prep:'1',subject:'Communications',paperYear:'2021'});
  assert.equal(host.element('#from').value,'2021');
  assert.equal(host.element('#to').value,'2021');
  assert.match(library,/>10 records</);
  assert.equal(host.run('selectedQuestionRows().reduce((sum,q)=>sum+q.marks,0)'),16);
});

test('Planner lets a user inspect a subject and year without changing the ranked model',()=>{
  const host=createResearchHost(),questions=host.run('R.questions');
  const planner=createStudyPlannerFeature({questions:()=>questions,render(){}});
  const select={value:'Communications',closest:()=>null};
  const year={dataset:{studyProfileYear:'2025'},closest:()=>null};
  const ranking=planner.getModel().coreRows.map(row=>row.subject);
  planner.handleChange({target:{closest:s=>s==='[data-study-profile-subject]'?select:null}});
  planner.handleClick({target:{closest:s=>s==='[data-study-profile-year]'?year:null}});
  const html=planner.renderers.planner();
  assert.match(html,/Communications · 2025<\/span><strong>12<small> marks/);
  assert.match(html,/href="#questions\?prep=1&amp;subject=Communications&amp;paperYear=2025">Open 8 questions/);
  assert.deepEqual(planner.getModel().coreRows.map(row=>row.subject),ranking);
});

test('format drilldown keeps alternatives scoped to the same subject and year',()=>{
  const host=createResearchHost(),filters={subject:'Communications',prep:'1',paperYear:'2025'};
  host.render('questions',filters);
  const rows=host.run('selectedQuestionRows()'), counts=new Map();
  for(const q of rows) counts.set(q.type,(counts.get(q.type)||0)+1);
  const pyq=host.modules.find(module=>module.renderers.questions);
  const button={dataset:{pyqAction:'format',pyqFormat:'MCQ'}};
  const click=()=>pyq.handleClick({target:{closest:s=>s==='[data-pyq-action]'?button:null},preventDefault(){},stopPropagation(){}});
  click();
  const html=host.render('questions',filters);
  assert.equal(host.run('selectedQuestionRows().length'),counts.get('MCQ'));
  for(const [type,label] of [['MCQ','Multiple choice'],['MSQ','Multiple select'],['NAT','Numerical answer']]){
    assert(html.includes('aria-label="'+label+', '+(counts.get(type)||0)+' questions"'));
  }
  click();
  host.render('questions',filters);
  assert.equal(host.run('selectedQuestionRows().length'),rows.length);
});
