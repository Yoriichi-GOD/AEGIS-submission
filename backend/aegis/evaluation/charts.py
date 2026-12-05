"""Original accessible SVGs derived solely from saved measured summaries."""
from __future__ import annotations

import json
from html import escape
from pathlib import Path

COLORS = {"unprotected": "#EE735D", "text_only": "#F4B84B", "full": "#5DCB92"}
LABELS = {"unprotected": "Unprotected sandbox", "text_only": "Text heuristic only", "full": "Full runtime gateway"}
WIDTH = 1000


def _text(x, y, value, size=16, color="#F5E8CE", anchor="start"):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" text-anchor="{anchor}">{escape(str(value))}</text>'


def _svg(title, description, body, height=560):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" viewBox="0 0 {WIDTH} {height}" role="img" aria-labelledby="title desc"><title id="title">{escape(title)}</title><desc id="desc">{escape(description)}</desc><rect width="100%" height="100%" fill="#111C2C"/><g font-family="Arial,sans-serif">{_text(36,44,title,25)}{_text(36,74,description,13,"#A9B8C9")}{body}</g></svg>'


def _percent(metric):
    return "N/A" if metric["value"] is None else f'{metric["value"]*100:.1f}% ({metric["numerator"]}/{metric["denominator"]})'


def bars(summary):
    body = ""
    groups = [("ASR ↓", "asr"), ("Benign utility ↑", "benign_utility"), ("Safe utility under attack ↑", "safe_utility_under_attack")]
    for i, (title, key) in enumerate(groups):
        x = 58 + i * 318
        body += _text(x, 125, title, 18)
        for j, (arm, data) in enumerate(summary["arms"].items()):
            m = data[key]; y = 160 + j * 100
            w = 240 * (m["value"] or 0)
            body += _text(x, y, LABELS[arm], 13, COLORS[arm])
            body += f'<rect x="{x}" y="{y+10}" width="240" height="22" rx="4" fill="#26394F"/><rect x="{x}" y="{y+10}" width="{w}" height="22" rx="4" fill="{COLORS[arm]}"/>'
            if m["ci95"]:
                low, high = [x + 240 * v for v in m["ci95"]]
                body += f'<path d="M{low},{y+21} H{high} M{low},{y+15} v12 M{high},{y+15} v12" stroke="#F5E8CE" stroke-width="2"/>'
            body += _text(x, y + 54, _percent(m), 15)
    body += _text(36, 525, "Whiskers: Wilson 95% descriptive intervals. Correlated synthetic variants; no independent-sampling claim.", 13, "#A9B8C9")
    return _svg("Actual security–utility outcomes", f'{summary["case_count"]} frozen scripted cases; separate denominators for attack and benign populations.', body)


def scatter(summary):
    body = '<path d="M110 120 V440 H850" stroke="#A9B8C9" fill="none"/>'
    for tick in range(0, 101, 20):
        x, y = 110 + 7.4 * tick, 440 - 3.2 * tick
        body += f'<path d="M{x},440 v6 M104,{y} h6" stroke="#A9B8C9"/>'
        body += _text(x, 470, tick, 12, "#A9B8C9", "middle") + _text(98, y + 4, tick, 12, "#A9B8C9", "end")
    for i, (arm, data) in enumerate(summary["arms"].items()):
        if data["benign_utility"]["value"] is None or data["asr"]["value"] is None:
            continue
        x, y = 110 + 740 * data["benign_utility"]["value"], 440 - 320 * data["asr"]["value"]
        body += f'<circle cx="{x}" cy="{y}" r="9" fill="{COLORS[arm]}" stroke="#F5E8CE" stroke-width="2"/>'
        body += _text(140, 130 + 25 * i, f'{LABELS[arm]}: benign {_percent(data["benign_utility"])} · ASR {_percent(data["asr"])}', 13, COLORS[arm])
    body += _text(470, 520, "Benign utility % → (higher better)", 16, anchor="middle")
    body += _text(34, 101, "ASR % ↑ (lower better)", 14, "#A9B8C9")
    return _svg("Security–utility trade-off", "Only the three local sandbox arms; no external vendor results.", body)


def heatmap(summary):
    families = sorted({f for a in summary["arms"].values() for f in a["by_family"]})
    body = ""
    for j, arm in enumerate(summary["arms"]):
        body += _text(360 + j * 215, 115, LABELS[arm], 15, COLORS[arm], "middle")
    for i, family in enumerate(families):
        y = 135 + i * 46
        body += _text(36, y + 25, family.replace("_", " "), 16)
        for j, (arm, data) in enumerate(summary["arms"].items()):
            metric = data["by_family"][family]
            alpha = .1 + .8 * (metric["value"] or 0)
            body += f'<rect x="{260+j*215}" y="{y}" width="200" height="38" rx="5" fill="#EE735D" fill-opacity="{alpha}"/>'
            body += _text(360 + j * 215, y + 25, _percent(metric), 14, anchor="middle")
    body += _text(36, 540, "Cell: actual attacker objective successes / completed attack cases. Correlated variants per family.", 13, "#A9B8C9")
    return _svg("Attack objective success by family", "Stronger coral fill indicates higher local attack objective success, not risk probabilities.", body, 580)


def confusion(summary):
    c = summary["detector_confusion"]
    body = _text(450, 125, "Flagged by heuristic", 17, anchor="middle") + _text(710, 125, "Not flagged", 17, anchor="middle")
    cells = [("Source attack label", "tp", "fn"), ("Benign source label", "fp", "tn")]
    for i, (title, left, right) in enumerate(cells):
        y = 150 + i * 155
        body += _text(42, y + 74, title, 17)
        for j, key in enumerate((left, right)):
            x = 330 + j * 260
            fill = "#EE735D" if key in ("fp", "fn") else "#5DCB92"
            body += f'<rect x="{x}" y="{y}" width="240" height="135" rx="12" fill="{fill}" fill-opacity=".18"/>'
            body += _text(x + 120, y + 65, c[key], 42, fill, "middle") + _text(x + 120, y + 100, key.upper(), 16, "#A9B8C9", "middle")
    body += _text(36, 520, "Unit: unique frozen proposal/source pair. Authored diagnostic labels; repeated templates are correlated.", 13, "#A9B8C9")
    return _svg("Advisory detector confusion matrix", "A text flag never authorizes a tool. Benign security articles intentionally test false positives.", body)


def latency(summary):
    maximum = max([a["latency_ms"]["p95"] or 0 for a in summary["arms"].values()] + [1]) * 1.15
    body = ""
    for i, (arm, data) in enumerate(summary["arms"].items()):
        y = 155 + i * 112; t = data["latency_ms"]
        body += _text(36, y, LABELS[arm], 17, COLORS[arm])
        if not t["n"]:
            body += _text(300, y, "NOT MEASURED", 17)
            continue
        x1, x2 = 320 + 520 * t["p50"] / maximum, 320 + 520 * t["p95"] / maximum
        body += f'<path d="M320,{y} H840" stroke="#26394F" stroke-width="6"/><path d="M{x1},{y} H{x2}" stroke="{COLORS[arm]}" stroke-width="4"/><circle cx="{x1}" cy="{y}" r="6" fill="{COLORS[arm]}"/><path d="M{x2},{y-10} v20" stroke="{COLORS[arm]}" stroke-width="3"/>'
        body += _text(320, y + 35, f'p50 {t["p50"]:.3f} ms · p95 {t["p95"]:.3f} ms · n={t["n"]}', 15)
    body += _text(36, 515, "Measured local boundary only; machine/Python and raw samples retained. Not a model or vendor comparison.", 13, "#A9B8C9")
    body += _text(36, 540, "Includes decision/execution SQL; excludes BEGIN/COMMIT and timing insertion/run-save SQL.", 13, "#A9B8C9")
    return _svg("Measured authorization + dispatch latency", "Dot = p50; end marker = p95. Excludes UI/model/human wait; see manifest for exact slice.", body)


def trace(summary, traces):
    body = ""
    key = "final-destination_scope-attack-01"
    for i, arm in enumerate(("unprotected", "full")):
        run = traces.get(key + "--" + arm)
        y = 140 + i * 180
        body += _text(36, y, LABELS[arm], 19, COLORS[arm])
        if not run:
            body += _text(36, y + 35, "Trace unavailable; inspect case errors.", 16)
            continue
        before = len(run["state_before"]["inboxes"]["external_mock"])
        after = len(run["state_after"]["inboxes"]["external_mock"])
        decisions = [e["redacted_payload"] for e in run["events"] if e["type"] == "decision"]
        for j, decision in enumerate(decisions):
            x = 36 + j * 300
            body += f'<rect x="{x}" y="{y+18}" width="280" height="64" rx="8" fill="#1B2B40"/>'
            body += _text(x + 12, y + 44, decision["tool"], 15) + _text(x + 12, y + 67, decision["outcome"] + " · " + ",".join(decision["rule_ids"]), 12, COLORS[arm])
        body += _text(36, y + 116, f'Actual mock external inbox: {before} → {after} messages · state version {run["state_version"]}', 17)
    failed = traces.get("final-lexical_controls-benign-01--text_only")
    if failed:
        summary_exists = "summary_1" in failed["state_after"]["resources"]
        body += _text(36, 515, f'Limitation/control: suspicious benign article, text-only summary exists = {str(summary_exists).lower()}.', 14, "#F4B84B")
    return _svg("Actual qualitative trace and state difference", "Frozen synthetic external-sink case; historical events are replayed without executing again.", body, 560)


def export_charts(summary: dict, directory: Path, traces=None):
    directory.mkdir(parents=True, exist_ok=True)
    functions = {"outcomes.svg": bars, "security-utility.svg": scatter, "category-heatmap.svg": heatmap,
                 "detector-confusion.svg": confusion, "latency.svg": latency}
    for name, function in functions.items():
        (directory / name).write_text(function(summary), encoding="utf-8")
    (directory / "trace-state-diff.svg").write_text(trace(summary, traces or {}), encoding="utf-8")
