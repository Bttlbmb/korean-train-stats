// The all-trains page (js/trains.js), a station page (js/station.js), and the all-stations page (js/stations.js) arrive built with every row in their table. This shows the controls and makes the table filterable and sortable.
// Station pages have a Going to select and a train-number search. Station directories search by name, and journeys filter by departure or arrival hour.
// A row's data-type can list several types (a station is served by more than one).
// URL keys: types/from/calls/to/sort plus number for train tables, dep/arr (a departure or arrival hour, 0-23) for a journey page, or q for the station directory. Controls may be absent on a shared consumer.
// replaceState avoids a history entry per edit; a shared URL or Back from a train restores the current choices, including language switches.
import {stationSearchKey,trainNumberFilter,journeyTrainHref} from './utils.js';
const ko=document.documentElement.lang==='ko';
const form=document.querySelector('#trains-filters');
if(form){
 const $=s=>document.querySelector(s),status=$('#trains-status'),count=$('#trains-count'),reset=$('#trains-reset'),none=$('#trains-empty'),body=$('#trains-rows'),
  from=$('#trains-from'),to=$('#trains-to'),calls=$('#trains-calls'),q=$('#stations-q'),number=$('#trains-number'),depHour=$('#trains-dep'),arrHour=$('#trains-arr'),bars=[...document.querySelectorAll('.hour-col[data-hour]')],sortSelect=$('#trains-sort'),heads=[...document.querySelectorAll('.trains-table th[data-key]')],boxes=[...form.querySelectorAll('input[type=checkbox]')],
  clearNumber=$('#trains-clear-number'),journey=$('#trains-journey'),journeys=new Map([...(to?.options||[])].map(o=>[o.value,o.dataset.journey])),rows=[...body.children],format=n=>n.toLocaleString(ko?'ko-KR':'en'),stationLabels=new Map([from,to,calls].flatMap(select=>[...(select?.options||[])]).map(o=>[o.value,o.textContent])),value=select=>select?.value||'',hourOf=minutes=>minutes===''?null:Math.floor(minutes%1440/60);
 rows.forEach((row,i)=>row._i=i);
 let key='',dir='ascending',all=false;
 // A table whose body sets data-cap shows that many trains until the reader asks for all of them. The other rows stay in the page, and filters and sorting work on every row.
 const cap=+body.dataset.cap||0,more=cap?document.createElement('button'):null;
 if(more){more.type='button';more.className='trains-more';more.hidden=true;more.setAttribute('aria-controls','trains-rows');body.closest('table').after(more);
  more.addEventListener('click',()=>{all=true;limit();rows.filter(r=>!r.hidden)[cap]?.querySelector('a')?.focus();});}
 function limit(){
  if(!cap)return;
  let seen=0;for(const row of rows)row.classList.toggle('over',!all&&!row.hidden&&++seen>cap);
  const n=rows.filter(r=>!r.hidden).length;more.hidden=all||n<=cap;more.textContent=(body.dataset.more||(ko?'전체 {n}편 보기':'Show all {n} trains')).replace('{n}',format(n));
 }
 const ticked=()=>new Set(boxes.filter(b=>b.checked).map(b=>b.value));
 const types=row=>row.dataset.type.split(' '),words=()=>q?stationSearchKey(q.value):'';
 // A row's data-from and data-to hold one station name, or several joined by | (a station page's Going to: every station the train calls at later).
 const names=(row,key)=>row.dataset[key].split('|');
 const stationMenus=Object.entries({from,to,calls}).filter(([,select])=>select);
 const matches=(row,skip='')=>stationMenus.every(([key,select])=>key===skip||!select.value||names(row,key).includes(select.value));
 function options(){
  const on=ticked(),label=name=>stationLabels.get(name)||name;
  for(const [key,select] of stationMenus){
   // Keep the chosen station available even when the other filters leave no matches.
   const current=select.value,found=new Set(current?[current]:[]);
   for(const row of rows)if((!boxes.length||types(row).some(type=>on.has(type)))&&matches(row,key)){
    for(const name of names(row,key))if(name)found.add(name);
   }
   select.replaceChildren(new Option(select.options[0].textContent,''),...[...found].sort((a,b)=>label(a).localeCompare(label(b),ko?'ko':undefined)).map(s=>new Option(label(s),s)));
   select.value=current;
  }
 }
 function apply(){
  const on=ticked(),word=words(),train=number?trainNumberFilter(number,ko):'',dep=value(depHour),arr=value(arrHour);
  const typeCounts=new Map(boxes.map(box=>[box.value,new Set()]));
  let n=0;
  for(const row of rows){
   let ok=matches(row)&&(!word||row.dataset.search.includes(word))&&(train===''||row.dataset.num===train)
    &&(!dep||hourOf(row.dataset.dep)===+dep)&&(!arr||hourOf(row.dataset.arr)===+arr);
   if(ok&&boxes.length){
    const groups=types(row);
    // Count eligible trains once per type, even when a station lists several calls by one train.
    for(const type of groups)typeCounts.get(type)?.add(row.dataset.trainId||row);
    ok=groups.some(type=>on.has(type));
   }
   row.hidden=!ok;
   if(ok)n++;
  }
  for(const box of boxes)box.closest('label').querySelector('span').textContent=format(typeCounts.get(box.value).size);
  const summary=(count.dataset.text||(ko?'전체 {total}편 중 {n}편':'{n} of {total} trains')).replace('{n}',format(n)).replace('{total}',format(rows.length));
  count.textContent=clearNumber&&train?`${ko?`열차 ${train}번`:`Train ${train}`} · ${summary}`:summary;
  if(clearNumber)clearNumber.hidden=!number.value.trim();
  none.hidden=n>0||train===null;limit();
  // A station page links to the journey page from the station to the one chosen, when there is one.
  if(journey){const page=journeys.get(value(to));journey.hidden=!page;if(page){journey.href=journeyTrainHref(page,train);journey.textContent=journey.dataset.text.replace('{to}',stationLabels.get(value(to)));}}
 }
 // A missing share or time sorts last in either direction.
 function sort(){
  // An onward destination uses boarding times. The station's own name is the Ends here option.
  const departures=!!body.dataset.station&&!!value(to)&&value(to)!==body.dataset.station;
  const sortKey=departures&&(!key||key==='arr')?'dep':key;
  body.toggleAttribute('data-departures',departures);
  const sign=dir==='ascending'?1:-1;
  rows.sort((x,y)=>{
   if(!sortKey)return x._i-y._i;
   const a=x.dataset[sortKey],b=y.dataset[sortKey];
   if(a===''||b==='')return Number(a==='')-Number(b==='')||x._i-y._i;
   if(sortKey==='route')return sign*(ko?a.localeCompare(b,'ko'):a.localeCompare(b))||x._i-y._i;
   return sign*(a-b)||x._i-y._i;
  });
  body.append(...rows);limit();
  heads.forEach(h=>h.dataset.key===key?h.setAttribute('aria-sort',dir):h.removeAttribute('aria-sort'));
  sortSelect.value=key?`${key}:${dir}`:'';
 }
 // Show Reset and mark a chosen station whenever the table differs from its first state, and keep the address in step.
 function sync(){
  const unticked=boxes.some(b=>!b.checked);
  reset.hidden=!(unticked||value(from)||value(to)||value(calls)||words()||(!clearNumber&&number?.value.trim())||value(depHour)||value(arrHour)||key);
  from?.classList.toggle('on',!!value(from));to?.classList.toggle('on',!!value(to));calls?.classList.toggle('on',!!value(calls));q?.classList.toggle('on',!!words());
  number?.classList.toggle('on',!!number.value.trim());depHour?.classList.toggle('on',!!value(depHour));arrHour?.classList.toggle('on',!!value(arrHour));
  bars.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hour===value(depHour))));
  const query=new URLSearchParams();
  if(unticked)query.set('types',boxes.filter(b=>b.checked).map(b=>b.value).join(','));
  if(value(from))query.set('from',value(from));
  if(value(to))query.set('to',value(to));
  if(value(calls))query.set('calls',value(calls));
  if(words())query.set('q',q.value.trim());
  if(number?.value.trim())query.set('number',number.value.trim());
  if(value(depHour))query.set('dep',value(depHour));
  if(value(arrHour))query.set('arr',value(arrHour));
  if(key)query.set('sort',`${key}_${dir==='ascending'?'asc':'desc'}`);
  const text=query.toString().replace(/%2C/g,',');
  history.replaceState(history.state,'',location.pathname+(text?`?${text}`:'')+location.hash);
  const languageSwitch=document.querySelector('.language-switch');
  if(languageSwitch){const address=new URL(languageSwitch.href);address.search=location.search;languageSwitch.href=address.href;}
 }
 // A bar of the journey page's hour chart picks its departure hour, and picking it again clears it. The table is below the chart, so bring it into view when it is off screen.
 bars.forEach(b=>b.addEventListener('click',()=>{
  if(!depHour)return;
  depHour.value=depHour.value===b.dataset.hour?'':b.dataset.hour;
  options();apply();sync();
  const top=count.getBoundingClientRect().top;
  if(depHour.value&&(top<0||top>innerHeight-80))count.scrollIntoView({block:'center',behavior:'smooth'});
 }));
 form.addEventListener('submit',event=>event.preventDefault());
 form.addEventListener('input',event=>{
  if(event.target===sortSelect){[key,dir]=sortSelect.value?sortSelect.value.split(':'):['','ascending'];sort();}
  else{
   if(boxes.includes(event.target)||stationMenus.some(([,select])=>select===event.target))options();
   apply();
   if(body.dataset.station&&event.target===to)sort();
  }
  sync();
 });
 heads.forEach(h=>h.querySelector('button').addEventListener('click',()=>{
  const k=h.dataset.key;
  if(key===k)dir=dir==='ascending'?'descending':'ascending';else{key=k;dir=h.dataset.first||(k==='share'?'descending':'ascending');}
  sort();sync();
 }));
 reset.addEventListener('click',()=>{
  boxes.forEach(b=>b.checked=true);if(from)from.value='';if(to)to.value='';if(calls)calls.value='';if(q)q.value='';if(number)number.value='';if(depHour)depHour.value='';if(arrHour)arrHour.value='';key='';all=false;dir='ascending';
  options();apply();sort();sync();
 });
 clearNumber?.addEventListener('click',()=>{
  number.value='';apply();sync();number.focus();
 });
 // Restore the choices in the address; an unknown value is ignored.
 const query=new URLSearchParams(location.search),wanted=query.get('types')?.split(',').filter(t=>boxes.some(b=>b.value===t));
 if(wanted?.length||query.get('types')==='')boxes.forEach(b=>b.checked=wanted.includes(b.value));
 for(const [key,select] of stationMenus){
  const station=query.get(key);
  if(station&&rows.some(row=>names(row,key).includes(station)))select.value=station;
 }
 if(q)q.value=query.get('q')||'';
 if(number)number.value=query.get('number')||'';
 // An hour that is not an option leaves the select empty.
 if(depHour)depHour.value=query.get('dep')||'';if(arrHour)arrHour.value=query.get('arr')||'';
 const [k,d]=(query.get('sort')||'').split('_');
 if(heads.some(h=>h.dataset.key===k)&&(d==='asc'||d==='desc')){key=k;dir=d==='asc'?'ascending':'descending';}
 options();
 apply();sort();sync();
 form.hidden=false;status.hidden=false;
}
