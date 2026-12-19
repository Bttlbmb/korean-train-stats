import {esc,delay,date,range,delaysTitle,colorDelay,scaleLegend,markTip,tipText,hiddenTable,empty,pct0,backBtn,MIN_DAYS,stat,conflictingArrivals} from './utils.js';
import {korean,localeUtils,localizeTrain,arrivalDataNote} from './locale.js';
import {KOREA} from './korea.js';
import {trackPoints,trackCredit} from './track.js';
const percentile=(xs,p)=>{const a=xs.filter(v=>v!=null).sort((a,b)=>a-b);return a.length?a[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:null;};
// A stop is matched across timetable versions by its station and which visit it is, because a train can call at the same station twice (Hongseong, on the ITX-Maum loop).
const stopKeys=stops=>{const seen=new Map();return stops.map(s=>{const name=s.station_ko||s.station,n=seen.get(name)||0;seen.set(name,n+1);return `${name}#${n}`;});};
const clock=(time,offset)=>time?`${esc(time)}${offset?` (+${offset} day)`:''}`:'—';
const PITCH=5.5,PER_COLUMN=5,ARROW_STEP=12,MIN_DELAY=-2,GLYPH_HEIGHT=96,LON_SCALE=Math.cos(36.3*Math.PI/180);
const [WEST,EAST,SOUTH,NORTH]=[Math.min(...KOREA.map(p=>p[0])),Math.max(...KOREA.map(p=>p[0])),Math.min(...KOREA.map(p=>p[1])),Math.max(...KOREA.map(p=>p[1]))];
const SCALE=GLYPH_HEIGHT/(NORTH-SOUTH),GLYPH_WIDTH=((EAST-WEST)*LON_SCALE*SCALE).toFixed(1);
const project=(lon,lat)=>[((lon-WEST)*LON_SCALE*SCALE).toFixed(1),((NORTH-lat)*SCALE).toFixed(1)],outline=points=>points.map(p=>project(...p).join(' ')).join('L');
// The same map on a station page: South Korea as a grey shape with the station as a pin. It is left out when the station has no coordinates.
export function pinHTML(station){
 if(station?.latitude==null)return '';
 const [x,y]=project(station.longitude,station.latitude);
 return `<svg class="train-glyph" aria-hidden="true" focusable="false" width="${GLYPH_WIDTH}" height="${GLYPH_HEIGHT}" viewBox="0 0 ${GLYPH_WIDTH} ${GLYPH_HEIGHT}"><path class="glyph-land" d="M${outline(KOREA)}Z"/><circle class="glyph-ring" cx="${x}" cy="${y}" r="7"/><circle class="glyph-end" cx="${x}" cy="${y}" r="3.2"/></svg>`;
}
// Decoration beside the heading: South Korea as a grey shape with the route in ink. It is left out unless the station index has coordinates for every stop, so it never shows a partial route.
function glyphHTML(stops,stationIndex,locale){
 const known=new Map((stationIndex?.stations||[]).filter(s=>s.latitude!=null).map(s=>[s.id,s])),route=stops.map(s=>known.get(s.station_id)).filter(Boolean);
 if(route.length<stops.length)return '';
 const point=project,path=outline,width=GLYPH_WIDTH;
 // Missing track geometry leaves a straight line between the station coordinates.
 const line=route.flatMap((s,i)=>[...(i?trackPoints(route[i-1],s):[]),[s.longitude,s.latitude]]);
 const [x1,y1]=point(route[0].longitude,route[0].latitude),[x2,y2]=point(route.at(-1).longitude,route.at(-1).latitude);
 return `<figure class="train-map"><svg class="train-glyph" aria-hidden="true" focusable="false" width="${width}" height="${GLYPH_HEIGHT}" viewBox="0 0 ${width} ${GLYPH_HEIGHT}"><path class="glyph-land" d="M${path(KOREA)}Z"/><path class="glyph-route" d="M${path(line)}"/><circle class="glyph-end" cx="${x1}" cy="${y1}" r="2.6"/><circle class="glyph-end" cx="${x2}" cy="${y2}" r="2.6"/></svg><figcaption>${trackCredit(locale)}</figcaption></figure>`;
}
// One dot per recorded day, placed at its delay in whole minutes. Days with the same delay stack in a small grid centered on that minute; on a narrow track packRailDots in app.js lays the dots out again so stacks do not overlap.
// Reports beyond the late limit use outward arrows. Reports clipped at the early limit use hollow dots.
function dotsHTML(values,x,dates,max,tip){
 const slots=new Map(),out=[];
 values.forEach((v,n)=>{
  const d=dates[n],report={v,d};
  if(v>max)out.push(report);
  else{const k=Math.max(MIN_DELAY,Math.round(v));slots.set(k,[...(slots.get(k)||[]),report]);}
 });
 const beyond=out.map(({v,d},j)=>{
  const column=Math.floor(j/PER_COLUMN),inColumn=Math.min(out.length-column*PER_COLUMN,PER_COLUMN);
  return `<i class="rail-dot late out" data-date="${d}" style="left:calc(100% - ${column*ARROW_STEP}px);top:calc(50% + ${((j%PER_COLUMN)-(inColumn-1)/2)*PITCH}px)" ${tip(v,d)}></i>`;
 }).join('');
 return beyond+[...slots].map(([k,list])=>{
  const columns=Math.ceil(list.length/PER_COLUMN);
  return list.map(({v,d},j)=>{
   const column=Math.floor(j/PER_COLUMN),inColumn=Math.min(list.length-column*PER_COLUMN,PER_COLUMN),early=v<MIN_DELAY;
   const color=early?' early':v>5?' late':'';
   return `<i class="rail-dot${color}" data-date="${d}" style="left:calc(${x(k)}% + ${(column-(columns-1)/2)*PITCH}px);top:calc(50% + ${((j%PER_COLUMN)-(inColumn-1)/2)*PITCH}px)"${early?` ${tip(v,d)}`:''}></i>`;
  }).join('');
 }).join('');
}
// What a search result shows for this page. A train with no run in the past month has an empty page, which is not worth indexing, so it gets null.
export function pageInfo(train,locale='en'){
 const ko=korean(locale),w=train?.windows?.month;if(!train||!w?.runs)return null;
 const stops=train.timetables?.at(-1)?.stops||[],t=ko?localizeTrain({...train,origin_ko:stops[0]?.station_ko,destination_ko:stops.at(-1)?.station_ko}):train,name=`${t.type} ${t.number}`,window=localeUtils(locale).windowPhrase(w.from,w.to,w.days),hm=(time,offset)=>time?`${time}${offset?`+${offset}`:''}`:null,
  depart=hm(stops[0]?.departure,stops[0]?.departure_day_offset),arrive=hm(stops.at(-1)?.arrival,stops.at(-1)?.arrival_day_offset),times=depart&&arrive?`${depart} → ${arrive}`:'';
 if(ko)return {title:`${name} ${t.origin} → ${t.destination} 도착 지연 · Korean Train Stats`,
  description:`${name}${times?`(${times})`:''}: ${w.share_punctual==null?`${window} 역별 도착 지연 기록.`:`${window} 도착 기록의 ${pct0(w.share_punctual)}가 5분 이내에 도착했습니다.`} 정차역별·날짜별 도착 지연을 확인하세요.`,crumbs:[{name:'전체 열차',to:'trains/'},{name}]};
 return {title:delaysTitle(`${name} ${train.origin} → ${train.destination}`,false),
  description:`${name}${times?`, ${times}`:''}: ${w.share_punctual==null?'reported arrival delays':`${pct0(w.share_punctual)} of stops were within 5 min of schedule`} over ${window}. Punctuality and delay at every stop.`,crumbs:[{name:'All trains',to:'trains/'},{name}]};
}
export function renderTrain(train,allDays=[],stationIndex=null,locale='en',hasStation=()=>false){
 const ko=korean(locale),{date,range,span,delay,minutes,scaleLegend,backBtn,metaLine}=localeUtils(locale);
 // A stop name leads to its station page when there is one. The link looks like the text around it.
 const stopName=s=>hasStation(s.station_id)?`<a class="plain-link" href="${ko?'ko/':''}station/${encodeURIComponent(s.station_id)}/">${esc(s.station)}</a>`:esc(s.station);
 if(ko&&train){
  const stops=train.timetables.at(-1)?.stops||[];
  train={...localizeTrain({...train,origin_ko:stops[0]?.station_ko,destination_ko:stops.at(-1)?.station_ko}),timetables:train.timetables.map(t=>({...t,stops:t.stops.map(s=>({...s,station:s.station_ko||s.station}))}))};
 }
 const clockText=(time,offset)=>ko?(time?`${esc(time)}${offset?` (+${offset}일)`:''}`:'—'):clock(time,offset);
 const back=ko?'<a class="back-link" href="ko/">‹ 처음으로</a>':'<a class="back-link" href="./">‹ Back</a>';
 if(!train)return back+empty(ko?'이 열차의 운행 기록이 없습니다.':'No runs recorded for this train.',ko?'<p><a href="ko/">열차 도착 기록 보기</a></p>':`<p><a href="./">See yesterday’s trains</a></p>`);
 const w=train.windows.month,tmap=new Map(train.timetables.map(t=>[t.id,t])),current=train.timetables.at(-1),stops=current.stops,runs=train.runs.filter(r=>r.date>=w.from&&r.date<=w.to),ok=runs.filter(r=>r.status==='ok'),origin=stops[0],dest=stops.at(-1);
 const keyed=new Map(train.timetables.map(t=>[t.id,stopKeys(t.stops)])),getStops=r=>tmap.get(r.timetable)?.stops||[];
 // Rows follow the latest schedule; each historical value belongs to the matching station visit in that run's own timetable.
 const valuesFor=(r,key)=>{const s=getStops(r)[keyed.get(r.timetable)?.indexOf(key)];return s?.arrival!=null?r.delays?.[s.ordinal]??null:null;};
 const finalFor=r=>{const s=getStops(r).filter(s=>s.arrival!=null).at(-1);return s?r.delays?.[s.ordinal]??null:null;};
 const head=(stats='')=>`<div class="train-intro train-head"><div class="train-lead">${backBtn}<div><h1>${esc(train.type)} <span class="train-number">${train.number}</span><span class="h1-sep"> · </span><span class="route"><span class="nb">${esc(train.origin)}</span> <span class="nb">→ ${esc(train.destination)}</span></span></h1><p class="meta">${metaLine(`${clockText(origin.departure,origin.departure_day_offset)} → ${clockText(dest.arrival,dest.arrival_day_offset)} · ${ko?`총 ${stops.length}개 역`:`${stops.length} stops`}`,`${span(w.from,w.to,w.days)} · <span class="nb">${ko?`운행 기록 ${ok.length}건`:`${ok.length} ${ok.length===1?'run':'runs'}`}</span>`,ko?'%는 도착 기록 중 5분 이내에 도착한&nbsp;비율':'% = share of stops within 5&nbsp;min')}</p>${stats}</div></div>${glyphHTML(stops,stationIndex,locale)}</div>`;
 if(!ok.length)return head()+empty(ko?'이 기간의 운행 기록이 없습니다.':'No recorded runs in the past month.');
 const hasConflicts=train.timetables.some(t=>conflictingArrivals(t.stops,ok.filter(r=>r.timetable===t.id)).size>0);
 const finals=ok.map(finalFor).filter(v=>v!=null);
 const currentKeys=stopKeys(stops);
 const byStop=stops.map((s,i)=>{const key=currentKeys[i],pairs=ok.map(r=>[valuesFor(r,key),r.date]).filter(p=>p[0]!=null),values=pairs.map(p=>p[0]),dates=pairs.map(p=>p[1]),within=values.filter(v=>v<=5).length;return {...s,key,values,dates,within,share:values.length?within/values.length:null};});
 // Cap the adaptive axis at 30 minutes so every report in the strip's highest delay band gets an arrow on the stop chart.
 const all=byStop.flatMap(s=>s.values),max=Math.min(30,Math.max(15,Math.ceil((percentile(all,.97)||15)/5)*5)),x=v=>(Math.max(MIN_DELAY,v)-MIN_DELAY)/(max-MIN_DELAY)*100;
 const hasEarly=all.some(v=>v<MIN_DELAY),hasLate=all.some(v=>v>max);
 const earlyKey=hasEarly?`<span><i class="swatch rail-key early"></i>${ko?`${minutes(-MIN_DELAY)} 넘게 일찍 도착`:`More than ${minutes(-MIN_DELAY)} early`}</span>`:'';
 const lateKey=hasLate?`<span><svg class="rail-arrow-key" width="15" height="8" viewBox="0 0 15 8" aria-hidden="true"><circle cx="3" cy="4" r="2.25"/><path d="M3 4H12.2M9.4 1.4 12.2 4 9.4 6.6"/></svg>${ko?`${minutes(max)} 초과 지연`:`Later than ${minutes(max)}`}</span>`:'';
 // The typical delay when late means nothing for a train with no late arrival, so the line leaves it out.
 const late=w.typical_late_delay==null?'':ko?stat(minutes(w.typical_late_delay),'5분 넘게 늦은 도착의 지연 시간 중앙값'):stat(delay(w.typical_late_delay),'typical delay when late');
 // The longest delay of any recorded stop on any day; like the typical delay, it is left out for a train that was never more than 5 minutes late.
 const worst=Math.max(...ok.flatMap(r=>r.delays||[])),longest=worst>5?ko?stat(minutes(worst),'가장 긴 지연'):stat(delay(worst),'longest delay'):'';
 const finalReports=w.final_reported??finals.length;
 const finalShare=finalReports?(ko?`${finalReports}일 중 ${w.final_on_time}일`:`${w.final_on_time} of ${finalReports}`):'—';
 const stats=`<p class="meta train-stats">${stat(pct0(w.share_punctual),ko?'5분 이내 도착 비율':'stops within 5 min')}${stat(finalShare,ko?'종착역 도착이 5분 이내인 날':'days on time at the final stop')}${late}${longest}</p>`;
 // A short record has no share on the list pages, so the page says why its own figures stay.
 const short=ok.length<MIN_DAYS?`<p class="meta train-stats">${ko?`기록이 ${ok.length}일뿐이어서 열차·역 목록에는 비율을 표시하지 않습니다.`:`Only ${ok.length} recorded ${ok.length===1?'day':'days'}: too few to show a share in the train and station lists.`}</p>`:'';
 const timed=byStop.filter(s=>s.arrival!=null);
 // Times are the schedule: the arrival, or the departure at the origin, which has no arrival delay and so no dots. Every row shows its share within 5 minutes, or a dash when no arrival was reported.
 const rows=byStop.map((s,i)=>{const longest=Math.round(Math.max(0,...s.values)),first=s.arrival==null,time=s.arrival??s.departure,offset=first?s.departure_day_offset:s.arrival_day_offset,tip=ko?(first?`${s.departure} 출발 · 출발역은 도착 지연 집계에서 제외합니다`:s.values.length?`도착 기록 ${s.values.length}일 중 ${s.within}일은 지연이 5분 이내입니다${longest>max?` · 최대 지연 ${minutes(longest)}`:''}`:'이 기간에 확인된 도착 지연 정보가 없습니다'):first?`Departs ${s.departure}; the origin has no arrival delay`:s.values.length?`${s.within} of ${s.values.length} days within 5 min${longest>max?` · longest delay ${minutes(longest)}`:''}`:'No reported arrival in this window';
  const dotTip=(v,d)=>tipText(`${s.station} · ${date(d,true)}`,v<0?(ko?`${minutes(-v)} 일찍 도착`:`${minutes(-v)} early`):delay(v));
  return `<div class="rail-row" ${markTip(s.station,tip)}><span class="rail-time">${time?`${esc(time)}${offset?`<sup>+${offset}</sup>`:''}`:'—'}</span><span class="rail-stop"><svg class="rail-node" viewBox="0 0 14 32" aria-hidden="true"><path d="M7 ${i?0:16}V${i<byStop.length-1?32:16}"/><circle cx="7" cy="16" r="5"/></svg>${stopName(s)}</span><span class="rail-track${first?' rail-origin':''}"><i class="rail-limit" style="left:${x(5.5)}%"></i><i class="rail-zero" style="left:${x(0)}%"></i>${i===0?`<span class="rail-label rail-label-zero" style="left:${x(0)}%">0</span><span class="rail-label" style="left:${x(5.5)}%">5<span class="rail-unit">${ko?'분':' min'}</span></span>`:''}${dotsHTML(s.values,x,s.dates,max,dotTip)}</span><span class="rail-share">${first?(i===0?`<span class="rail-share-label">${ko?'5분 이내':'within 5 min'}</span>`:''):!s.values.length?'—':pct0(s.share)}</span></div>`;}).join('');
 const changes=train.changes.map(c=>c.date),changed=changes.some(c=>c>=w.from&&c<=w.to),runMap=new Map(runs.map(r=>[r.date,r])),completeSet=new Set(allDays.map(d=>d.date)),calendarDays=[];for(let d=new Date(w.from+'T12:00:00Z');d.toISOString().slice(0,10)<=w.to;d.setUTCDate(d.getUTCDate()+1))calendarDays.push(d.toISOString().slice(0,10));
 const days30=calendarDays.map(iso=>{const r=runMap.get(iso),final=r?finalFor(r):null,changedDay=changes.includes(iso),label=ko?(!r?(completeSet.has(iso)?'운행 기록 없음':'미수집'):r.status==='unavailable'?'조회 불가':final==null?'종착역 도착 자료 없음':`종착역 도착 지연: ${delay(final)}`):!r?(completeSet.has(iso)?'No recorded run':'Not collected'):r.status==='unavailable'?'Unavailable':final==null?'Missing final-stop arrival value':`Final stop: ${delay(final)}`;return {iso,final,changedDay,r,label:label+(changedDay?(ko?' · 시간표 변경':' · Timetable changed'):'')};});
 // The cells are not tab stops: the strip is one, and the arrow keys step through the days (see bindDayStrip in app.js).
 const strip=days30.map(({iso,final,changedDay,r,label})=>`<span data-date="${iso}" class="day-cell ${final==null?(r?'hatch':'uncollected'):''} ${changedDay?'changed':''}" style="${final!=null?'background:'+colorDelay(final):''}" ${tipText(date(iso,true),label)}></span>`).join('');
 return `${head(stats+short)}<div class="chart-card rail-card"><div class="block-title"><h2>${ko?'정차역별 도착 지연':'Delay at every stop'}</h2><span class="meta">${ko?'지연 단위: 분 · 예정 시각(출발역은 출발 시각)':'Delay in minutes · scheduled times (departure at the first stop)'}</span></div>${hasConflicts?arrivalDataNote(locale):''}<div class="rail">${rows}</div><div class="legend"><span><i class="swatch rail-key"></i>${ko?'5분 이내':'Within 5 min'}</span><span><i class="swatch rail-key late"></i>${ko?'5분 초과 지연':'More than 5 min late'}</span>${earlyKey}${lateKey}<span>${ko?'점 하나는 하루의 기록입니다':'One dot per recorded day'}</span></div>${hiddenTable(ko?'날짜별·정차역별 도착 지연':'Reported delays by day and stop',[ko?'날짜':'Date',...timed.map(s=>s.station)],ok.map(r=>[r.date,...timed.map(s=>delay(valuesFor(r,s.key)))]))}<div class="block-title train-days-title"><h2>${ko?'날짜별 도착 지연':'Day by day'}</h2><span class="meta">${ko?`${esc(dest.station)} 도착 지연`:`Final-stop delay at ${esc(dest.station)}`}</span></div><div class="train-days"><div class="day-strip" tabindex="0" role="img" aria-label="${ko?`${esc(dest.station)} 도착 지연`:`Final-stop delay at ${esc(dest.station)}`}${ko?` · ${range(w.from,w.to)} · 방향키로 날짜를 이동합니다.`:` for each day, ${range(w.from,w.to)}. Arrow keys step through the days.`}">${strip}</div><p class="meta train-day-readout" aria-live="polite" hidden></p>${hiddenTable(ko?'날짜별 종착역 도착 지연':'Final-stop delay by day',ko?['날짜','종착역']:['Date','Final stop'],days30.map(d=>[d.iso,d.label]))}<div class="strip-dates meta"><span>${date(w.from)}</span><span>${date(w.to)}</span></div></div>${scaleLegend(`<span><i class="swatch hatch"></i>${ko?'자료 없음':'No data'}</span>`+(changed?`<span><i class="swatch tick"></i>${ko?'시간표 변경':'Timetable changed'}</span>`:''))}</div>`;
}
