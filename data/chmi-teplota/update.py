"""Downloads ČHMÚ areal temperatures to raw/ and writes teplota.csv: the whole country and its regions. Run: python3 update.py

Nothing is written unless every check passes. Python standard library only.
"""
import csv
import io
import json
import sys
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

HERE = Path(__file__).parent
META = HERE / 'zdroj.json'
OUT = HERE / 'teplota.csv'
ANNUAL = 'Annual_areal_temperature_mean.csv'
MONTHLY = 'Monthly_areal_temperature_mean.csv'
NORMAL = 'Normal_1991_2020_areal_temperature.csv'


def download(url):
    with urllib.request.urlopen(url, timeout=30) as r:
        return r.read()


def number(text):
    return float(text.replace(',', '.'))


def table(raw):
    """Rows as dicts. ČHMÚ mixes ',' and ';', and the ČR column's name is garbled in some files."""
    text = raw.decode('utf-8-sig')
    head = text.splitlines()[0]
    rows = list(csv.reader(io.StringIO(text), delimiter=';' if ';' in head else ','))
    names = ['CR' if n.endswith('esko') else n for n in rows[0]]
    assert 'CR' in names, f'no column for ČR in {rows[0]}'
    return [dict(zip(names, r)) for r in rows[1:] if r]


def territories(rows):
    return [n for n in rows[0] if n not in ('Year', 'Month', 'Element')]


def clean(area, annual, normal, current, year):
    """[(rok, teplota, mesicu)] of one territory; mesicu < 12: the missing months are filled with the 1991–2020 normal."""
    rows = [(int(r['Year']), number(r[area]), 12) for r in annual]
    if current:
        normals = {int(r['Month']): number(r[area]) for r in normal if r['Month'].isdigit()}
        months = {int(r['Month']): number(r[area]) for r in current if r[area]}
        # ČHMÚ's annual value is the plain mean of the 12 monthly ones.
        rows.append((year, round(sum({**normals, **months}.values()) / 12, 1), len(months)))
    return rows


def check(area, rows, annual, monthly):
    limit = 0.1 if area == 'CR' else 0.15   # five of ČHMÚ's regional values are up to 0.125 off their months
    years = [r[0] for r in rows]
    assert years == list(range(1961, years[-1] + 1)), 'years are missing or out of order'
    assert all(4 < t < 14 for _, t, _ in rows), 'a value is outside 4–14 °C'
    by_year = {}
    for r in monthly:
        by_year.setdefault(int(r['Year']), []).append(number(r[area]))
    for r in annual:
        months = by_year[int(r['Year'])]
        assert len(months) == 12 and abs(sum(months) / 12 - number(r[area])) < limit, f"{area} {r['Year']}: months do not give the annual value"


def build(annual, monthly, normal, current, year):
    out = []
    for area in territories(annual):
        rows = clean(area, annual, normal, current, year)
        check(area, rows, annual, monthly)
        out += [(area, *r) for r in rows]
    return out


def write(rows):
    with OUT.open('w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['uzemi', 'rok', 'teplota', 'mesicu'])
        w.writerows(rows)


def main():
    meta = json.loads(META.read_text())
    files = {n: download(meta['soubory'] + n) for n in (ANNUAL, MONTHLY, NORMAL)}
    annual, monthly, normal = (table(files[n]) for n in (ANNUAL, MONTHLY, NORMAL))

    # The year after the last finished one has a file of its own, until it is finished too.
    year = int(annual[-1]['Year']) + 1
    name = f'Monthly_areal_temperature_mean_{year}.csv'
    current = None
    try:
        files[name] = download(meta['soubory'] + name)
        current = table(files[name])
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise

    rows = build(annual, monthly, normal, current, year)

    if OUT.exists():
        old = {(r['uzemi'], r['rok']): r for r in csv.DictReader(OUT.open())}
        assert len(old) <= len(rows), 'the new data has fewer rows than the current one'
        for area, y, t, m in rows:
            was = old.get((area, str(y)))
            if not was or (float(was['teplota']), int(was['mesicu'])) != (t, m):
                print(f"{area} {y}: {was['teplota'] if was else '–'} → {t} °C ({m} months)")

    for old_file in (HERE / 'raw').glob('*.csv'):
        if old_file.name not in files:
            old_file.unlink()
    for n, raw in files.items():
        (HERE / 'raw' / n).write_bytes(raw)
    write(rows)
    meta['stazeno'] = date.today().isoformat()
    META.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n')
    print(f'{OUT.name}: {rows[0][1]}–{rows[-1][1]}, {len(territories(annual))} territories')


if __name__ == '__main__':
    try:
        main()
    except AssertionError as e:
        sys.exit(f'Check failed, nothing written: {e}')
