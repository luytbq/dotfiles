#!/usr/bin/env python3
"""Check 1: Structural overlap analysis on a .drawio XML file.
Usage: python3 check1_structural.py <file.drawio>
Exits 0 if clean, 1 if issues found (prints issues to stdout).
"""
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict

def parse_style(style_str):
    props = {}
    for part in style_str.split(';'):
        part = part.strip()
        if '=' in part:
            k, v = part.split('=', 1)
            props[k.strip()] = v.strip()
    return props

def check(filepath):
    try:
        tree = ET.parse(filepath)
    except ET.ParseError as e:
        print(f"ERROR: XML parse failed: {e}")
        return 1

    root = tree.getroot()
    issues = []
    nodes = {}   # id -> mxCell
    edges = []

    for cell in root.iter('mxCell'):
        cid = cell.get('id', '')
        if cell.get('vertex') == '1' and cid not in ('0', '1'):
            nodes[cid] = cell
        if cell.get('edge') == '1':
            edges.append(cell)

    # Check duplicate IDs
    all_ids = [c.get('id', '') for c in root.iter('mxCell')]
    seen = set()
    for cid in all_ids:
        if cid and cid in seen and cid not in ('0', '1'):
            issues.append(f"DUPLICATE ID: {cid}")
        seen.add(cid)

    # Check edge source/target exist
    for edge in edges:
        eid = edge.get('id', '?')
        src = edge.get('source', '')
        tgt = edge.get('target', '')
        if src and src not in nodes:
            issues.append(f"EDGE {eid}: source '{src}' not found")
        if tgt and tgt not in nodes:
            issues.append(f"EDGE {eid}: target '{tgt}' not found")

    # Check edges missing exit/entry hints
    for edge in edges:
        eid = edge.get('id', '?')
        style = parse_style(edge.get('style', ''))
        src = edge.get('source', '')
        tgt = edge.get('target', '')
        if src and tgt:  # only check edges with both endpoints
            has_exit = 'exitX' in style or 'exitY' in style
            has_entry = 'entryX' in style or 'entryY' in style
            if not has_exit or not has_entry:
                issues.append(f"EDGE {eid} ({edge.get('value','')!r}): missing exit/entry hints — risk of auto-route overlap")

    # Check multiple edges from same source sharing the same exitX
    exit_groups = defaultdict(list)
    for edge in edges:
        src = edge.get('source', '')
        style = parse_style(edge.get('style', ''))
        exit_x = style.get('exitX', '')
        exit_y = style.get('exitY', '')
        if src and exit_x:
            exit_groups[(src, exit_x, exit_y)].append(edge.get('id', '?'))

    for (src, ex, ey), eids in exit_groups.items():
        if len(eids) > 1:
            issues.append(
                f"OVERLAP RISK: edges {eids} all exit node '{src}' at exitX={ex} exitY={ey} — offset exitY (use 0.25 / 0.75)"
            )

    # Check multiple edges into same target sharing the same entryX
    entry_groups = defaultdict(list)
    for edge in edges:
        tgt = edge.get('target', '')
        style = parse_style(edge.get('style', ''))
        entry_x = style.get('entryX', '')
        entry_y = style.get('entryY', '')
        if tgt and entry_x:
            entry_groups[(tgt, entry_x, entry_y)].append(edge.get('id', '?'))

    for (tgt, enx, eny), eids in entry_groups.items():
        if len(eids) > 1:
            issues.append(
                f"OVERLAP RISK: edges {eids} all enter node '{tgt}' at entryX={enx} entryY={eny} — offset entryY (use 0.25 / 0.75)"
            )

    # Check cross-lane edges (parent=c1 or outer container) missing waypoints
    # Heuristic: edge whose source and target have very different x positions
    # but no Array/mxPoint waypoints defined
    for edge in edges:
        eid = edge.get('id', '?')
        geo = edge.find('mxGeometry')
        if geo is None:
            continue
        has_waypoints = geo.find('Array') is not None
        src = edge.get('source', '')
        tgt = edge.get('target', '')
        if not src or not tgt or has_waypoints:
            continue
        src_cell = nodes.get(src)
        tgt_cell = nodes.get(tgt)
        if src_cell is None or tgt_cell is None:
            continue
        src_geo = src_cell.find('mxGeometry')
        tgt_geo = tgt_cell.find('mxGeometry')
        if src_geo is None or tgt_geo is None:
            continue
        try:
            sx = float(src_geo.get('x', 0))
            tx = float(tgt_geo.get('x', 0))
            if abs(sx - tx) > 400:
                issues.append(
                    f"EDGE {eid}: crosses 2+ lanes (|dx|={abs(sx-tx):.0f}px) with no waypoints — add intermediate mxPoint"
                )
        except ValueError:
            pass

    if issues:
        print(f"Check 1 found {len(issues)} issue(s):")
        for i, iss in enumerate(issues, 1):
            print(f"  {i}. {iss}")
        return 1

    print("Check 1 passed: no structural overlap issues found.")
    return 0

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print("Usage: python3 check1_structural.py <file.drawio>")
        sys.exit(1)
    sys.exit(check(sys.argv[1]))
