"""LRE public snapshot export V1.0. No API keys, network calls, or server edits."""
import argparse
import datetime as dt
import json
import math
import re
from pathlib import Path

SOURCES = ('GDACS','USGS','EMSC','GLOFAS','NASA_FIRMS','CAMS')

# Fixed allowlists. Never copy errors, paths, archive names, source URLs, keys or AI answers.
def txt(v):
    if not isinstance(v, str): return None
    v = v.strip()[:200]
    if re.search(r'(?i)sk-[\w-]+|github_pat_|gh[pousr]_|api[_ -]?key|bearer\s|[A-Z]:\\|https?://|[a-f0-9]{32,}', v):
        return None
    return v or None

def val(v):
    if type(v) is bool: return v
    if type(v) in (int,float): return v if math.isfinite(v) else None
    return txt(v)

def pick(d, keys):
    return {k: val(d.get(k)) for k in keys.split()}

def rows(d, k, keys):
    r=d.get(k, [])
    return [pick(x, keys) for x in r if isinstance(x,dict)] if isinstance(r,list) else []

def stamp(v):
    if not isinstance(v,str): return None
    try:
        d=dt.datetime.fromisoformat(v.replace('Z','+00:00'))
        if d.tzinfo is None: return None
        return d.astimezone(dt.timezone.utc).isoformat()
    except ValueError: return None

def snapshot(d):
    if not isinstance(d,dict) or d.get('project')!='ALBANIA AI RISK WATCH' or not isinstance(d.get('sources'),dict):
        raise ValueError('Skedari nuk është snapshot i platformës.')
    generated = stamp(d.get('generated_utc'))
    if not generated: raise ValueError('Data UTC mungon.')
    o={'schema':'lre-risk-public-v1','generated_utc':generated,
       'sources_normalized':val(d.get('sources_normalized')),
       'sources_configured':len(SOURCES),'sources':{}}
    for name in SOURCES:
        r=d['sources'].get(name,{})
        if not isinstance(r,dict): r={}
        q=r.get('quality') or {}
        if not isinstance(q,dict): q={}
        s=pick(r,'status normalization_status checked_utc')
        s['checked_utc']=stamp(r.get('checked_utc'))
        s['quality']={'file_updated_utc':stamp(q.get('file_updated_utc')),
                      'file_freshness':txt(q.get('file_freshness')),
                      'read_status':txt(q.get('read_status'))}
        if name=='GDACS':
            s.update(pick(r,'albania_count region_count active_count historical_count unknown_activity_count'))
            s['events']=rows(r,'events','id episode_id zone phenomenon alert active start end latitude longitude provider')
        elif name in ('USGS','EMSC'):
            s.update(pick(r,'total albania_count region_count'))
            s['events']=rows(r,'events','id zone place time_utc magnitude magnitude_type depth_km latitude longitude author catalog review_status')
            # Catalog windows and coverage are not interchangeable.
            s['window_days']=val(r.get('window_days')) if name=='EMSC' else 30
        elif name=='GLOFAS':
            s.update(pick(r,'archive_integrity detail_status forecast_reference_utc requested_reference_utc forecast_type synthetic_test'))
            valid=(r.get('archive_integrity')=='VERIFIED' and r.get('detail_status')=='OK' and r.get('synthetic_test') is False and stamp(r.get('forecast_reference_utc')) is not None)
            s['verified_at_export']=valid
            if valid:
                s.update(pick(r,'station_count unique_cells comparable expected stations_above_Q2 stations_above_Q5 stations_above_Q20 unique_cells_above_Q2 forecast_records valid_station_days expected_station_days'))
                s['stations']=rows(r,'stations','station_id river station station_latitude station_longitude model_latitude model_longitude stations_sharing_cell Q2_m3_s Q5_m3_s Q20_m3_s max_m3_s peak_valid_time_utc max_Q_over_Q2_pct above_Q2_interval_count above_Q5_interval_count above_Q20_interval_count')
                s['exceedance_intervals']=rows(r,'exceedance_intervals','station_id river station leadtime_hour interval_start_utc valid_time_utc discharge_m3_s Q_over_Q2_pct above_Q2 above_Q5 above_Q20')
            else:
                s['stations']=[];s['exceedance_intervals']=[]
        elif name=='NASA_FIRMS':
            s.update(pick(r,'days albania_approx region_count'))
            s['detections']=rows(r,'detections','source satellite latitude longitude acquisition_utc confidence frp_mw daynight zone classification')
        elif name=='CAMS':
            s.update(pick(r,'points_configured points_received resolution_km_approx'))
            s['points']=rows(r,'points','city latitude longitude model_time_local PM2_5 PM10 NO2 SO2 CO O3')
        o['sources'][name]=s
    return o

def write(source, destination):
    source,destination=Path(source),Path(destination)
    if source.resolve()==destination.resolve(): raise ValueError('Nuk lejohet mbishkrimi i skedarit origjinal.')
    data=snapshot(json.loads(source.read_text(encoding='utf-8-sig')))
    destination.parent.mkdir(parents=True,exist_ok=True)
    temp=destination.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
    temp.replace(destination)
    return data

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('destination',type=Path)
    a=p.parse_args()
    result=write(a.source,a.destination)
    print('PUBLIC SNAPSHOT:',result['generated_utc'],'|',a.destination.name)
