"""Run from the cached data directory described in SOURCES.md."""
from collections import defaultdict
from statistics import median, mean
from bisect import bisect_left
from stints import Path, OUT, json, records, seconds, table, module, measure

def flags(e):
    if e['series']=='F1':
        x=json.loads(Path('lap'+e['date'][:4]+'_'+str(e['track'])).read_text())
        rows=[(t, any(code in str(s) for code in '467'))
              for t,s in zip(x['sesT'],x['status']) if isinstance(t,(float,int))]
    else:
        rows=[(seconds(r['ELAPSED']), r['FLAG_AT_FL'] in ('FCY','SF','SC'))
              for r in table(Path('imsarepo')/e['path']) if r['ELAPSED']]
    # Distinct episodes in line-crossing observations, not official deployments.
    yellow=sorted(t for t,y in rows if y)
    return (len(rows), sum(i==0 or t-yellow[i-1]>180 for i,t in enumerate(yellow)),
            round((max(t for t,y in rows)-min(t for t,y in rows))/120))

def close_laps(p,cars,crossings):
    other=[t for t,k in crossings if k!=p['category']]
    delta=[]
    for num in p['numbers']:
        car=cars[p['category'],num]
        for n in car:
            if n<4 or n-1 not in car or n+1 not in car:
                continue
            before=car[n-1][-1]
            i=bisect_left(other,before)
            if not i or before-other[i-1]>1.5:
                continue
            trio=[car[j] for j in (n-1,n,n+1)]
            if all(g and not box and not out and abs(t/p['median']-1)<.05
                   for t,g,box,out,*_ in trio):
                delta.append(trio[1][0]-(trio[0][0]+trio[2][0])/2)
    return delta

if __name__=='__main__':
    sessions=module('sessions')
    profiles=module('profiles')
    archive=defaultdict(list)
    for year in [2021,2022]:
        for track,series,name,file in [(3,'IMSA','daytona-international-speedway','*-race-laps.csv'),
              (4,'IMSA','road-america','*-race-laps.csv'),(1,'WEC','spa-francorchamps','*-race-hour-6-laps.csv'),
              (2,'WEC','autodromo-nazionale-di-monza','*-race-hour-6-laps.csv')]:
            if year==2021 and series=="WEC":
                continue  # These files lack flag readings.
            base=Path('data')/series.lower()/str(year)
            f,=(Path('imsarepo')/base).glob('*-'+name+'/'+file)
            archive[series,track].append((str(year),flags(dict(path=f.relative_to('imsarepo'),series=series))))
    extra=sum(r[0] for hist in archive.values() for _,r in hist)
    dist={}
    priors={}
    tests=defaultdict(list)
    unseen=defaultdict(list)
    for i,e in sorted(enumerate(sessions),key=lambda pair:pair[1]['date']):
        series=e['series']
        hist=archive[series,e['track']]
        if hist:
            priors[str(i)]=[len(hist),sum(r[1] for _,r in hist),sum(r[2] for _,r in hist)]
        event_flags=flags(e)
        if hist:
            _,count,slots=priors[str(i)]
            unseen[series].append(abs(event_flags[1]-count/slots*event_flags[2]))
        hist.append((e['date'],event_flags))
        cars=defaultdict(dict)
        crossings=[]
        for category,num,n,*rest in records(e):
            cars[category,num][n]=rest
            if rest[1] and not rest[2] and not rest[3]:
                crossings.append((rest[-1],category))
        crossings.sort()
        for p in profiles:
            if p['event']!=i:
                continue
            key='|'.join([str(e['track']),e['date'],series,p['category'],p['model']])
            pits,slopes=measure(p,e,cars,True)
            losses=[round(v,2) for _,v in pits]
            delta=close_laps(p,cars,crossings) if series!='F1' else []
            dist[key]=[losses,[round(x,4) for x in slopes],len(delta),round(median(delta),3) if delta else None]
            # Independent within-event backtest, no full-event center used.
            # Keep only cases with four earlier stops. Pit screen is fixed in stints.py.
            cut=len(losses)*3//4
            if cut>=4:
                train=losses[:cut]
                for v in losses[cut:]:
                    tests[series].append((abs(v-median(train)),min(train)<=v<=max(train), (cut-1)/(cut+1)))
    print('Extra records',extra)
    for series,rows in tests.items():
        print(series,len(rows),*[round(mean(col),4) for col in zip(*rows)])
    for j in range(3):
        print(j,sum(len(v[j]) if j<2 else v[j] for v in dist.values()))
    for series,errors in unseen.items():
        print('Prior events vs next race',series,len(errors),round(mean(errors),3))
    def dump(obj):
        return json.dumps(obj,separators=(',',':'),allow_nan=False,sort_keys=True)
    (OUT/'calibration.js').write_text('// Derived by tools/calibrate.py. See SOURCES.md.\nexport const cautionHistory = '+dump(priors)+';\nexport const samplesByCar = {\n'+',\n'.join(dump(k)+':'+dump(v) for k,v in dist.items())+'\n};\n')
