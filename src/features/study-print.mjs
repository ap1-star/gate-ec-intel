import {studyHeroSummary,studyNumber,studyPercent,STUDY_COMMON_NOTE} from '../domains/study-presentation.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function printTrend(value){
 if(!Number.isFinite(value))return 'Unavailable';
 if(Math.abs(value)<1e-9)return '→ 0 pp';
 return value>0?'↑ +'+studyNumber(value)+' pp':'↓ '+studyNumber(value)+' pp';
}

export function studyPrintHtml(model){
 const hero=studyHeroSummary(model);
 const unit=model.marksAvailable?'Marks':'Questions';
 const renderRows=rows=>rows.map(row=>'<tr><td>'+(row.rank??'—')+'</td><th scope="row">'+escape(row.subject)+'</th><td>'+studyPercent(row.share)+'</td><td>'+printTrend(row.trendPp)+'</td><td>'+escape(row.userStrength??'Average')+'</td></tr>').join('');
 const renderGroup=(name,rows)=>rows.length?'<h2>'+name+'</h2><table><thead><tr><th scope="col">Rank</th><th scope="col">Subject</th><th scope="col">'+unit+' share</th><th scope="col">Trend</th><th scope="col">Rating</th></tr></thead><tbody>'+renderRows(rows)+'</tbody></table>':'';
 const periods=model.trendAvailable?model.recentPeriod.label+' vs '+model.earlierPeriod.label:'Trend data unavailable';
 return '<article class="study-print-sheet" aria-label="Printable study priorities"><h1>GATE EC Study Planner</h1><p><strong>'+escape(hero.title)+'</strong> '+escape(hero.subjects)+'</p><p>'+escape(hero.allocation)+'</p>'+
  (model.fallbackNote?'<p>'+escape(model.fallbackNote)+'</p>':'')+
  renderGroup('Core EC subjects',model.coreRows)+renderGroup('Common sections',model.commonRows)+renderGroup('Other recorded subjects',model.otherRows)+
  (model.commonRows.length?'<p>'+STUDY_COMMON_NOTE+'</p>':'')+
  '<p>Trend: '+escape(periods)+'. pp = percentage points.</p><p>'+escape(hero.caveat)+'</p></article>';
}
