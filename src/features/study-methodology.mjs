import {STUDY_STRENGTH_FACTORS,STUDY_TREND_FACTOR_LIMITS} from '../domains/study-personalization.mjs';
import {studyNumber} from '../domains/study-presentation.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function studyMethodologyHtml(model,{snapshot=false}={}){
 const marks=model.marksAvailable;
 const years=model.years.length?model.years[0]+'–'+model.years.at(-1):'unavailable';
 const questionSource=snapshot?'question audit':'<a href="#questions">question records</a>';
 const strengths=Object.entries(STUDY_STRENGTH_FACTORS).map(([name,factor])=>'<div><dt>'+name+'</dt><dd>× '+factor.toFixed(1)+'</dd></div>').join('');
 const comparison=model.trendAvailable
  ? escape(model.recentPeriod.label)+' versus '+escape(model.earlierPeriod.label)+'.'
  : 'Trend data is unavailable until there are six distinct years.';
 const sections=[
  '<h3>Which questions are included?</h3><p>The Planner and Lab use the same reviewed collection of '+studyNumber(model.totalQuestions)+' GATE EC question records from '+escape(years)+(marks?', with '+studyNumber(model.totalMarks)+' allocated marks.':'.')+' The '+questionSource+' and <a href="question-audit.csv" download>full audit CSV</a> give source references and review flags. Paper and set IDs are unavailable. Use each record’s official paper link for wording and figures.</p>',
  '<h3>How are core subjects ordered?</h3><p><strong>Marks share = subject marks ÷ all marks × 100.</strong> The total includes allocated marks from General Aptitude, Engineering Mathematics and marks-to-all questions. Core subjects start in descending share order. Prepare the common sections alongside them.</p>',
  '<h3>What does the trend show?</h3><p>For each three-year group, divide the subject’s marks by all recorded marks in those years. Subtract the earliest group’s share from the latest group’s share. The arrow shows the direction and the change in percentage points. '+comparison+'</p><p>Each point on the sparkline shows that subject’s share of the marks in one recorded year. Sparklines share a scale starting at zero.</p>',
  '<h3>How do my ratings change the order?</h3><p>With all core subjects rated Average, the order uses marks share. Giving a core subject a Strong or Weak rating activates <strong>priority score = share × trend factor × strength factor</strong>. Common-section ratings stay separate.</p><dl class="study-factor-list">'+strengths+'</dl><p>The trend factor is 1 plus the percentage-point change divided by 100, limited to '+STUDY_TREND_FACTOR_LIMITS.min+'–'+STUDY_TREND_FACTOR_LIMITS.max+'. If the trend is unavailable, the factor is 1. The score is an index for sorting. Reset returns the ratings to Average.</p>',
  '<h3>How are topics counted?</h3><p>Topic share divides each topic’s marks by the entire subject’s marks. The app groups records by reviewed topic family and uses the recorded topic label when a family is missing. A topic gets one appearance per distinct year. Most-repeated core concepts start at three years and use recorded marks to break ties. “See questions” opens the matching records in the Lab.</p>',
  '<h3>What are the limits?</h3><p>Future papers can differ. The collection has AI-assisted review notes and source-comparison flags. Open text, figure and classification issues stay visible in the audit. The strength multipliers are planning choices. If marks are incomplete, the Planner switches to question counts and labels the change. A missing topic or unavailable year comparison is labelled in the view.</p>'+(model.fallbackNote?'<p>'+escape(model.fallbackNote)+'</p>':''),
  '<h3>What do the exports contain?</h3><p>Print and CSV follow the displayed subject order and ratings. The static version uses the default order and Average ratings. CSV shares and changes retain full precision. Marks columns stay blank when marks data is unavailable. Trend and priority then follow the labelled question-count basis used on screen.</p>'
 ].join('');
 const body='<section class="panel study-methodology" id="studyMethodology" aria-labelledby="studyMethodTitle" tabindex="-1"><div class="panel-head"><h2 id="studyMethodTitle">How this is calculated</h2></div><div class="panel-content">'+sections+'</div></section>';
 return snapshot?'<details class="study-static-methodology"><summary>How this is calculated</summary>'+body+'</details>':body;
}

