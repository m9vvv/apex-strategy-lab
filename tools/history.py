"""Build bundled reference profiles from the pinned local inputs in SOURCES.md."""
import csv
import json
import re
from urllib.request import urlopen
import statistics as stats
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'js/data'
KM = [4.657, 7.004, 5.793, 5.729, 6.515, 6.213, 5.891, 5.807]
sessions = []
profiles = []
checks = []


def emit(name, data):
    lines = [json.dumps(item, separators=(',', ':'), allow_nan=False) for item in data]
    (OUT / (name + '.js')).write_text(
        '// Derived by tools/history.py. See SOURCES.md for attribution.\n'
        + 'export const ' + name + ' = [\n' + ',\n'.join(lines) + '\n];\n')


def profile(session, category, model, laps):
    times = [lap['time'] for lap in laps]
    if len(times) < 8:
        return
    median = stats.median(times)
    sample = [x for x in laps if abs(x['time'] - median) < .05 * median]
    if len(sample) < 8:
        return
    sample.sort(key=lambda x: x['time'])
    lap = sample[len(sample) // 2]
    p = dict(event=session, category=category, model=model,
             numbers=sorted(set(x['dNum'] for x in sample)), count=len(sample),
             median=round(stats.median(x['time'] for x in sample), 4),
             spread=[round(float(np.percentile([x['time'] for x in sample], q)), 3)
                     for q in (10, 90)],
             number=lap['dNum'], lap=int(lap['lap']),
             sectors=[lap['s1'], lap['s2'], lap['s3']])
    # Separate diagnostic. Split before fitting the median and outlier band.
    ordered = sorted(laps, key=lambda x: x['sesT'])
    split = len(ordered) * 3 // 4
    train = [x['time'] for x in ordered[:split]]
    mid = stats.median(train)
    clean = [v for v in train if abs(v - mid) < .05 * mid]
    if len(clean) >= 8:
        prediction = stats.median(clean)
        later = [x['time'] for x in ordered[split:]]
        errors = [abs(v - prediction) for v in later]
        checks.extend((category, e) for e in errors)
        p.update(test=len(later), mae=round(stats.mean(errors), 3))
    profiles.append(p)
    return lap, p


def weekend(year, track):
    host = {0: 'Barcelona' if year == 2026 else 'Spanish', 1: 'Belgian',
            2: 'Italian', 6: 'British', 7: 'Japanese'}[track]
    return host + '%20Grand%20Prix/Race/'


def source(key, year, track, file):
    # Separate the offline app from the build-time cache. Reuse a clean
    # directory only with the same revisions as the links in the UI.
    pins = (OUT.parent / 'engine/history.js').read_text()
    sha = re.search(rf'{year}: "([0-9a-f]{{40}})"', pins)[1]
    path = Path(key)
    if not path.exists():
        url = f'https://raw.githubusercontent.com/TracingInsights/{year}/{sha}/'
        with urlopen(url + weekend(year, track) + file, timeout=60) as response:
            raw = response.read()
        json.loads(raw)
        path.write_bytes(raw)
    return json.loads(path.read_text())


def formula(year, track):
    raw = source(f'lap{year}_{track}', year, track, 'session_laptimes.json')
    entrants = Path(f'f1db/src/data/seasons/{year}/entrants.yml').read_text()
    ids = re.findall(r'^  chassisId: (.+)$', entrants, re.M)
    groups = {}
    for i in range(len(raw['lap'])):
        x = {k: v[i] for k, v in raw.items()
             if isinstance(v, list) and len(v) == len(raw['lap'])}
        if (x['status'] != '1' or not x['iacc'] or x['wR'] or x['del']
                or x['compound'] not in ('SOFT', 'MEDIUM', 'HARD')
                or x['lap'] < 3 or str(x['pin']) != 'None' or str(x['pout']) != 'None'):
            continue
        if not all(isinstance(x[k], (float, int)) and x[k] > 0 for k in ('time', 's1', 's2', 's3')):
            continue
        if abs(x['s1'] + x['s2'] + x['s3'] - x['time']) > .05:
            continue
        groups.setdefault(x['team'], []).append(x)
    session = len(sessions)
    for team, laps in sorted(groups.items()):
        constructor = {'Haas F1 Team': 'haas', 'Red Bull Racing': 'red-bull'}.get(
            team, team.lower().replace(' ', '-'))
        chassis, = [i for i in ids if i.startswith(constructor + '-')]
        spec = Path(f'f1db/src/data/chassis/{chassis}.yml').read_text()
        model = re.search(r'^fullName: (.+)$', spec, re.M)[1]
        record = profile(session, 'F1', model, laps)
        if not record:
            continue
        lap, p = record
        p.update(driver=lap['drv'], compound=lap['compound'], age=lap['life'],
                 temp=lap['wTT'])
        key = f"t{year}_{track}_{p['driver']}_{p['lap']}"
        filename = f"{p['driver']}/{p['lap']}_tel.json"
        data = source(key, year, track, filename)['tel']
        t, d = (np.array(data[k]) for k in ('time', 'distance'))
        d = d - d[0]
        if (abs(d[-1] / (KM[track] * 1000) - 1) > .05
                or abs(t[-1] - lap['time']) > .05 or t[0] != 0
                or not np.all(np.diff(t) > 0) or not np.all(np.diff(d) > 0)):
            print('No reliable trace', key)
            continue
        p['timeline'] = np.rint(np.interp(np.linspace(0, 1, 121), d / d[-1],
                                           t / t[-1]) * 10000).astype(int).tolist()
    if len(profiles) and profiles[-1]['event'] == session:
        sessions.append(dict(track=track, series='F1', date=lap['lSD'][:10],
                             path=weekend(year, track) + 'session_laptimes.json'))


def seconds(s):
    total = 0
    for part in s.replace("'", ':').split(':'):
        total = total * 60 + float(part)
    return round(total, 3)


def table(f):
    with open(f, encoding='utf-8-sig') as stream:
        yield from csv.DictReader(stream, skipinitialspace=True)


def endurance(series, year, track, venue, suffix):
    root = Path(f'imsarepo/data/{series}/{year}')
    file, = root.glob(f'*-{venue}/*-race{suffix}-laps.csv')
    result = file.with_name(file.name.replace('-laps', '-results'))
    classes = ('HYPERCAR', 'LMGT3', 'LMP2') if series == 'wec' else ('GTP', 'GTDPRO', 'GTD', 'LMP2')
    models = {}
    for row in table(result):
        key = row['CLASS'], row['NUMBER']
        if key[0] in classes:
            assert key not in models and row['VEHICLE']
            models[key] = row['VEHICLE']
    groups, pit, seen = {}, set(), set()
    for row in table(file):
        key = row['CLASS'], row['NUMBER']
        if key not in models:
            continue
        n = int(row['LAP_NUMBER'])
        assert (key, n) not in seen
        seen.add((key, n))
        if row['CROSSING_FINISH_LINE_IN_PIT'] or row['PIT_TIME']:
            pit.add((key, n))
            continue
        if n < 3 or row['FLAG_AT_FL'] != 'GF' or (key, n-1) in pit:
            continue
        try:
            time, a, b, c = [seconds(row[k]) for k in ('LAP_TIME', 'S1', 'S2', 'S3')]
        except ValueError:
            continue
        if abs(time - a - b - c) > .05 or min(a, b, c) <= 0:
            continue
        groups.setdefault((key[0], models[key]), []).append(
            dict(dNum=key[1], lap=n, time=time, sesT=seconds(row["ELAPSED"]), s1=a, s2=b, s3=c))
    for (category, car), laps in sorted(groups.items()):
        profile(len(sessions), category, car, laps)
    assert profiles[-1]['event'] == len(sessions), file
    sessions.append(dict(track=track, series=series.upper(),
                         date=f'{year}-{file.name[4:6]}-{file.name[6:8]}',
                         path=str(file.relative_to('imsarepo'))))


def history():
    for y in range(2026, 2021, -1):
        for k in [0, 1, 2, 6, 7]:
            if y != 2022 or k != 0:
                formula(y, k)
        if y >= 2023:
            endurance('wec', y, 1, 'spa-francorchamps', '-hour-6')
            if y == 2023:
                endurance('wec', y, 2, 'monza', '-hour-6')
            endurance('imsa', y, 3, 'daytona-international-speedway',
                      '-hour-24' if y in (2024, 2026) else '')
            endurance('imsa', y, 4, 'road-america', '-hour-6' if y == 2026 else '')
    emit('sessions', sessions)
    emit('profiles', profiles)
    for key in sorted(set(c for c, _ in checks)):
        errors = [e for c, e in checks if c == key]
        print(key, len(errors), round(stats.mean(errors), 3), round(stats.median(errors), 3))


def layouts():
    other = {
        3: ('wec/daytona_international_speedway',
            [83, 114, 173, 257, 312, 382, 409, 460, 675, 684, 698, 706, 835, 900]),
        4: ('wec/road_america',
            [97, 135, 170, 270, 355, 400, 438, 501, 541, 591, 659, 789, 837, 891]),
        5: ('other/mount_panorama_circuit',
            [63, 244, 285, 307, 324, 345, 353, 375, 405, 448, 481, 520,
             546, 559, 569, 578, 608, 627, 825, 889, 905, 980])
    }
    result = []
    for k in range(len(KM)):
        if k in other:
            name, turns = other[k]
            raw = json.loads(Path('maps/' + name + '.json').read_text())
            xy = np.array([[p['x'], p['y']] for p in raw['points']])
            if k != 5:
                xy[:, 1] *= -1
        else:
            raw = source(f'turn{k}', 2025, k, 'corners.json')
            xy = np.column_stack((raw['TrackX'], raw['TrackY'])) / 10
            xy[:, 1] *= -1
            turns = np.rint(np.array(raw['Distance']) / KM[k]).astype(int).tolist()
            assert raw['CornerLabel'] == [str(i+1) for i in range(len(turns))]
        xy = np.vstack([xy, xy[0]])
        d = np.cumsum([0, *np.linalg.norm(np.diff(xy, axis=0), axis=1)])
        assert abs(d[-1] / (1000 * KM[k]) - 1) < .03
        b = np.array([np.interp(np.arange(500)/500, d/d[-1], z) for z in xy.T]).T
        # Rotate wide for landscape displays, preserving handedness and aspect.
        box = np.array([870, 414])
        options = []
        for theta in np.deg2rad(range(-90, 90)):
            c, s = np.cos(theta), np.sin(theta)
            v = b @ np.array([[c, -s], [s, c]])
            scale = min(box / np.ptp(v, axis=0))
            options.append((scale, (v - (v.min(0) + v.max(0))/2)*scale))
        pts = max(options, key=lambda x: x[0])[1] + [500, 270]
        result.append(dict(turns=turns, points=np.round(pts, 1).tolist()))
    emit('layouts', result)


if __name__ == '__main__':
    history()
    layouts()
