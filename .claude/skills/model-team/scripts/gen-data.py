"""Dựng R/viz/data.json cho trang quan sát của đội.

Dùng: python3 gen-data.py <R>

Đọc giờ chạy từ <R>-sealed/runs.tsv (file này không có cột model), không đọc mapping.tsv:
dữ liệu ra chỉ có mật danh, để phiên điều phối vẫn không biết model khi đọc data.json.
Đọc meta (tiêu đề, giới thiệu, tên từng việc) từ R/meta.json, nhãn và từ ngữ của loại công việc
từ R/kind.json. Định dạng đầu ra mà script này đọc: core/protocol.md. Job T (chạy thử) bị bỏ qua.
"""
import glob
import json
import os
import re
import sys

R = os.path.abspath(sys.argv[1])
S = R + '-sealed'
OUT = os.path.join(R, 'out')
ID = r'[A-Za-z0-9]+-[A-Za-z]+(?:-N)?-\d+'
HEAD = r'### (' + ID + r') \[([^\]]+)\] (.*)'


def job_of(code):
    return code.split('-')[0]


def sections(text, head_re):
    """Tách các khối mở đầu bằng heading khớp head_re, trả {id: (sev, title, body)}."""
    res = {}
    for p in re.split(r'(?m)^(?=### )', text):
        m = re.match(head_re, p)
        if m:
            res[m.group(1)] = (m.group(2), m.group(3).strip(), p.split('\n', 1)[1].strip() if '\n' in p else '')
    return res


def table_rows(text, section):
    m = re.search(r'(?ms)^## ' + re.escape(section) + r'.*?\n(.*?)(?=^## |\Z)', text)
    rows = []
    if not m:
        return rows
    for ln in m.group(1).splitlines():
        if ln.startswith('|') and not re.match(r'^\|\s*:?-', ln):
            cells = [c.strip() for c in ln.strip().strip('|').split('|')]
            if cells and cells[0] not in ('ID', 'ID gốc'):
                rows.append(cells)
    return rows


meta = json.load(open(os.path.join(R, 'meta.json'), encoding='utf-8'))
runs = []
for ln in open(os.path.join(S, 'runs.tsv'), encoding='utf-8'):
    p = ln.rstrip('\n').split('\t')
    if len(p) < 6 or job_of(p[1]) == 'T':
        continue
    rnd, code, attempt, start, end, status = p[:6]
    job = job_of(code)
    runs.append({'code': code, 'job': 'FINAL' if job.startswith('FINAL') else job,
                 'round': 3 if job.startswith('FINAL') else int(rnd), 'attempt': int(attempt),
                 'status': status, 'start': start, 'end': end if status == 'OK' else None,
                 'note': p[6] if len(p) > 6 else ''})

findings, verdicts, selfrev = [], [], []
for f in sorted(glob.glob(os.path.join(OUT, '*.md'))):
    code = os.path.basename(f)[:-3]
    if code.startswith('FINAL') or job_of(code) == 'T':
        continue
    for fid, (sev, title, body) in sections(open(f, encoding='utf-8').read(), HEAD).items():
        findings.append({'id': fid, 'code': code, 'job': job_of(code), 'round': 1, 'sev': sev, 'title': title, 'body': body})

for f in sorted(glob.glob(os.path.join(OUT, 'r2', '*.md'))):
    code = os.path.basename(f)[:-3]
    text = open(f, encoding='utf-8').read()
    for c in table_rows(text, 'Đánh giá'):
        if len(c) >= 4:
            verdicts.append({'from': code, 'target': c[0].strip('`'), 'verdict': c[1], 'level': c[2], 'reason': c[3]})
    for c in table_rows(text, 'Xét lại'):
        if len(c) >= 3:
            selfrev.append({'code': code, 'target': c[0].strip('`'), 'decision': c[1], 'reason': c[2]})
    for fid, (sev, title, body) in sections(text, HEAD).items():
        findings.append({'id': fid, 'code': code, 'job': job_of(code), 'round': 2, 'sev': sev, 'title': title, 'body': body})

final = {'kept': [], 'confirm': [], 'rejected': [], 'summary': ''}
ff = sorted(glob.glob(os.path.join(OUT, 'FINAL*.md')), key=os.path.getmtime)
if ff:
    text = open(ff[-1], encoding='utf-8').read()
    m = re.search(r'(?ms)^## Tóm tắt\n(.*?)(?=^## )', text)
    final['summary'] = m.group(1).strip() if m else ''
    for fid, (sev, title, body) in sections(text, r'### (F\d+) \[([^\]]+)\] (.*)').items():
        src = re.search(r'- ID gốc: (.*)', body)
        final['kept'].append({'id': fid, 'sev': sev, 'title': title, 'body': body,
                              'sources': re.findall(ID, src.group(1)) if src else []})
    for c in table_rows(text, 'Cần xác nhận'):
        if len(c) >= 5:
            final['confirm'].append({'id': c[0], 'issue': c[1], 'need': c[2], 'impact': c[3], 'sources': re.findall(ID, c[4])})
    for c in table_rows(text, 'Đã bác bỏ'):
        if len(c) >= 2:
            final['rejected'].append({'ids': c[0], 'sources': re.findall(ID, c[0]), 'reason': c[1]})

jobs = meta.get('jobs') or {}
for r in runs:
    if r['job'] != 'FINAL':
        jobs.setdefault(r['job'], r['job'])
meta['jobs'] = jobs
meta['kind'] = json.load(open(os.path.join(R, 'kind.json'), encoding='utf-8'))
data = {'meta': meta, 'runs': runs, 'findings': findings, 'verdicts': verdicts, 'selfrev': selfrev, 'final': final}
json.dump(data, open(os.path.join(R, 'viz', 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('runs', len(runs), 'findings', len(findings), 'verdicts', len(verdicts), 'selfrev', len(selfrev),
      'kept', len(final['kept']), 'confirm', len(final['confirm']), 'rejected', len(final['rejected']))
