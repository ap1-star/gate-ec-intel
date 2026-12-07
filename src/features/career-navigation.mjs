// The two admissions collections share a candidate and year, but have different
// programme identifiers, eligibility filters, and types of historical reference.
export function comparisonParams({metric,year,category,score,scoreBasis,rank}){
 const params=new URLSearchParams({year,category});
 if(metric==='air'||(score===''&&rank&&metric!=='gate_score')){
  params.set('metric','air');
  if(rank)params.set('rank',rank);
 }else if(score!==''&&score!=null){
  params.set('metric','gate_score');
  params.set('score',score);
  params.set('scoreBasis',scoreBasis);
  if(rank&&scoreBasis==='model_approximation')params.set('rank',rank);
 }
 return params;
}

export function careerNavigation(bridge,active,{programmeContext}={}){
 const E=bridge.C.escape;
 const steps=[['rank','01','Estimate rank','Marks → model AIR'],['opportunities','02','Find programmes','Score → combined atlas'],['placements','03','Compare outcomes','Placements → company evidence'],['recruitment','04','Explore careers','Exams → exact post rules']];
 const current=active==='psu'?'recruitment':['admissions','institutes'].includes(active)?'opportunities':active;
 const context=bridge.params?.()||new URLSearchParams(),query=new URLSearchParams();
 for(const key of ['metric','score','rank','scoreBasis','year','category','marks','toughness','scenarioB','scenarioC'])if(context.has(key)&&context.get(key).length<100)query.set(key,context.get(key));
 const suffix=query.size?'?'+query.toString():'';
 return '<nav class="career-journey" aria-label="Admissions and career workflow">'+steps.map(([route,n,label,detail])=>{
  let targetSuffix=suffix;
  if(route==='opportunities'&&programmeContext!==undefined){
   const search=new URLSearchParams(programmeContext||{});
   targetSuffix=search.size?'?'+search.toString():'';
  }
  return '<a href="#'+route+E(targetSuffix)+'" data-career-step="'+route+'" '+(route===current?'aria-current="page"':'')+'><span class="career-journey-index">'+n+'</span><span><strong>'+E(label)+'</strong><small>'+E(detail)+'</small></span><span class="career-journey-arrow" aria-hidden="true">↗</span></a>';
 }).join('')+'</nav>';
}
