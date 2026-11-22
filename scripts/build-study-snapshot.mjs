/** Public no-JavaScript snapshot, calculated from the identical canonical corpus. */
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {buildStudyPriorities,studyPrioritiesCsv} from '../src/domains/study-priorities.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number=value=>Number(value).toLocaleString('en',{maximumFractionDigits:1});

export function studySnapshotHtml(model){
 const top=model.topSubject,period=model.years.length?model.years[0]+'–'+model.years.at(-1):'No years available';
 const insight=top?'<h2>Start with '+escape(top.subject)+'.</h2><p>It accounts for <strong>'+number(top.share)+'% of past questions</strong> ('+number(top.questionCount)+' of '+number(model.totalQuestions)+'). The three most frequent subjects make up '+number(model.topThreeShare)+'% of the question collection.</p>':'<h2>No study priorities are available.</h2><p>The question collection has no usable subject records.</p>';
 return '<div class="snapshot-heading"><span class="snapshot-eyebrow">GATE EC · Study Planner</span><h1>What should I study first?</h1><p>A starting point based on past questions, with every subject kept in view.</p></div><section class="snapshot-insight">'+insight+'<p class="snapshot-note">Use past frequency to choose a starting point. Adjust the order for your strengths; future papers can differ.</p></section><dl class="snapshot-stats"><div><dt>Questions</dt><dd>'+number(model.totalQuestions)+'</dd></div><div><dt>Annual papers</dt><dd>'+number(model.yearCount)+'</dd></div><div><dt>Subjects</dt><dd>'+number(model.subjectCount)+'</dd></div><div><dt>Years covered</dt><dd>'+escape(period)+'</dd></div></dl><a class="button snapshot-download" href="study-priorities.csv" download="gate-ec-study-priorities.csv">Download priority list (CSV)</a><section class="snapshot-list"><h2>Study priorities from past questions</h2><p>Ranked by share of the complete question collection. Interactive evidence and filters become available when the app loads.</p><ol>'+model.rows.map(row=>'<li><div><strong>'+escape(row.subject)+'</strong><span>'+number(row.questionCount)+' questions · '+number(row.share)+'%</span></div><span class="snapshot-bar" aria-hidden="true"><i style="width:'+Math.max(0,Math.min(100,row.share))+'%"></i></span></li>').join('')+'</ol></section>';
}

export async function buildStudySnapshot(root){
 const context={window:{}};vm.createContext(context);
 vm.runInContext(await readFile(resolve(root,'dist/research-data.js'),'utf8'),context,{timeout:5000,filename:'research-data.js'});
 if(!Array.isArray(context.window.RESEARCH?.questions))throw new Error('Cannot build the public study snapshot without the canonical question dataset.');
 const model=buildStudyPriorities(context.window.RESEARCH.questions);
 const template=await readFile(resolve(root,'src/ui/index.html'),'utf8');
 if(!template.includes('<!--STUDY_SNAPSHOT-->'))throw new Error('The public HTML is missing its study snapshot marker.');
 await mkdir(resolve(root,'dist'),{recursive:true});
 await writeFile(resolve(root,'dist/study-priorities.csv'),studyPrioritiesCsv(model),'utf8');
 await writeFile(resolve(root,'dist/study-priorities.json'),JSON.stringify(model),'utf8');
 return template.replaceAll('<!--STUDY_SNAPSHOT-->',studySnapshotHtml(model));
}
