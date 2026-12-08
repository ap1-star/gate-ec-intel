// Each bar counts original rows. A row can describe a source, a recruitment
// stage or a placement observation, so numeric values are never added here.
const views={
 placements:{title:'Placement evidence',axes:[['sourceType','Document type'],['season','Season']]},
 companies:{title:'Company observations',axes:[['sourceKind','Source type'],['season','Season']]},
 'gate-reports':{title:'Examination reports',axes:[['year','Year'],['paper','Paper']]},
 'psu-evidence':{title:'Historical PSU records',axes:[['metric','Cutoff measure'],['year','Year']]},
 'bits-offers':{title:'Reported BITS offers',axes:[['metric','Entry measure'],['year','Year']]},
 'career-sources':{title:'Source documents',axes:[['sourceDataset','Collection'],['kind','Document type']]}
};
export function breakdownAxis(route,requested){
 const axes=views[route]?.axes||[];
 return axes.some(([key])=>key===requested)?requested:axes[0]?.[0];
}
const label=value=>value.replaceAll('_',' ');
export function evidenceBreakdown({route,axis,rows,selected,expanded,escape:E}){
 const {title,axes}=views[route],counts=new Map();
 let missing=0;
 for(const row of rows){
  const value=String((axis==='season'?row.season??row.year:row[axis])??'');
  if(value.trim())counts.set(value,(counts.get(value)||0)+1);
  else missing++;
 }
 const sorted=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],undefined,{numeric:true}));
 const visible=expanded?sorted:sorted.filter(([value],i)=>i<5||value===selected);
 const max=sorted[0]?.[1]||1;
 const count=value=>value.toLocaleString('en');
 const unit=route==='career-sources'?'document':'record';
 const quantity=n=>count(n)+' '+unit+(n===1?'':'s');
 const choices=axes.map(([key,name])=>'<button type="button" data-atlas-action="group-axis" data-axis="'+key+'" aria-pressed="'+(key===axis)+'">'+name+'</button>').join('');
 const bars=visible.map(([value,n])=>'<button class="atlas-group-row" type="button" data-atlas-action="group-value" data-value="'+E(value)+'" aria-pressed="'+(selected===value)+'" aria-label="'+E(label(value)+', '+quantity(n))+'"><span>'+E(label(value))+'</span><i aria-hidden="true"><b style="width:'+(100*n/max)+'%"></b></i><strong>'+count(n)+'</strong></button>').join('');
 const more=sorted.length>5?'<button type="button" class="text-link" data-atlas-action="group-more" aria-expanded="'+Boolean(expanded)+'">'+(expanded?'Show fewer groups':'Show all '+count(sorted.length)+' groups')+'</button>':'';
 const clear=selected!=='all'?'<button type="button" class="text-link" data-atlas-action="group-clear">Clear '+E(axes.find(([key])=>axis===key)[1].toLowerCase())+'</button>':'';
 const foot=missing?quantity(missing)+' without a recorded '+axes.find(([key])=>axis===key)[1].toLowerCase()+'.':'';
 return '<section class="atlas-breakdown" aria-label="'+title+' breakdown"><div class="atlas-group-header"><div><h2>'+title+'</h2><p>Select a bar to filter the records below.</p></div><div class="atlas-breakdown-axes" role="group" aria-label="Group evidence by">'+choices+'</div></div><div class="atlas-group-rows">'+(bars||'<p>No groups with a recorded value match these filters.</p>')+'</div><div class="atlas-group-footer"><span role="status">'+quantity(selected==='all'?rows.length:counts.get(selected)||0)+(selected==='all'?' in scope':' · '+E(label(selected)))+'</span>'+clear+more+(foot?'<small>'+E(foot)+'</small>':'')+'</div></section>';
}
