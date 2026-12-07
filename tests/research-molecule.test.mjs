import assert from 'node:assert/strict';
import test from 'node:test';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';

const masthead=host=>host.element('.page-top>div:first-child').innerHTML;
const marks=rows=>rows.reduce((total,row)=>total+row.marks,0);

test('the subject map uses the active review and year filters, and sphere area tracks the chosen measure',()=>{
 const host=createResearchHost();
 host.render('lab',{from:'2022',to:'2025',quality:'changed'});
 const rows=host.run('scope()');
 for(const metric of ['questions','marks']){
  host.run('moleculeState.metric='+JSON.stringify(metric)+'; render()');
  const html=masthead(host);
  const groups=Object.groupBy(rows,row=>row.subject);
  const values=Object.values(groups).map(items=>metric==='questions'?items.length:marks(items));
  const maximum=Math.max(...values);
  assert.match(html,new RegExp('<strong>'+(metric==='questions'?rows.length:marks(rows))+'</strong><span>'+metric+'</span>'));
  assert.equal((html.match(/data-molecule-subject=/g)||[]).length,Object.keys(groups).length);
  for(const [subject,items] of Object.entries(groups)){
   const button=html.match(new RegExp('<button[^>]*data-molecule-subject="'+subject+'"[^>]*>'))[0];
   const diameter=Number(button.match(/--diameter:([\d.]+)px/)[1]);
   const value=metric==='questions'?items.length:marks(items);
   assert(Math.abs((diameter/35)**2-value/maximum)<0.001);
   assert(button.includes(subject+' · '+items.length+' '+(items.length===1?'question':'questions')+' · '+marks(items)+' '+(marks(items)===1?'mark':'marks')));
  }
 }
});

test('map drilldown applies the Lab subject and paper, preserves review scope, and supports returning',()=>{
 const host=createResearchHost();
 host.window.history={replaceState(_state,_title,hash){host.context.location.hash=hash;}};
 host.render('lab',{from:'2021',to:'2026',quality:'clear'});
 host.run("researchState.subject='Networks'; researchState.tab='trends'; render()");
 assert.match(masthead(host),/molecule-analysed" data-molecule-subject="Networks"/);
 assert(masthead(host).includes('Analysing Networks'));
 host.run("filterResearchMolecule('subject','Communications')");
 assert.equal(host.run("$('#subject').value"),'Communications');
 assert.equal(host.run('researchState.subject'),'Communications');
 assert.equal(host.run('researchState.tab'),'trends');
 assert.equal(host.run("$('#quality').value"),'clear');
 assert(masthead(host).includes('data-molecule-year="2025"'));
 host.run("filterResearchMolecule('year','2025')");
 assert.equal(host.run("scope().every(row=>row.year===2025&&row.subject==='Communications'&&row.inference_eligible)"),true);
 assert.equal((masthead(host).match(/data-molecule-year=/g)||[]).length,1);
 assert(masthead(host).includes('aria-disabled="true"'));
 host.run("filterResearchMolecule('year','all',true); filterResearchMolecule('subject','all',true)");
 assert.equal(host.run("$('#subject').value"),'all');
 assert.equal(host.run("Number($('#from').value)===R.years[0] && Number($('#to').value)===R.years.at(-1)"),true);
 assert.equal(host.run("$('#quality').value"),'clear');
 assert(host.context.location.hash.includes('quality=clear'));
});

test('topic deep links use exactly the contributing records and empty scopes draw no spheres',()=>{
 const host=createResearchHost();
 const topicRow=host.run('R.questions.find(q=>q.topic_family&&q.subject==="Communications")');
 host.render('lab',{subject:topicRow.subject,topic:topicRow.topic_family,from:'2021',to:'2026'});
 const rows=host.run('labTopic.rows');
 assert.equal((masthead(host).match(/data-molecule-year=/g)||[]).length,new Set(rows.map(row=>row.year)).size);
 assert(masthead(host).includes('<strong>'+rows.length+'</strong><span>questions</span>'));
 const empty=host.run('researchMolecule([], "all")');
 assert(empty.includes('Adjust the filters to include questions.'));
 assert(!empty.includes('data-molecule-subject='));
});
