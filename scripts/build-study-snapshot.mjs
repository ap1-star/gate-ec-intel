import {studyPrintHtml} from '../src/features/study-print.mjs';
import {annualShareMaximum,studySparklineHtml} from '../src/features/study-sparkline.mjs';
/** Public no-JavaScript snapshot, calculated from the identical canonical corpus. */
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
import {applyStudyPreferences} from '../src/domains/study-personalization.mjs';
import {marksStudyPrioritiesCsv} from '../src/domains/study-export.mjs';
import {studyHeroSummary,studyTrendText,studyNumber,studyPercent,STUDY_COMMON_NOTE} from '../src/domains/study-presentation.mjs';
import {studyTopicsHtml,studyRepeatedTopicsHtml} from '../src/features/study-planner-topics.mjs';
import {studyMethodologyHtml} from '../src/features/study-methodology.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number=studyNumber;

export function studySnapshotHtml(model){
 const annualMax=annualShareMaximum(model);
 const hero=studyHeroSummary(model),period=model.years.length?model.years[0]+'–'+model.years.at(-1):'No years available',marksBased=model.basis==='marks',unit=marksBased?'marks':'questions';
 const rowHtml=row=>'<li><div><strong>'+escape(row.subject)+'</strong><span>'+number(marksBased?row.marks:row.questionCount)+' '+unit+' · '+studyPercent(row.share)+'</span></div>'+(row.groupKey==='core'?studySparklineHtml(row,model,annualMax):'')+'<p>'+escape(studyTrendText(row))+'</p><p class="snapshot-note">'+(marksBased?'Marks':'Questions')+' by year: '+row.annual.map(item=>item.year+': '+number(marksBased?item.marks:item.questionCount)).join(' · ')+'</p>'+(row.groupKey==='core'?studyTopicsHtml(row,model,{snapshot:true}):'')+'</li>';
 const secondary=(rows,common)=>!rows.length?'':'<section class="snapshot-list snapshot-common"><h2>'+(common?'Common sections':'Other recorded subjects')+'</h2><p>'+(common?STUDY_COMMON_NOTE:'Retained separately from the core EC ranking.')+'</p><ul>'+rows.map(rowHtml).join('')+'</ul></section>';
 return '<div class="snapshot-heading"><span class="snapshot-eyebrow">GATE EC · Study Planner</span><h1>What should I study first?</h1><p>A starting point based on recorded '+unit+', with common sections kept separate.</p></div>'+(model.fallbackNote?'<p class="snapshot-note">'+escape(model.fallbackNote)+'</p>':'')+'<section class="snapshot-insight"><h2>'+escape(hero.title)+'</h2><p><strong>'+escape(hero.subjects)+'</strong></p><p>'+escape(hero.allocation)+'</p>'+(hero.rising?'<p>'+escape(hero.rising)+'</p>':'')+'<p class="snapshot-note">'+escape(hero.caveat)+'</p></section><dl class="snapshot-stats"><div><dt>'+(marksBased?'Recorded marks':'Questions')+'</dt><dd>'+number(marksBased?model.totalMarks:model.totalQuestions)+'</dd></div><div><dt>Annual papers</dt><dd>'+number(model.yearCount)+'</dd></div><div><dt>Subjects</dt><dd>'+number(model.subjectCount)+'</dd></div><div><dt>Years covered</dt><dd>'+escape(period)+'</dd></div></dl><a class="button snapshot-download" href="study-priorities.csv" download="gate-ec-study-priorities.csv">Download priority list (CSV)</a><section class="snapshot-list"><h2>Core EC study priorities</h2><p>Ranked by share of all recorded '+unit+' across '+number(model.totalQuestions)+' question records. Recent years: '+escape(model.recentPeriod.label)+'. Earlier years: '+escape(model.earlierPeriod.label)+'.</p><ol>'+model.coreRows.map(rowHtml).join('')+'</ol></section>'+secondary(model.commonRows,true)+secondary(model.otherRows,false)+studyRepeatedTopicsHtml(model,{snapshot:true});
}

export async function buildStudySnapshot(root){
 const context={window:{}};vm.createContext(context);
 vm.runInContext(await readFile(resolve(root,'dist/research-data.js'),'utf8'),context,{timeout:5000,filename:'research-data.js'});
 if(!Array.isArray(context.window.RESEARCH?.questions))throw new Error('Cannot build the public study snapshot without the canonical question dataset.');
 const model=applyStudyPreferences(buildMarksStudyPriorities(context.window.RESEARCH.questions));
 const template=await readFile(resolve(root,'src/ui/index.html'),'utf8');
 if(!template.includes('<!--STUDY_SNAPSHOT-->'))throw new Error('The public HTML is missing its study snapshot marker.');
 await mkdir(resolve(root,'dist'),{recursive:true});
 await writeFile(resolve(root,'dist/study-priorities.csv'),marksStudyPrioritiesCsv(model),'utf8');
 await writeFile(resolve(root,'dist/study-priorities.json'),JSON.stringify(model),'utf8');
 return template.replaceAll('<!--STUDY_SNAPSHOT-->',studySnapshotHtml(model)+studyMethodologyHtml(model,{snapshot:true})+studyPrintHtml(model));
}
