import {indexJourneys,pairStats,resultHTML,journeysAt,journeyOptions,tableRow} from './journeys.js';
import {stationSearchKey,trainNumberFilter,journeyTrainHref,ROW_CAP} from './utils.js';
// The all-journeys page (js/journeys.js) arrives built with the busiest journeys in its table. This loads journeys/pairs.json, suggests stations with direct journeys, shows the panel for a chosen pair,
// and rebuilds the table with every journey of a chosen station (any number of trains). If the data cannot load, the page stays as the built list.
// The address holds from/to, catalogue sort, and the selected panel's number filter (?from=Seoul&to=Busan&number=1).
// Edits update the current entry. Opening a route from the catalogue adds an entry so Back can restore the list.
const ko=document.documentElement.lang==='ko',locale=ko?'ko':'en';
const form=document.querySelector('#journeys-filters');
if(form){
 // Preserve a requested search in the language link even if data never loads and start() cannot synchronize the controls.
 const languageSwitch=document.querySelector('.language-switch');
 if(languageSwitch){const address=new URL(languageSwitch.href);address.search=location.search;languageSwitch.href=address.href;}
 // start() installs controls and listeners. Serialize retries so only one successful initialization can run.
 let loading=false;
 async function load(){
  if(loading)return;
  loading=true;
  let notice=document.querySelector('#journeys-load-error');
  const retry=notice?.querySelector('button'),retrying=document.activeElement===retry;
  if(retry)retry.disabled=true;
  form.closest('#find').setAttribute('aria-busy','true');
  try{
   const response=await fetch(new URL('../journeys/pairs.json',import.meta.url));if(!response.ok)throw Error(response.status);
   const data=await response.json();
   start(data);
   notice?.remove();
   if(retrying)document.querySelector('#journeys-from-search').focus();
  }catch{
   // A failed request is not an empty route. Keep the built catalogue and URL; put the warning above the rankings.
   // URL station values may be arbitrary text, so insert the request with textContent, not HTML.
   if(!notice){notice=document.createElement('div');notice.id='journeys-load-error';notice.className='load-notice';notice.innerHTML=`<p role="status"></p><button type="button">${ko?'다시 시도':'Try again'}</button>`;form.closest('main').querySelector('.train-intro').after(notice);notice.querySelector('button').addEventListener('click',load);}
   const query=new URLSearchParams(location.search),from=query.get('from'),to=query.get('to');
   const requested=from&&to?`${from} → ${to}`:from||to||'';
   const hasCatalogue=document.querySelector('#journeys-rows').children.length>0;
   notice.querySelector('p').textContent=ko?`${requested?`${requested} 구간의 자료를`:'구간 자료를'} 불러오지 못했습니다.${hasCatalogue?' 페이지에 포함된 구간 목록을 표시합니다.':''}`:`Couldn’t load ${requested||'journey search'}.${hasCatalogue?' Showing the journey list included in this page.':''}`;
   notice.querySelector('button').disabled=false;
  }finally{loading=false;form.closest('#find').setAttribute('aria-busy','false');}
 }
 load();
}
function start(data){
 const $=s=>document.querySelector(s),status=$('#journeys-status'),count=$('#journeys-count'),reset=$('#journeys-reset'),none=$('#journeys-empty'),note=$('#journeys-note'),result=$('#journeys-result'),table=$('#journeys-table'),body=$('#journeys-rows'),
  from=$('#journeys-from'),to=$('#journeys-to'),sortSelect=$('#journeys-sort'),heads=[...document.querySelectorAll('#journeys-table th[data-key]')],built=[...body.children],format=n=>n.toLocaleString(ko?'ko-KR':'en');
 // rows are what the table shows now: the built journeys, or the rows made for a chosen station.
 let rows=built;
 built.forEach((row,i)=>row._i=i);
 let key='',dir='ascending',all=false,number='',trainsAll=false,currentSearch=location.search;
 const indexed=indexJourneys(data),{next,before,total}=journeyOptions(indexed),{stations,keys}=indexed,index=new Map(keys.map((key,i)=>[key,i])),any=from.options[0].textContent;
 const label=i=>{const [en,kr]=stations[i];return ko?kr:keys[i]===en?en:`${en} (${kr})`;};
 // Match a typed station only when its full name identifies one station across both languages.
 const exactNames=new Map();
 stations.forEach(([en,kr],i)=>{
  for(const name of new Set([en,kr,label(i)].map(stationSearchKey).filter(Boolean))){
   exactNames.set(name,exactNames.has(name)?null:i);
  }
 });
 const noDirect=(f,o)=>ko
  ?`${label(f)}에서 ${label(o)}까지 이 기간에 확인된 직통 열차가 없습니다.`
  :`No direct trains found from ${label(f)} to ${label(o)} in this period.`;
 function combobox(select){
  const field=select.closest('.trains-field'),input=document.createElement('input'),list=document.createElement('ul');
  input.type='text';input.id=`${select.id}-search`;input.className='station-input';input.placeholder=any;input.autocomplete='off';input.spellcheck=false;input.enterKeyHint='search';
  input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');input.setAttribute('aria-controls',`${select.id}-list`);
  list.id=`${select.id}-list`;list.className='station-list';list.setAttribute('role','listbox');list.hidden=true;
  field.querySelector('label').htmlFor=input.id;field.classList.add('combo');select.hidden=true;select.after(input,list);
  let active=-1,shown=[],unavailable=null;
  const chosen=()=>select.value?select.selectedOptions[0].textContent:'';
  const starts=(o,q)=>stationSearchKey(o.text).startsWith(q)||stationSearchKey(o.value).startsWith(q);
  function paint(){
   shown.forEach((option,i)=>{
    const li=list.children[i];li.classList.toggle('active',i===active);
    li.setAttribute('aria-selected',String(option.value===select.value));
   });
   if(active>=0)input.setAttribute('aria-activedescendant',`${list.id}-${active}`);
   else input.removeAttribute('aria-activedescendant');
   list.children[active]?.scrollIntoView({block:'nearest'});
  }
  function open(query){
   const q=stationSearchKey(query),all=[...select.options].slice(1).filter(o=>!o.dataset.unavailable)
    .map(o=>({value:o.value,text:o.textContent,key:[o.value,o.textContent,o.dataset.alt||''].map(stationSearchKey).join(' ')}));
   const exact=exactNames.get(q),other=index.get(select===from?to.value:from.value);
   unavailable=exact!=null&&other!=null&&!all.some(o=>o.value===keys[exact])?exact:null;
   shown=q?all.filter(o=>o.key.includes(q)).sort((a,b)=>starts(b,q)-starts(a,q)):all;
   active=unavailable==null?shown.findIndex(o=>o.value===select.value):-1;
   if(active<0&&unavailable==null&&q&&shown.length)active=0;
   const items=shown.map((o,i)=>{const li=document.createElement('li');li.id=`${list.id}-${i}`;li.setAttribute('role','option');li.textContent=o.text;li.dataset.value=o.value;return li;});
   if(unavailable!=null||!shown.length){
    const message=unavailable==null?(ko?'일치하는 역이 없습니다':'No station matches')
     :select===from?noDirect(unavailable,other):noDirect(other,unavailable);
    items.push(Object.assign(document.createElement('li'),{className:'none',textContent:message}));
   }
   list.replaceChildren(...items);
   list.hidden=false;input.setAttribute('aria-expanded','true');paint();
  }
  function close(){list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1;}
  function pick(value){
   if(value!==select.value)number='';
   options(select===from?value:from.value,select===to?value:to.value);
   close();changed();
  }
  function refresh(){input.value=chosen();input.classList.toggle('on',!!select.value);}
  input.addEventListener('focus',()=>{input.select();open('');});
  // Typing in the box is not a choice yet, so its input events stay out of the form's handler, which would reset the text.
  input.addEventListener('input',event=>{event.stopPropagation();open(input.value);});
  input.addEventListener('keydown',event=>{
   if(event.isComposing||event.keyCode===229)return;
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();if(list.hidden){open(input.value===chosen()?'':input.value);return;}
    if(shown.length){active=event.key==='ArrowDown'?Math.min(active+1,shown.length-1):Math.max(active-1,0);paint();}
   }else if(event.key==='Enter'){
    event.preventDefault();
    if(list.hidden)return;
    if(active>=0)pick(shown[active].value);
    else if(unavailable!=null)pick(keys[unavailable]);
   }
   else if(event.key==='Escape'){close();input.value=chosen();}
  });
  // The pointer keeps the focus in the box until the pick lands.
  list.addEventListener('mousedown',event=>event.preventDefault());
  list.addEventListener('click',event=>{const li=event.target.closest('li[data-value]');if(li)pick(li.dataset.value);});
  input.addEventListener('blur',()=>{
   close();
   if(!input.value.trim()&&select.value)pick('');
   else refresh();
  });
  return {refresh};
 }
 const boxes=[combobox(from),combobox(to)];

 const value=select=>select.value;
 const cap=+body.dataset.cap||0,more=document.createElement('button');
 more.type='button';more.className='trains-more';more.hidden=true;more.setAttribute('aria-controls','journeys-rows');table.after(more);
 more.addEventListener('click',()=>{all=true;limit();rows.filter(r=>!r.hidden)[cap]?.querySelector('a')?.focus();});
 function limit(){
  let seen=0;for(const row of rows)row.classList.toggle('over',!all&&!row.hidden&&++seen>cap);
  const n=rows.filter(r=>!r.hidden).length;// A chosen pair is answered by the panel, so the table's own Show all button stays away with the table.
  more.hidden=all||n<=cap||!!(value(from)&&value(to));more.textContent=body.dataset.more.replace('{n}',format(n-cap));
 }
 // Suggest stations with a direct journey and preserve a known selection even when the pair has none.
 function fill(select,list,current){
  const selected=index.get(current),unavailable=selected!=null&&!list.includes(selected);
  if(unavailable)list.push(selected);
  list.sort((a,b)=>ko?label(a).localeCompare(label(b),'ko'):label(a).localeCompare(label(b)));
  select.replaceChildren(new Option(any,''),...list.map(i=>{
   const option=new Option(label(i),keys[i]);
   option.dataset.alt=stations[i][ko?0:1];
   if(unavailable&&i===selected)option.dataset.unavailable='true';
   return option;
  }));
  select.value=selected==null?'':current;
 }
 function options(f=from.value,o=to.value){
  const a=index.get(f),b=index.get(o);
  fill(from,stations.map((_,i)=>i).filter(i=>next[i].size&&(b==null||next[i].has(b))),f);
  fill(to,stations.map((_,i)=>i).filter(i=>before[i].size&&(a==null||before[i].has(a))),o);
  boxes.forEach(box=>box.refresh());
 }
 function changed(){all=false;apply();sync();}
 function apply(){
  const f=value(from),o=value(to),pair=f&&o,some=!pair&&(f||o);
  // One station lists all its journeys, built here; none lists the busiest, as built; a chosen pair is answered by the panel alone, so the table and its count step aside, and Reset brings them back.
  if(!pair){
   if(some){body.innerHTML=journeysAt(indexed,index.get(f)??null,index.get(o)??null).map(r=>tableRow(r,locale)).join('');rows=[...body.children];rows.forEach((row,i)=>row._i=i);}
   else{built.forEach(row=>row.hidden=false);body.replaceChildren(...built);rows=built;}
  }
  const n=pair?0:rows.length;
  count.hidden=!!pair;count.textContent=some?count.dataset.some.replace('{n}',format(n)):count.dataset.text.replace('{n}',format(n)).replace('{total}',format(total));
  none.hidden=n>0||!!pair||(!some&&!built.length);table.style.display=n?'':'none';note.hidden=!!(f||o);
  if(pair){
   const a=index.get(f),b=index.get(o);
   if(next[a].has(b)){
    result.innerHTML=resultHTML(pairStats(indexed,a,b),stations[a],stations[b],locale);
    trainsAll=false;filterTrains();
   }else{
    const message=document.createElement('p');
    message.className='meta';message.setAttribute('role','status');message.textContent=noDirect(a,b);
    result.replaceChildren(message);number='';
   }
   result.hidden=false;
  }else{result.hidden=true;number='';}
  sort();
 }
 // Number search filters departures, not the route-wide figures or catalogue. Do not recompute the aggregate percentage here.
 // hidden means a nonmatch; over means a match beyond the current row cap. Reset the latter on each edit, not the former.
 function filterTrains(){
  const input=result.querySelector('#journeys-number');if(!input)return;
  input.value=number;input.classList.toggle('on',!!number.trim());
  const train=trainNumberFilter(input,ko),matches=[];
  for(const row of result.querySelectorAll('.rank-row')){row.hidden=train!==''&&row.dataset.num!==train;if(!row.hidden)matches.push(row);row.classList.remove('over');}
  matches.forEach((row,i)=>row.classList.toggle('over',!trainsAll&&i>=ROW_CAP));
  const total=result.querySelectorAll('.rank-row').length;
  const summary=ko?`전체 ${format(total)}편 중 ${format(matches.length)}편`:`${format(matches.length)} of ${format(total)} ${total===1?'train':'trains'}`;
  result.querySelector('#journeys-trains-count').textContent=train?`${ko?`열차 ${train}번`:`Train ${train}`} · ${summary}`:summary;
  result.querySelector('#journeys-clear-number').hidden=!number.trim();
  const page=result.querySelector('[data-journey]');
  if(page)page.href=journeyTrainHref(page.dataset.journey,train);
  result.querySelector('#journeys-trains-empty').hidden=matches.length>0||train===null;
  const button=result.querySelector('.trains-more');
  if(button){button.hidden=trainsAll||matches.length<=ROW_CAP;button.textContent=ko?`전체 ${format(matches.length)}편 보기`:`Show all ${format(matches.length)} trains`;}
 }
 function sort(){
  const sign=dir==='ascending'?1:-1;
  rows.sort((x,y)=>{
   if(!key)return x._i-y._i;
   const a=x.dataset[key],b=y.dataset[key];
   if(key==='route')return sign*(ko?a.localeCompare(b,'ko'):a.localeCompare(b))||x._i-y._i;
   // A journey without a share (a dash) always comes last.
   if(key==='share'&&(a===''||b===''))return (a===''?1:0)-(b===''?1:0)||x._i-y._i;
   return sign*(a-b)||x._i-y._i;
  });
  body.append(...rows);limit();
  heads.forEach(h=>h.dataset.key===key?h.setAttribute('aria-sort',dir):h.removeAttribute('aria-sort'));
  sortSelect.value=key?`${key}:${dir}`:'num:descending';
 }
 // Show Reset and mark a chosen station whenever the page differs from its first state, and keep the address in step.
 function sync(push=false){
  reset.hidden=!(value(from)||value(to)||key||number.trim());
  from.classList.toggle('on',!!value(from));to.classList.toggle('on',!!value(to));
  const query=new URLSearchParams();
  if(value(from))query.set('from',value(from));
  if(value(to))query.set('to',value(to));
  if(number.trim())query.set('number',number.trim());
  if(key)query.set('sort',`${key}_${dir==='ascending'?'asc':'desc'}`);
  const text=query.toString(),search=text?`?${text}`:'',url=location.pathname+search+location.hash;
  const state=history.state;
  if(push)history.pushState(state?.fromSite?{fromSite:true}:null,'',url);
  else history.replaceState(search===location.search?state:{...state,journeyList:null},'',url);
  currentSearch=search;
  const languageSwitch=document.querySelector('.language-switch');
  if(languageSwitch){const address=new URL(languageSwitch.href);address.search=location.search;languageSwitch.href=address.href;}
 }
 function showResult(){
  result.querySelector('.jr-heading')?.focus({preventScroll:true});
  result.scrollIntoView({block:'start'});
 }
 // Rebuild the controls from the entry's URL and restore the position in the list it opened from.
 function restore(){
  const saved=history.state?.journeyList;
  const query=new URLSearchParams(location.search),[k,d]=(query.get('sort')||'').split('_');
  key='';dir='ascending';
  if(heads.some(h=>h.dataset.key===k)&&(d==='asc'||d==='desc')){key=k;dir=d==='asc'?'ascending':'descending';}
  number=query.get('number')||'';
  all=!!saved?.all;
  options(query.get('from')||'',query.get('to')||'');apply();sync();
  if(saved)requestAnimationFrame(()=>{
   [...body.querySelectorAll('a')].find(link=>link.href===saved.href)?.focus({preventScroll:true});
   window.scrollTo({top:saved.top,behavior:'instant'});
  });
 }
// A long journey shows its first 40 trains; the button shows the rest and moves focus to the first new row.
 result.addEventListener('click',event=>{
  if(event.target.id==='journeys-clear-number'){
   number='';trainsAll=false;filterTrains();sync();result.querySelector('#journeys-number').focus();return;
  }
  const button=event.target.closest('.trains-more');if(!button)return;
  const hidden=[...result.querySelectorAll('.rank-row.over')];trainsAll=true;filterTrains();hidden[0]?.focus();
 });
 result.addEventListener('input',event=>{if(event.target.id!=='journeys-number')return;number=event.target.value;trainsAll=false;filterTrains();sync();});
 form.addEventListener('submit',event=>event.preventDefault());
 sortSelect.addEventListener('input',()=>{
  const [k,d]=sortSelect.value.split(':');
  [key,dir]=k==='num'&&d==='descending'?['','ascending']:[k,d];
  sort();sync();
 });
 heads.forEach(h=>h.querySelector('button').addEventListener('click',()=>{
  const k=h.dataset.key;
  if(key===k)dir=dir==='ascending'?'descending':'ascending';else{key=k;dir=h.dataset.first||(k==='share'?'descending':'ascending');}
  sort();sync();
 }));
 reset.addEventListener('click',()=>{number='';key='';dir='ascending';options('','');changed();});
 // Intercept only an ordinary same-page primary click. Keep real hrefs and native modifier/middle-click behavior for new tabs.
 document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=event.target.closest('a.rank-row, #journeys-rows a');if(!link)return;
  const url=new URL(link.href);if(url.origin!==location.origin||url.pathname!==location.pathname)return;
  event.preventDefault();
  history.replaceState({...history.state,journeyList:{all,top:window.scrollY,href:link.href}},'');
  number='';all=false;
  options(url.searchParams.get('from')||'',url.searchParams.get('to')||'');apply();sync(true);
  showResult();
 });
 window.addEventListener('popstate',()=>{
  if(location.search===currentSearch)return;
  restore();
  if(!result.hidden)showResult();
 });
 restore();
 form.hidden=false;status.hidden=false;
}
