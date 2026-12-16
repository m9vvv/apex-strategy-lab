"""Run after history.py, from the same pinned data directory."""
from collections import defaultdict
import json
from statistics import median
from pathlib import Path
import numpy as np
from history import OUT, seconds, source, table

def module(name):
    return [json.loads(x.rstrip(',')) for x in
            (OUT / (name+'.js')).read_text().splitlines()[2:-1]]

def records(event):
    if event['series']=='F1':
        raw=json.loads(
            Path('lap'+event['date'][:4]+'_'+str(event['track'])).read_text())
        for i,n in enumerate(raw['lap']):
            t=raw['time'][i]
            if isinstance(t,(int,float)):
                yield ('F1',str(raw['dNum'][i]),int(n),t,raw['status'][i]=='1'
                       and not raw['wR'][i] and not raw['del'][i],str(raw['pin'][i])!='None',
                       str(raw['pout'][i])!='None',0,raw['sesT'][i])
    else:
        for x in table(Path('imsarepo')/event['path']):
            try:
                yield (x['CLASS'],x['NUMBER'],int(x['LAP_NUMBER']),seconds(x['LAP_TIME']),
                       x['FLAG_AT_FL']=='GF',bool(x['CROSSING_FINISH_LINE_IN_PIT']),
                       bool(x['PIT_TIME']),float(x['TOP_SPEED'] or 0),seconds(x['ELAPSED']))
            except ValueError:
                continue

def check(samples):
    # Predefined time and length screens only, no held-out observations in the fit.
    ordered=[v for t,v in sorted(samples)]
    if len(ordered)<4:
        return None
    split=len(ordered)*3//4
    estimate=median(ordered[:split])
    errors=[abs(v-estimate) for v in ordered[split:]]
    return [len(errors),round(sum(errors)/len(errors),3)]

def measure(p,e,cars,raw=False):
    pits,stints,traps,slopes=[],[],[],[]
    formula=p['category']=='F1'
    for num in p['numbers']:
        rows=cars[p['category'],num]
        assert rows
        start=1
        for n in sorted(rows):
            t,green,box,out,v,clock=rows[n]
            if green and not box and not out and 130<v<390:
                traps.append(v)
            if not box:
                continue
            block=[rows[i] for i in range(start,n) if i in rows]
            # Close at pit entry. Discard incomplete, short or caution-heavy runs.
            length=n-start+1
            if (8<=length<=65 and len(block)==length-1
                    and sum(x[1] for x in block)>=.8*len(block)):
                stints.append((clock,length))
                clean=[(i,x[0]) for i,x in enumerate(block) if i>=2 and x[1]
                       and abs(x[0]-p['median'])<p['median']*.035]
                if len(clean)>=7:
                    a=len(clean)//3
                    left,right=clean[:a],clean[-a:]
                    slope=(median(t for i,t in right)-median(t for i,t in left))/(median(i for i,t in right)-median(i for i,t in left))
                    slopes.append(slope)
            start=n+1
            after=rows.get(n+1)
            if not (after and green and after[1] and after[3] and not after[2]):
                continue
            nearby=[rows[i][0] for i in range(n-4,n+6) if i in rows
                    and rows[i][1] and not rows[i][2] and not rows[i][3] and i>2]
            if len(nearby)>=4:
                loss=t+after[0]-2*median(nearby)
                if (10<loss<42 if formula else 20<loss<140):
                    pits.append((clock,loss))
    if raw:
        return sorted(pits), slopes
    def quant(x):
        return round(float(np.percentile(x,75)),2) if x else None
    data=dict(span=quant([v for t,v in stints]),runs=len(stints),
              drift=round(median(slopes),4) if slopes else None,
              loss=round(median(v for t,v in pits),2) if pits else None,stops=len(pits),
              speed=quant(traps),spanTest=check(stints),pitTest=check(pits))
    if formula:
        year=int(e['date'][:4])
        key=f"t{year}_{e['track']}_{p['driver']}_{p['lap']}"
        tel=source(key,year,e['track'],f"{p['driver']}/{p['lap']}_tel.json")['tel']
        t=np.arange(0,tel['time'][-1],.5)
        v=np.interp(t,tel['time'],tel['speed'])
        g=np.diff(v)/3.6/.5/9.80665
        data.update(speed=round(float(v.max()),1),accel=round(float(np.percentile(g,95)),3),
                    brake=round(float(-np.percentile(g,5)),3),slow=round(float(np.percentile(v,10)),1))
    return data

if __name__=='__main__':
    profiles=module('profiles')
    lines=[]
    for i,e in enumerate(module('sessions')):
        cars=defaultdict(dict)
        for category,num,n,*rest in records(e):
            cars[category,num][n]=rest
        for p in profiles:
            if p['event']!=i:
                continue
            key='|'.join([str(e['track']),e['date'],e['series'],p['category'],p['model']])
            stats=measure(p,e,cars)
            lines.append(json.dumps(key)+':'+json.dumps(stats,separators=(',',':'),allow_nan=False))
    (OUT/'stints.js').write_text('// Derived by tools/stints.py. See SOURCES.md.\nexport const stints = {\n'+',\n'.join(lines)+'\n};\n')
