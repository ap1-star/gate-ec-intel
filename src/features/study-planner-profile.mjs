import {studyNumber, studyPercent} from '../domains/study-presentation.mjs';

export function subjectProfileHtml(model, {subject, year} = {}, escape) {
  const row = model.coreRows.find(item => item.subject === subject) ?? model.coreRows[0];
  if (!row?.annual.length) return '';
  const selected = row.annual.find(item => item.year === year) ?? row.annual.at(-1);
  const marks = model.basis === 'marks';
  const unit = marks ? 'marks' : 'questions';
  const unitValue = item => marks ? item.marks : item.questionCount;
  // Keep a shared vertical scale when comparing different core subjects.
  const max = Math.max(1, ...model.coreRows.flatMap(core => core.annual.map(unitValue)));
  const options = model.coreRows.map(item => '<option' + (item.subject === row.subject ? ' selected' : '') +
    '>' + escape(item.subject) + '</option>').join('');
  const bars = row.annual.map(item => {
    const value = unitValue(item);
    return '<button type="button" class="study-year-bar" data-study-profile-year="' + item.year + '" aria-pressed="' +
      (item === selected) + '" aria-label="' + escape(item.year + ', ' + studyNumber(value) + ' ' + unit) + '">' +
      '<span class="study-year-well" aria-hidden="true"><span style="--column-size:' + (value / max) +
      '"><b>' + studyNumber(value) + '</b></span></span><small>' + item.year + '</small></button>';
  }).join('');
  const context = new URLSearchParams({prep:'1', subject:row.subject, paperYear:String(selected.year)});
  const practice = selected.questionCount > 0 ? '<a class="button" href="#questions?' + escape(context.toString()) + '">Open ' +
    studyNumber(selected.questionCount) + (selected.questionCount === 1 ? ' question' : ' questions') + '</a>' : '';
  return '<section class="study-subject-profile" aria-labelledby="studyProfileTitle"><div class="study-profile-head">' +
    '<div><h2 id="studyProfileTitle">How did this subject change by year?</h2><p>Select a year to inspect its questions.</p></div>' +
    '<label>Core subject<select id="studyProfileSubject" data-study-profile-subject>' + options + '</select></label></div>' +
    '<div class="study-profile-body"><div class="study-profile-readout" role="status"><span>' + escape(row.subject) + ' · ' + selected.year +
    '</span><strong>' + studyNumber(unitValue(selected)) + '<small> ' + unit + '</small></strong><p>' +
    studyPercent(selected.share) + ' of the ' + studyNumber(marks ? selected.totalMarks : selected.totalQuestions) + ' recorded ' + unit +
    ' that year.</p>' + practice + '</div><div class="study-profile-years" role="group" aria-label="' + escape(row.subject + ' by year') +
    '">' + bars + '</div></div></section>';
}
