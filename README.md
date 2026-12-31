# labs

Experimental apps and prototypes of [Fakta o klimatu](https://faktaoklimatu.cz), built with AI.
Data and calculations may contain errors.

Online: https://faktaoklimatu.github.io/labs/

## Run locally

```sh
git clone --recurse-submodules https://github.com/faktaoklimatu/labs.git
cd labs
python3 -m http.server 4200
```

Then open http://localhost:4200/.

`dataviz` is a submodule of a private repository, so cloning it needs access to the faktaoklimatu organisation.

## Update data

```sh
python3 data/chmi-teplota/update.py
python3 data/chmi-denni-teplota/update.py
node teplotni-infografiky-cr/test.mjs
```

After a change in `chartmaker/`: `node chartmaker/test.mjs`.

The scripts print every value that changed. ČHMÚ adds a month of areal temperatures by about the 10th of the next one, daily temperatures once a year.

## Update dataviz

```sh
git submodule update --remote dataviz
git add dataviz
git commit -m "Update dataviz"
```

This changes the version for all apps. Check them before pushing.

Fonts in `fonts/` are under the SIL Open Font License 1.1: [Paper Mono](fonts/PaperMono-OFL.txt), [Roboto](fonts/Roboto-OFL.txt), [Inter](fonts/Inter-OFL.txt).

Rules for building apps: [AGENTS.md](AGENTS.md).
