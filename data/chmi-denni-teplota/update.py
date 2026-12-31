"""Downloads ČHMÚ daily maximum temperatures to raw/ and writes dny.csv: tropical and ice days of each year. Run: python3 update.py

Tropical day: the maximum above 30 °C. Ice day: the maximum below 0 °C. Calendar years, as in the FoK infographics of 2021.
Nothing is written unless every check passes. Python standard library only.
"""
import csv
import io
import json
import sys
import urllib.request
from calendar import isleap
from datetime import date
from pathlib import Path

HERE = Path(__file__).parent
META = HERE / 'zdroj.json'
OUT = HERE / 'dny.csv'
STATIONS = ('11723', '11518')   # Brno-Tuřany, Praha-Ruzyně
FIRST = 1961


def file_of(station):
    return f'dly-0-20000-0-{station}-TMA.csv'


def download(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read()


def count(station, raw):
    """[(stanice, rok, tropicke_dny, ledove_dny)] of whole years."""
    years = {}
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))):
        day = r['DT'][:10]
        if int(day[:4]) < FIRST or not r['VALUE']:
            continue
        days = years.setdefault(int(day[:4]), {})
        assert r['ELEMENT'] == 'TMA' and day not in days, f'{station} {day}: not a maximum, or twice'
        days[day] = float(r['VALUE'])
        assert -35 < days[day] < 45, f'{station} {day}: {days[day]} °C'
    if len(years[max(years)]) < 365:
        del years[max(years)]   # not finished yet
    assert sorted(years) == list(range(FIRST, max(years) + 1)), f'{station}: years are missing'
    for y, days in years.items():
        assert len(days) == 365 + isleap(y), f'{station} {y}: {len(days)} days'
    return [(station, y, sum(t > 30 for t in d.values()), sum(t < 0 for t in d.values())) for y, d in sorted(years.items())]


def main():
    meta = json.loads(META.read_text())
    files = {s: download(meta['soubory'] + file_of(s)) for s in STATIONS}
    rows = [r for s in STATIONS for r in count(s, files[s])]

    if OUT.exists():
        old = {(r['stanice'], int(r['rok'])): (int(r['tropicke_dny']), int(r['ledove_dny'])) for r in csv.DictReader(OUT.open())}
        assert len(old) <= len(rows), 'the new data has fewer rows than the current one'
        for s, y, *days in rows:
            if old.get((s, y)) != tuple(days):
                print(f'{s} {y}: {old.get((s, y), "–")} → {tuple(days)}')

    for s, raw in files.items():
        (HERE / 'raw' / file_of(s)).write_bytes(raw)
    with OUT.open('w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['stanice', 'rok', 'tropicke_dny', 'ledove_dny'])
        w.writerows(rows)
    meta['stazeno'] = date.today().isoformat()
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n')
    print(f'{OUT.name}: {rows[0][1]}–{rows[-1][1]}, {len(STATIONS)} stations')


if __name__ == '__main__':
    try:
        main()
    except AssertionError as e:
        sys.exit(f'Check failed, nothing written: {e}')
