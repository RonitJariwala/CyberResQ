from app.analysis import find_claims
from app.models import Evidence
from collector.collect_windows import build_evidence, program_name, startup_key

NOW = "2026-01-10T15:00:00+00:00"
NORMAL = {"name": "Chat", "path": r"C:\Apps\chat.exe", "source": "Run"}
BAD = {"name": "Updater", "path": r'"C:\Users\Sam\Downloads\Free Game.exe" /quiet', "source": "Run"}


def test_program_name():
    assert program_name(BAD["path"]) == "Free Game.exe"
    assert program_name("") == "unknown"


def test_only_new_things_become_evidence_and_they_link_up():
    baseline = {"processes": [], "startup": [startup_key(NORMAL)]}
    found = build_evidence(
        [{"name": "Free Game.exe", "path": r"C:\Users\Sam\Downloads\Free Game.exe", "result": "missing"}],
        [NORMAL, BAD], [{"name": "Free Game.exe", "time": NOW}], baseline, NOW)
    assert [e["type"] for e in found] == ["file_download", "untrusted_process", "new_startup_item"]
    for e in found:
        Evidence(**e)
    assert {c["rule"]: c["confidence"] for c in find_claims(found)} == {
        "malware_ran": "confirmed", "persistence": "likely"}
