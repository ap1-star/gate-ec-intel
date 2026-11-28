/* No network data or backend configuration is needed for the public first answer. */
(()=>{
 const key='gate-primary-view',root=document.documentElement;
 if(!location.hash||location.hash==='#'){
  let preference='planner';
  try{const saved=window.localStorage.getItem(key);if(saved==='planner'||saved==='lab')preference=saved;}catch{}
  try{history.replaceState(null,'','#'+preference);}catch{location.hash=preference;}
 }
 const startup=document.getElementById('startupState'),fallback=document.getElementById('startupFallback');
 const loading=document.getElementById('startupSkeleton'),error=document.getElementById('startupError');
 const retry=document.getElementById('retryStartup'),slow=document.getElementById('startupSlow');
 let finishCurrentLoad=null;
 const boot=window.TerminalBoot={ready:false,failed:false,complete,fail};
 document.addEventListener?.('click',event=>{
  if(!event.target?.closest?.('a.skip-link'))return;
  const target=document.getElementById(boot.ready?'mainContent':'startupFallback');
  if(!target)return;
  event.preventDefault();target.focus?.({preventScroll:true});target.scrollIntoView?.({block:'start',behavior:'auto'});
 },true);
 root.setAttribute('data-starting','true');
 if(startup){startup.hidden=false;startup.setAttribute('aria-busy','true');}
 // The computed HTML answer stays readable while interactive dependencies load.
 if(fallback)fallback.hidden=false;
 // This runs after HTML arrives. Render's initial response delay is outside app control.
 const slowTimer=setTimeout(()=>{if(!boot.ready&&!boot.failed&&slow)slow.hidden=false;},3000);
 if(retry)retry.addEventListener('click',()=>location.reload());
 function complete(){
  if(boot.ready||boot.failed)return;
  clearTimeout(slowTimer);finishCurrentLoad?.(false);
  boot.ready=true;root.removeAttribute('data-starting');
  document.querySelector?.('.skip-link')?.setAttribute('href','#mainContent');
  startup?.remove();fallback?.remove();
  window.removeEventListener('error',onError,true);
 }
 function fail(){
  if(boot.ready||boot.failed)return;
  boot.failed=true;root.setAttribute('data-starting','failed');
  clearTimeout(slowTimer);finishCurrentLoad?.(true);
  if(slow)slow.hidden=true;
  if(startup){startup.hidden=false;startup.classList.add('is-error');startup.setAttribute('aria-busy','false');startup.removeAttribute('role');}
  if(loading)loading.hidden=true;
  if(error)error.hidden=false;
  if(fallback)fallback.hidden=false;
  window.removeEventListener('error',onError,true);
 }
 function onError(event){
  // A missing image, stylesheet or preload must not discard a usable question dataset.
  const tag=String(event?.target?.tagName||'').toUpperCase();
  if(tag==='IMG'||tag==='LINK')return;
  if(!boot.ready)fail();
 }
 window.addEventListener('error',onError,true);
 const scripts=['ui-icons.js','foundation.js','research-data.js','difficulty-data.js','difficulty.js','difficulty-extras.js','topic-ledger.js','quality-data.js','terminal.js','quality.js','study.js','trading.js','atlas.js','workspace.js','v5-math.js','v5.js','interface.js','features.js'];
 function load(source){
  return new Promise((resolve,reject)=>{
   const script=document.createElement('script');let settled=false;
   const finish=(failed)=>{if(settled)return;settled=true;clearTimeout(timer);if(finishCurrentLoad===finish)finishCurrentLoad=null;script.onload=script.onerror=null;failed?reject(new Error('A required workspace file could not load.')):resolve();};
   const timer=setTimeout(()=>finish(true),45000);finishCurrentLoad=finish;
   script.src=new URL(source,document.baseURI).href;script.async=false;
   script.onload=()=>finish(boot.failed);script.onerror=()=>finish(true);
   document.body.appendChild(script);
  });
 }
 (async()=>{
  try{
   for(const source of scripts){
    if(boot.failed||boot.ready)return;
    await load(source);
    if(source==='research-data.js'&&!Array.isArray(window.RESEARCH?.questions))throw new Error('The question dataset is unavailable.');
   }
   complete();
  }catch{fail();}
 })();
})();
