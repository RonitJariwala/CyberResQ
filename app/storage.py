"""Saves incidents in one SQLite file so they survive a restart. Not encrypted."""
import json
import os
import sqlite3
from contextlib import closing

from .config import ROOT


def connect():
    db = sqlite3.connect(os.environ.get("RECOVERY_DB", ROOT / "recovery.db"))
    db.execute("CREATE TABLE IF NOT EXISTS incidents (id TEXT PRIMARY KEY, body TEXT NOT NULL)")
    return db


def save(incident):
    with closing(connect()) as db, db:
        db.execute("INSERT OR REPLACE INTO incidents VALUES (?, ?)", (incident["id"], json.dumps(incident)))


def load(incident_id):
    with closing(connect()) as db:
        row = db.execute("SELECT body FROM incidents WHERE id = ?", (incident_id,)).fetchone()
    return json.loads(row[0]) if row else None


def load_all():
    with closing(connect()) as db:
        rows = db.execute("SELECT body FROM incidents ORDER BY rowid DESC").fetchall()
    return [json.loads(r[0]) for r in rows]


def delete(incident_id):
    with closing(connect()) as db, db:
        return db.execute("DELETE FROM incidents WHERE id = ?", (incident_id,)).rowcount > 0
