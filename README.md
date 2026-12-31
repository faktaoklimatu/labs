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
node teplotni-infografiky-cr/test.mjs
```

The script prints every value that changed. ČHMÚ adds a month by about the 10th of the next one.

## Update dataviz

```sh
git submodule update --remote dataviz
git add dataviz
git commit -m "Update dataviz"
```

This changes the version for all apps. Check them before pushing.

Paper Mono in `fonts/`: [SIL Open Font License 1.1](fonts/PaperMono-OFL.txt).

Rules for building apps: [AGENTS.md](AGENTS.md).
