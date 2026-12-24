"""Read-only evidence collection on Windows. Needs osquery (osqueryi on PATH).

NOT YET TESTED on a real Windows machine. Use it only in your own test VM.

  On the clean VM:       python collect_windows.py baseline baseline.json
  After the test attack: python collect_windows.py collect evidence.json --baseline baseline.json

It cannot see which program read the browser's saved passwords. That needs
Windows file auditing (event 4663), which is a good next feature for Person A.
"""
import argparse
import json
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROCESSES = ("SELECT DISTINCT p.name, p.path, a.result FROM processes p "
             "JOIN authenticode a ON a.path = p.path WHERE a.result != 'trusted';")
STARTUP = "SELECT name, path, source FROM startup_items;"
PROGRAMS = {".exe", ".msi", ".bat", ".cmd", ".ps1", ".vbs", ".js", ".scr"}


def osquery(sql):
    out = subprocess.run(["osqueryi", "--json", sql], capture_output=True, text=True, check=True, timeout=120)
    return json.loads(out.stdout)


def program_name(command):
    """'"C:\\Apps\\Tool.exe" /quiet' becomes 'Tool.exe', so evidence about one program links up."""
    found = re.search(r'([^\\/"]+\.(?:exe|msi|bat|cmd|ps1|vbs|js|scr))\b', command, re.I)
    return found.group(1) if found else (command.strip()[:200] or "unknown")


def startup_key(row):
    return "|".join(row.get(k, "") for k in ("name", "path", "source")).casefold()


def build_evidence(processes, startup, downloads, baseline, now):
    """Pure function, so it can be tested without Windows."""
    items = []

    def add(time, meaning, source, kind, actor, detail):
        items.append({"id": f"E{len(items) + 1:03d}", "time": time, "time_meaning": meaning,
                      "source": source, "type": kind, "actor": actor[:200], "detail": detail[:500]})

    for d in downloads:
        add(d["time"], "happened_at", "downloads_folder", "file_download", d["name"],
            f"{d['name']} was saved to the Downloads folder")
    for p in processes:
        if p["path"].casefold() not in baseline["processes"]:
            add(now, "collected_at", "running_processes", "untrusted_process", program_name(p["path"]),
                f"{p['name']} is running from {p['path']} (signature: {p['result']})")
    for s in startup:
        if startup_key(s) not in baseline["startup"]:
            add(now, "collected_at", "startup_items", "new_startup_item", program_name(s["path"]),
                f"{s['name']} now starts with Windows from {s['path']}")
    return items


def recent_downloads(days):
    folder, since = Path.home() / "Downloads", datetime.now(timezone.utc) - timedelta(days=days)
    found = []
    for f in folder.iterdir() if folder.is_dir() else []:
        if f.is_file() and f.suffix.lower() in PROGRAMS:
            when = datetime.fromtimestamp(f.stat().st_mtime, timezone.utc)
            if when >= since:
                found.append({"name": f.name, "time": when.isoformat()})
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("mode", choices=["baseline", "collect"])
    parser.add_argument("output")
    parser.add_argument("--baseline", help="baseline file (required for collect)")
    parser.add_argument("--days", type=int, default=7, help="how far back to look in Downloads")
    args = parser.parse_args()
    if args.mode == "collect" and not args.baseline:
        parser.error("collect needs --baseline, or normal programs would look suspicious")

    processes, startup = osquery(PROCESSES), osquery(STARTUP)
    if args.mode == "baseline":
        result = {"processes": sorted(p["path"].casefold() for p in processes),
                  "startup": sorted(startup_key(s) for s in startup)}
    else:
        baseline = json.loads(Path(args.baseline).read_text(encoding="utf-8"))
        result = build_evidence(processes, startup, recent_downloads(args.days), baseline,
                                datetime.now(timezone.utc).isoformat())
    Path(args.output).write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(f"Saved {args.output}")


if __name__ == "__main__":
    main()
