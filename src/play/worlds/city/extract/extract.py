"""Copies the city's numbers out of the project repos.

Usage: python extract.py <folder holding the repos> [delivery] [warehouses] [fit]
Reads the repos and writes only to ../data. Each file records its repo and commit.
"""
import csv
import json
import os
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from itertools import product
from pathlib import Path

sys.dont_write_bytecode = True
OUT = Path(__file__).resolve().parents[1] / "data"
WFP = "world-food-program-robust-simulator"
SITES = "Robust-Facility-Location"
THESIS = "MIT-SDM-Thesis-on-System-Dynamics-Modeling-of-Bitcoin"


def enter(root, repo):
    path = str(Path(root) / repo)
    os.chdir(path)
    if path not in sys.path:
        sys.path.insert(0, path)


def source(root, repo, files):
    git = lambda *a: subprocess.check_output(["git", "-C", str(Path(root) / repo), *a], text=True).strip()
    if git("status", "--porcelain", "--untracked-files=no"):
        raise SystemExit(f"{repo} has local changes")
    return {"repo": repo, "commit": git("rev-parse", "HEAD"), "date": git("log", "-1", "--format=%cs"), "files": files}


def save(name, data):
    text = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    (OUT / f"{name}.json").write_text(text + "\n", encoding="utf-8", newline="\n")
    print(name, len(text), "bytes")


def delivery_row(args):
    root, percent = args
    enter(root, WFP)
    from core.scenario import Scenario
    from reports.syria_diesel import CASE, replay, reprice_domestic_routes, solve
    case = Scenario.load(str(CASE))
    base = solve(case)
    row = replay(case, base, percent / 100)
    moved = solve(reprice_domestic_routes(case, percent / 100)).transportation
    tons = lambda flows: [[a, b, round(t, 3)] for (a, b), t in flows.items() if t > 5e-4]
    return {"share": percent, "keep": round(row["fixed_daily_cost"], 2), "replan": round(row["reoptimized_daily_cost"], 2),
            "unserved": round(row["unserved_person_equivalents"], 3) + 0.0, "flows": tons(moved)}, tons(base.transportation)


def delivery(root, pool):
    done = list(pool.map(delivery_row, [(root, p) for p in range(0, 101, 5)]))
    enter(root, WFP)
    from core.scenario import Scenario
    from reports.syria_diesel import CASE, DIESEL_CHANGE
    case = Scenario.load(str(CASE))
    nodes = [{"id": r.node_id, "lat": r.latitude, "lon": r.longitude, "people": int(r.demand_persons) if r.demand_persons == r.demand_persons else 0,
              "inside": r.country == "Syrian Arab Republic"} for r in case.nodes.itertuples()]
    save("delivery", {"source": source(root, WFP, ["reports/syria_diesel.py", "data/examples/syria_wfp"]),
                      "dieselChange": DIESEL_CHANGE, "switchCost": 250, "nodes": nodes, "baseFlows": done[0][1], "rows": [d[0] for d in done]})


def warehouse_row(args):
    root, pick = args
    enter(root, SITES)
    import numpy as np
    from core.data import generate_instance
    from core.models import solve_operational
    data = generate_instance(n=8, m=30, seed=42, layout="Uniform")
    x = np.array(pick, dtype=float)
    got = solve_operational(data, x, data.d)
    return ["".join(map(str, pick)), round(got.total_cost - got.penalty_cost, 2), round(got.unmet_demand, 4) + 0.0,
            "".join(str(int(got.y[:, j].argmax())) if got.y[:, j].sum() > 1e-6 else "-" for j in range(data.m))]


def warehouses(root, pool):
    plans = list(pool.map(warehouse_row, [(root, p) for p in product((0, 1), repeat=8) if any(p)], chunksize=16))
    enter(root, SITES)
    from core.data import generate_instance
    from reports.port_import_stress import LOADED_IMPORT_TEU, teaching_plans
    from core.models import solve_operational
    data, named = teaching_plans()
    before, now = LOADED_IMPORT_TEU["November"]
    checks = []
    for name, plan in named.items():
        for percent in (0, 17, 18, 50, 100):
            shock = solve_operational(data, plan.x, data.d * (1 + (now / before - 1) * percent / 100))
            checks.append([name, "".join(str(int(v > 0.5)) for v in plan.x), percent, round(shock.unmet_demand, 4) + 0.0])
    save("warehouses", {"source": source(root, SITES, ["reports/port_import_stress.py", "core/data.py", "core/models.py"]),
                        "teu": {"month": "November", "before": before, "now": now},
                        "sites": [[round(float(a), 4), round(float(b), 4)] for a, b in data.facilities],
                        "customers": [[round(float(a), 4), round(float(b), 4)] for a, b in data.customers],
                        "capacity": [round(float(v), 6) for v in data.s], "demand": round(float(data.d.sum()), 6), "plans": plans})
    save("warehouse-checks", checks)


def fit(root, _pool):
    base = Path(root) / THESIS / "Thesis Submission Files"
    with open(base / "combined.csv", encoding="utf-8-sig", newline="") as handle:
        reader = csv.reader(handle)
        head = next(reader)
        next(reader)  # units
        rows = list(reader)

    def column(name, scale=1.0):
        at = head.index(name)
        return [float(r[at]) * scale if r[at] else None for r in rows]

    def score(made, real):
        pairs = [(a, b) for a, b in zip(made, real) if a is not None and b is not None]
        mean = sum(b for _, b in pairs) / len(pairs)
        return 1 - sum((a - b) ** 2 for a, b in pairs) / sum((b - mean) ** 2 for _, b in pairs)

    # The hash rate is recorded in TH/s and modelled in hash/s. Both become EH/s here.
    halves = {"price": ("BTC Market Price", 1.0, "Market-Price", 1.0),
              "power": ("Network Hash Rate", 1e-18, "Hash-Rate", 1e-6)}
    out, last = {}, 4865
    for key, (model, a, record, b) in halves.items():
        made, real = column(model, a), column(record, b)
        out[key] = {"score": round(score(made, real), 5),
                    "copy": [round(score([None] * lag + real[:-lag], real), 4) for lag in range(1, 366)],
                    "record": [float(f"{v:.4g}") for v in real[:last + 1:7]], "model": [float(f"{v:.4g}") for v in made[:last + 1:7]]}
    switch = column("Endogenous Switchover Time for Market Price")[0]
    end = column("FINAL TIME")[0]
    used = column("Endogenous Switch for Market Price")
    save("fit", {"source": source(root, THESIS, ["Thesis Submission Files/combined.csv", "Thesis Submission Files/thesis_checkpoint.mdl"]),
                 "firstDay": "2009-01-03", "lastDay": last, "every": 7, "switchDay": int(switch), "runDays": int(end),
                 "daysOnOwnPrice": int(sum(v or 0 for v in used)), **out})


if __name__ == "__main__":
    root = str(Path(sys.argv[1]).resolve())
    wanted = sys.argv[2:] or ["delivery", "warehouses", "fit"]
    with ProcessPoolExecutor(6) as pool:
        for job in wanted:
            {"delivery": delivery, "warehouses": warehouses, "fit": fit}[job](root, pool)
