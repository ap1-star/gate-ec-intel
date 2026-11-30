/* One route catalogue; backend access is enforced separately from navigation. */
window.TerminalRoutes=(()=>{
 const entry=(id,label,icon,routes=[id],access='public')=>({id,label,icon,routes,status:'available',access});
 const section=(id,label,icon,landing,items)=>({id,label,icon,landing,items});
 const groups=[
  section('home','Home','layout-dashboard','home',[
   entry('home','Home','layout-dashboard'),
   entry('dashboard','Account & Profile','layout-dashboard',['dashboard','profile'],'authenticated'),
   entry('forum','Discussion Forum','rows-3'),
   entry('settings','Settings','sliders-horizontal')
  ]),
  section('prepare','Prepare','rows-3','planner',[
   entry('planner','Study Planner','rows-3'),
   entry('study-plan','Study Schedule','rows-3',['study-plan'],'authenticated'),
   entry('questions','PYQ Intelligence','network',['questions','topics']),
   entry('mocks','Mock Analytics','chart-no-axes-combined',['mocks'],'authenticated'),
   entry('reminders','Reminders','circle-alert',['reminders'],'authenticated')
  ]),
  section('research','Research','flask-conical','lab',[
   entry('lab','Research Lab','flask-conical',['lab','distributions','inference','responses']),
   entry('monitor','Research Overview','layout-dashboard'),
   entry('explorer','Research Explorer','activity',['explorer','difficulty']),
   entry('subjects','Subject Analytics','chart-no-axes-combined',['subjects','compare']),
   entry('scenarios','Scenario Lab','sliders-horizontal'),
   entry('audit','Data Integrity','database',['audit','evidence','reports'])
  ]),
  section('admissions','Admissions','database','admissions',[
   entry('admissions','Admissions Explorer','file-text',['admissions','institutes']),
   entry('rank','Rank Intelligence','chart-no-axes-combined'),
   entry('opportunities','Programme Atlas','database',['opportunities','placements','companies','gate-reports','psu-evidence','bits-offers','career-sources'])
  ]),
  section('careers','Careers','network','recruitment',[
   entry('recruitment','Technical Careers','activity',['recruitment','technical-exams','recruiters','recruitment-detail']),
   entry('psu','Historical PSU Cutoffs','file-text'),
   entry('recruitment-preferences','Career Preferences','sliders-horizontal',['recruitment-preferences'],'authenticated'),
   entry('recruitment-saved','Saved Opportunities','file-text',['recruitment-saved'],'authenticated'),
   entry('recruitment-notifications','Career Notifications','circle-alert',['recruitment-notifications'],'authenticated')
  ])
 ];
 const restricted=[entry('admin','Owner Analytics','activity',['admin'],'owner')];
 const working=groups.flatMap(g=>g.items),future=[];
 const aliases={'predictor':'rank','rank-predictor':'rank','psu-cutoffs':'psu','alerts':'reminders','pyqs':'questions','pyq-bank':'questions','admin/metrics':'admin','dashboard/settings':'profile'};
 const canonicalId=id=>Object.hasOwn(aliases,id)?aliases[id]:id;
 const find=id=>[...working,...restricted].find(i=>i.routes.includes(canonicalId(id)))||null;
 const sectionFor=id=>groups.find(group=>group.items.some(item=>item.routes.includes(canonicalId(id))))||(restricted.some(item=>item.routes.includes(canonicalId(id)))?groups[0]:null);
 const resolve=id=>{const canonical=canonicalId(id),item=find(canonical);return {id:canonical,entry:item,status:item?'available':'not-found'};};
 const researchExports=new Set(['monitor','explorer','subjects','topics','questions','difficulty','compare','lab','distributions','inference','responses','scenarios','audit','reports']);
 const canExport=(route,responseReady)=>researchExports.has(canonicalId(route))&&(canonicalId(route)!=='responses'||responseReady===true);
 const visibleGroups=owner=>owner===true?groups.map(group=>group.id==='home'?{...group,items:[...group.items,...restricted]}:group):groups;
 const commandEntries=owner=>visibleGroups(owner).flatMap(g=>g.items);
 return Object.freeze({groups,working,future,restricted,aliases,canonicalId,find,sectionFor,resolve,canExport,visibleGroups,commandEntries});
})();
