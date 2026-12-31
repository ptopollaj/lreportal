'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{let e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=String(text);return e};
const list=v=>Array.isArray(v)?v:[];
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const num=(v,d=0)=>finite(v)?v.toLocaleString('sq-AL',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const count=(n,m)=>finite(n)&&finite(m)?num(n)+' / '+num(m):'—';
const val=v=>v==null||v===''?'—':String(v);
const fmt=new Intl.DateTimeFormat('sq-AL',{timeZone:'Europe/Tirane',dateStyle:'short',timeStyle:'short'});
const fmtUTC=new Intl.DateTimeFormat('sq-AL',{timeZone:'UTC',dateStyle:'short',timeStyle:'short'});
const date=(v,local=true)=>v&&Number.isFinite(Date.parse(v))?(local?fmt:fmtUTC).format(new Date(v))+(local?' · Shqipëri':' UTC'):'—';
const pretty=s=>val(s).replaceAll('_',' ');
const defs=[['GDACS','GDACS'],['USGS','USGS'],['EMSC','EMSC'],['GLOFAS','GloFAS'],['NASA_FIRMS','NASA FIRMS'],['CAMS','Copernicus CAMS']];
const colors={quake:'#e57b80',hydro:'#57a9df',fire:'#ffa64b',air:'#49c3a1'};
const selectLabel={PM2_5:'PM2.5',PM10:'PM10',NO2:'NO₂',SO2:'SO₂',CO:'CO',O3:'O₃'};
let data=null,map=null,layers={},loading=false,readError=false;
const src=k=>data?.sources?.[k]||{};
const statusClass=s=>['OK','API_OK','ALREADY_PROCESSED','NEW_CYCLE'].includes(s)?'good':s==='ERROR'||s==='MISSING'?'bad':'wait';
function kpi(label,value,sub){const c=el('div','kpi');c.append(el('div','label',label),el('strong','',value),el('div','sub',sub));return c}
function cards(id,entries){$(id).replaceChildren(...entries.map(v=>kpi(...v)))}
function table(id,heads,rows){
  const host=$(id);host.replaceChildren();
  if(!rows.length){host.append(el('p','empty','Nuk ka rreshta të disponueshëm në këtë snapshot.'));return}
  const wrap=el('div','table-scroll'),t=el('table'),h=el('thead'),body=el('tbody'),r=el('tr');
  heads.forEach(s=>{const th=el('th','',s);th.scope='col';r.append(th)});h.append(r);
  rows.forEach(cells=>{const tr=el('tr');cells.forEach(c=>tr.append(el('td',c?.highlight?'over':'',c?.highlight?c.text:val(c))));body.append(tr)});
  t.append(h,body);wrap.append(t);host.append(wrap);
}
function bars(id,items,threshold=null,unit='',digits=1){
  const host=$(id);host.replaceChildren();
  const valid=items.filter(e=>finite(e.value)&&e.value>=0);
  if(!valid.length){host.append(el('p','empty','Nuk ka vlera numerike të disponueshme.'));return}
  const maximum=Math.max(1,...valid.map(x=>x.value),finite(threshold)?threshold*1.1:0)*1.03;
  items.forEach(x=>{
    const row=el('div','bar-row'),track=el('div','bar-track'),fill=el('div',finite(threshold)&&x.value>threshold?'bar-fill over':'bar-fill');
    if(finite(x.value)&&x.value>=0){fill.style.width=(x.value/maximum*100)+'%';track.append(fill)}
    if(finite(threshold)){const marker=el('div','bar-limit');marker.style.left=threshold/maximum*100+'%';marker.title='Q2 = 100%';track.append(marker)}
    row.append(el('div','',pretty(x.name)),track,el('div','bar-value',finite(x.value)?num(x.value,digits)+(unit?' '+unit:''):'—'));host.append(row);
  });
}
function age(){
  if(!data)return;
  const t=Date.parse(data.generated_utc), delta=Date.now()-t;
  const label=$('snapshotAge'),notice=$('dataNotice');
  if(!Number.isFinite(t)||delta < -300000){label.textContent='Kontrolloni datën/orën';notice.textContent='Koha e snapshot-it nuk përputhet me orën e pajisjes. Kontrolloni datën.';notice.className='notice warn';return}
  const minutes=Math.max(0,Math.floor(delta/60000));
  label.textContent='Mosha: '+(minutes<60?minutes+' min':minutes<1440?Math.floor(minutes/60)+' h '+minutes%60+' min':Math.floor(minutes/1440)+' ditë');
  if(readError){notice.textContent='Përditësimi dështoi. Shfaqen të dhënat e fundit të lexuara, jo të dhëna LIVE.';notice.className='notice error'}
  else if(minutes>=60){notice.textContent='SNAPSHOT I VJETËRUAR · Nuk është gjendje në kohë reale. Kontrolloni burimet zyrtare për informacion të përditësuar.';notice.className='notice warn'}
  else {notice.textContent='Të dhënat e fundit të publikuara · Jo transmetim LIVE. Përditësimi varet nga publikimi i platformës lokale.';notice.className='notice'}
}
function overview(){
 const g=src('GDACS'),e=src('EMSC'),h=src('GLOFAS'),f=src('NASA_FIRMS'),a=src('CAMS');
 const max=list(a.points).filter(p=>finite(p.PM2_5)).sort((a,b)=>b.PM2_5-a.PM2_5)[0];
 const hydroSub=h.verified_at_export?'Stacione mbi Q2 · cikli '+val(h.forecast_reference_utc).slice(0,10):'Detaje të paverifikuara';
 cards('kpis',[
 ['BURIMET',count(data.sources_normalized,data.sources_configured),'Burime të normalizuara'],
 ['TËRMETET EMSC',num(e.albania_count),'Shqipëri · '+val(e.window_days)+' ditë'],
 ['HIDROLOGJIA',h.verified_at_export?count(h.stations_above_Q2,h.station_count):'—',hydroSub],
 ['ANOMALI TERMIKE',num(f.albania_approx),'NASA FIRMS · Shqipëri orientuese'],
 ['PM2.5 MAX',num(max?.PM2_5,1),max?pretty(max.city)+' · µg/m³':'Nuk ka vlerë'],
 ['GDACS AKTIVE',num(g.active_count),'Sipas snapshot-it të burimit']]);
 const host=$('overviewSources');host.replaceChildren();
 defs.forEach(([k,label])=>{let s=src(k),c=el('div','source');c.append(el('strong','',label),el('div','source-status '+statusClass(s.status),val(s.status)),el('div','source-time',date(s.checked_utc)));host.append(c)});
}
function quakes(){
 const u=src('USGS'),e=src('EMSC');
 cards('quakeCards',[['EMSC · SHQIPËRI',num(e.albania_count),val(e.window_days)+' ditë'],['USGS · SHQIPËRI',num(u.albania_count),'Katalog me filtër të veçantë'],['EMSC · RAJON',num(e.region_count),'Sipas katalogut'],['USGS · RAJON',num(u.region_count),'Sipas katalogut']]);
 const headings=['Vendndodhja','Koha UTC','Magnituda','Lloji','Thellësia (km)','Lat','Lon','Zona'];
 for(const [id,s] of [['usgsTable',u],['emscTable',e]])table(id,headings,list(s.events).map(x=>[pretty(x.place),date(x.time_utc,false),num(x.magnitude,1),val(x.magnitude_type),num(x.depth_km,1),num(x.latitude,3),num(x.longitude,3),pretty(x.zone)]));
}
function hydro(){
 const h=src('GLOFAS'),ss=list(h.stations);
 $('hydroMeta').textContent=h.verified_at_export?'Cikli UTC: '+date(h.forecast_reference_utc,false)+' | '+val(h.forecast_type)+' | Arkivi: SHA256 i verifikuar nga normalizuesi në snapshot. | Kërkesa e fundit: '+val(h.status):'Detajet e verifikuara mungojnë në këtë snapshot.';
 cards('hydroCards',[['STACIONE',num(h.station_count),'Qeliza të veçanta: '+num(h.unique_cells)],['MBI Q2',num(h.stations_above_Q2),'Qeliza mbi Q2: '+num(h.unique_cells_above_Q2)],['MBI Q5',num(h.stations_above_Q5),'Tejkalime modelore'],['MBI Q20',num(h.stations_above_Q20),'Tejkalime modelore']]);
 bars('hydroBars',ss.map(s=>({name:s.station,value:s.max_Q_over_Q2_pct})),100,'%',1);
 table('hydroTable',['Lumi','Stacioni','Qmax (m³/s)','Q2 (m³/s)','Q5 (m³/s)','Q20 (m³/s)','Qmax/Q2','Fundi i kulmit UTC','Stacione/qelizë'],ss.map(s=>[s.river,pretty(s.station),num(s.max_m3_s,2),num(s.Q2_m3_s,2),num(s.Q5_m3_s,2),num(s.Q20_m3_s,2),{highlight: s.max_Q_over_Q2_pct>100,text:num(s.max_Q_over_Q2_pct,1)+'%'},date(s.peak_valid_time_utc,false),num(s.stations_sharing_cell)]).map(r=>r.map(v=>v?.highlight===false?v.text:v)));
 table('intervalTable',['Lumi','Stacioni','Fundi UTC','Q (m³/s)','Q/Q2','Mbi Q2','Mbi Q5','Mbi Q20'],list(h.exceedance_intervals).map(s=>[s.river,pretty(s.station),date(s.valid_time_utc,false),num(s.discharge_m3_s,2),num(s.Q_over_Q2_pct,1)+'%',s.above_Q2?'Po':'Jo',s.above_Q5?'Po':'Jo',s.above_Q20?'Po':'Jo']));
}
function fires(){
 const f=src('NASA_FIRMS'),g=src('GDACS');
 cards('fireCards',[['SHQIPËRI ORIENTUESE',num(f.albania_approx),'Anomali termike'],['RAJON',num(f.region_count),'Jashtë zonës orientuese'],['INTERVALI',num(f.days),'Ditë të kërkuara']]);
 table('fireTable',['Burimi','Koha e vrojtimit UTC','Lat','Lon','FRP (MW)','Besueshmëria','Zona'],list(f.detections).map(x=>[x.source,date(x.acquisition_utc,false),num(x.latitude,5),num(x.longitude,5),num(x.frp_mw,2),pretty(x.confidence),pretty(x.zone)]));
 cards('gdacsCards',[['AKTIVE',num(g.active_count),'Sipas GDACS'],['HISTORIKE',num(g.historical_count),'Jo ngjarje aktive'],['STATUS I PANJOHUR',num(g.unknown_activity_count),'Nuk është alarm']]);
 table('gdacsTable',['Fenomeni','Sinjalizimi i burimit','Aktiviteti','Fillimi','Fundi','Zona','Burimi'],list(g.events).map(x=>[pretty(x.phenomenon),x.alert,x.active===true?'Aktive':x.active===false?'Historike':'I panjohur',val(x.start).slice(0,10),val(x.end).slice(0,10),pretty(x.zone),x.provider]));
}
function air(){
 const a=src('CAMS'),pts=list(a.points),key=$('airSelect').value;
 const valid=pts.filter(p=>finite(p[key])).sort((a,b)=>b[key]-a[key]),max=valid[0],min=valid.at(-1);
 $('airMeta').textContent='Pika: '+count(a.points_received,a.points_configured)+' | Rezolucioni orientues: '+num(a.resolution_km_approx)+' km | Koha e modelit: '+val(pts[0]?.model_time_local).replace('T',' ')+' (Shqipëri)';
 cards('airCards',[[selectLabel[key]+' MAX',num(max?.[key],1)+' µg/m³',pretty(max?.city)],[selectLabel[key]+' MIN',num(min?.[key],1)+' µg/m³',pretty(min?.city)],['PIKA ME VLERA',count(valid.length,pts.length),'Vlerësime modelore']]);
 bars('airBars',pts.map(p=>({name:p.city,value:p[key]})),null,'',1);
 table('airTable',['Qyteti','Koha lokale','PM2.5','PM10','NO₂','SO₂','CO','O₃ (të gjitha µg/m³)'],pts.map(p=>[pretty(p.city),val(p.model_time_local).replace('T',' '),...Object.keys(selectLabel).map(k=>num(p[k],1))]));
}
function status(){
 table('sourceTable',['Burimi','Normalizimi','Statusi i burimit','Freskia e skedarit në snapshot','Kontrolli UTC','Skedari UTC'],defs.map(([k,label])=>{const s=src(k);return [label,val(s.normalization_status),val(s.status),val(s.quality?.file_freshness),date(s.checked_utc,false),date(s.quality?.file_updated_utc,false)]}));
}
function coords(lat,lon){return finite(lat)&&finite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180}
function initMap(){
 if(!window.L){$('map').append(el('div','mapfallback','Harta nuk u ngarkua. Tabelat në seksionet e platformës janë të disponueshme.'));return}
 map=L.map('map',{scrollWheelZoom:false}).fitBounds([[39.6,18.9],[43.0,21.3]],{padding:[15,15]});
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 tiles.on('tileerror',()=>{$('mapnote').textContent='Disa pllaka harte nuk u ngarkuan. Pikat dhe tabelat mbeten të disponueshme.'});
 for(const k of Object.keys(colors))layers[k]=L.layerGroup().addTo(map);
 L.control.scale({imperial:false}).addTo(map);
}
function marker(k,lat,lon,title,lines,color=colors[k]){
 if(!map||!coords(lat,lon))return;
 const content=el('div');content.append(el('strong','',title));lines.forEach(x=>content.append(el('div','',x)));
 L.circleMarker([lat,lon],{radius:7,color,fillColor:color,fillOpacity:.72,weight:2}).bindPopup(content).addTo(layers[k]);
}
function renderMap(){
 if(!map)return;
 Object.values(layers).forEach(l=>l.clearLayers());
 for(const k of ['USGS','EMSC'])for(const x of list(src(k).events))marker('quake',x.latitude,x.longitude,k+' · '+val(x.place),['M '+num(x.magnitude,1)+' '+val(x.magnitude_type),date(x.time_utc,false),'Thellësia: '+num(x.depth_km,1)+' km']);
 const h=src('GLOFAS');
 for(const x of list(h.stations))marker('hydro',x.station_latitude,x.station_longitude,val(x.river)+' · '+pretty(x.station),['Qmax: '+num(x.max_m3_s,2)+' m³/s','Qmax/Q2: '+num(x.max_Q_over_Q2_pct,1)+'%','Cikli: '+val(h.forecast_reference_utc).slice(0,10)+' UTC','Parashikim modelor, jo alarm.'],x.max_Q_over_Q2_pct>100?'#b698ec':colors.hydro);
 for(const x of list(src('NASA_FIRMS').detections))marker('fire',x.latitude,x.longitude,'NASA FIRMS · Anomali termike',['FRP: '+num(x.frp_mw,2)+' MW',date(x.acquisition_utc,false),'Jo zjarr i konfirmuar']);
 for(const x of list(src('CAMS').points))marker('air',x.latitude,x.longitude,pretty(x.city)+' · CAMS',['PM2.5: '+num(x.PM2_5,1)+' µg/m³','PM10: '+num(x.PM10,1)+' µg/m³','Modeli: '+val(x.model_time_local).replace('T',' ')]);
}
function render(){
 $('snapshotTime').textContent='Snapshot: '+date(data.generated_utc);
 $('creditYear').textContent=String(data.generated_utc).slice(0,4);
 $('airCreditYear').textContent=String(data.generated_utc).slice(0,4);
 overview();quakes();hydro();fires();air();status();renderMap();age();
}
async function refresh(){
 if(loading)return;loading=true;$('refresh').disabled=true;
 try{
   const r=await fetch('snapshot.json?refresh='+Date.now(),{cache:'no-store'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const d=await r.json();if(d.schema!=='lre-risk-public-v1'||!d.sources||!Number.isFinite(Date.parse(d.generated_utc)))throw Error('Snapshot i pavlefshëm');
   if(!data||Date.parse(d.generated_utc)>=Date.parse(data.generated_utc)){data=d;readError=false;render()}
   else {readError=true;age()}
 }catch(e){readError=true;if(data)age();else {$('dataNotice').textContent='Të dhënat publike nuk janë të disponueshme. Provoni Përditëso.';$('dataNotice').className='notice error';$('snapshotTime').textContent='Snapshot: i padisponueshëm'}}
 finally{loading=false;$('refresh').disabled=false}
}
for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>{
 document.querySelectorAll('[data-tab]').forEach(x=>{const active=x===b;x.classList.toggle('selected',active);x.setAttribute('aria-pressed',String(active))});
 document.querySelectorAll('.view').forEach(x=>x.hidden=x.id!==b.dataset.tab);
 if(b.dataset.tab==='overview'&&map)requestAnimationFrame(()=>map.invalidateSize());
});
for(const box of document.querySelectorAll('[data-layer]'))box.addEventListener('change',()=>{if(!map)return;const layer=layers[box.dataset.layer];if(box.checked)layer.addTo(map);else map.removeLayer(layer)});
$('airSelect').addEventListener('change',air);
$('refresh').addEventListener('click',refresh);
initMap();refresh();setInterval(refresh,60000);setInterval(age,30000);
