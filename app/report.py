"""A printable incident report for a bank, insurer, police or an expert."""
from html import escape as h

TIME_NOTE = {"collected_at": " (when collected)", "reported_at": " (when reported)"}


def build_report(i):
    def rows(items):
        return "".join(f"<tr>{''.join(f'<td>{h(str(c))}</td>' for c in r)}</tr>" for r in items)

    def table(heads, items):
        return f"<table><tr>{''.join(f'<th>{x}</th>' for x in heads)}</tr>{rows(items)}</table>"

    s = i["severity"]
    practice = "<p><b>Practice incident. The attack below is made up.</b></p>" if i["practice"] else ""
    return f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>Incident report</title>
<style>body{{font:16px/1.5 Verdana,sans-serif;max-width:820px;margin:32px auto;padding:0 20px;color:#111;background:#fff}}
table{{width:100%;border-collapse:collapse}}td,th{{text-align:left;vertical-align:top;border-top:1px solid #999;padding:6px 10px 6px 0;overflow-wrap:break-word}}h2{{margin-top:32px}}</style>
<h1>Incident report</h1>{practice}
<p>Reference {h(i['id'])}. Opened {h(i['created'][:16].replace('T', ' '))} UTC. Current stage: {h(i['stage'])}.</p>
<p>In the person's words: {h(i['user_report'] or 'No description given')}</p>
<p>Severity: {h(s['level'])} ({s['score']} of 100). {h(' '.join(s['reasons']))}</p>
<h2>Findings</h2>{table(['Confidence', 'Finding', 'Evidence', 'MITRE ATT&amp;CK'],
    [(c['confidence'], c['text'], ', '.join(c['evidence']), c['attack']) for c in i['claims']])}
<h2>Accounts at risk, in order</h2>{table(['Account', 'Risk', 'Why'],
    [(a['label'], a['risk'], a['reason']) for a in i['map']['accounts']])}
<h2>Timeline (UTC)</h2>{table(['Time', 'Evidence', 'Source', 'Detail'],
    [(e['time'][:19].replace('T', ' ') + TIME_NOTE.get(e.get('time_meaning'), ''), e['id'], e['source'], e['detail'])
     for e in i['timeline']])}
<h2>Recovery steps</h2>{table(['Status', 'Step'],
    [('Marked done' if p['done'] else 'Not done', p['title']) for p in i['plan']])}
<h2>Limits of this report</h2><p>It was made automatically from the evidence listed above. Attackers can
delete or fake logs, and missing evidence does not mean nothing happened. Risk levels are rankings, not
probabilities. A qualified person should review it before anyone relies on it.</p></html>"""
