# Swimlane Flow - XML Reference

## File wrapper

```xml
<mxfile host="app.diagrams.net">
  <diagram id="UNIQUE_ID" name="PAGE_NAME">
    <mxGraphModel grid="1" page="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" pageScale="1" pageWidth="850" pageHeight="1100" math="0" shadow="0">
      <root>
        <mxCell id="0" />
        <mxCell id="1" parent="0" />
        <!-- all nodes and edges -->
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
```

Use short deterministic IDs: `c1` (outer container), `l1`, `l2`... (lanes), `n1`, `n2`... (nodes), `e1`, `e2`... (edges).

## Outer container swimlane

```xml
<mxCell id="c1" parent="1"
  style="swimlane;html=1;childLayout=stackLayout;startSize=20;rounded=0;shadow=0;comic=0;labelBackgroundColor=none;strokeWidth=1;fontFamily=Verdana;fontSize=12;align=center;"
  value="FLOW TITLE" vertex="1">
  <mxGeometry height="TOTAL_HEIGHT" width="TOTAL_WIDTH" x="40" y="40" as="geometry" />
</mxCell>
```

- `TOTAL_WIDTH` = sum of all lane widths
- `TOTAL_HEIGHT` = (max steps across all lanes) x 80 + 80

## Inner swimlane (one per lane)

```xml
<mxCell id="l1" parent="c1"
  style="swimlane;html=1;startSize=20;fontFamily=Verdana;fontSize=12;"
  value="LANE NAME" vertex="1">
  <mxGeometry height="LANE_HEIGHT" width="LANE_WIDTH" x="X_OFFSET" y="20" as="geometry" />
</mxCell>
```

- Default `LANE_WIDTH`: 200px. Use 240px if node labels exceed 20 chars.
- `X_OFFSET`: cumulative sum of all previous lanes' widths (first lane = 0).
- `LANE_HEIGHT` = `TOTAL_HEIGHT` - 20

## Node types (children of their lane)

**Start / End ellipse:**
```xml
<mxCell id="n1" parent="l1"
  style="ellipse;whiteSpace=wrap;html=1;aspect=fixed;fontFamily=Verdana;fontSize=12;"
  value="Start" vertex="1">
  <mxGeometry height="70" width="70" x="65" y="30" as="geometry" />
</mxCell>
```

**Process box (rectangle):**
```xml
<mxCell id="n2" parent="l1"
  style="whiteSpace=wrap;html=1;fontFamily=Verdana;fontSize=12;"
  value="Step description" vertex="1">
  <mxGeometry height="60" width="140" x="30" y="Y" as="geometry" />
</mxCell>
```

**Decision (diamond):**
```xml
<mxCell id="n3" parent="l1"
  style="rhombus;whiteSpace=wrap;html=1;fontFamily=Verdana;fontSize=12;"
  value="Condition?" vertex="1">
  <mxGeometry height="80" width="80" x="60" y="Y" as="geometry" />
</mxCell>
```

**Highlighted node (only when user requests color):**
```xml
<mxCell id="n4" parent="l1"
  style="whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;fontFamily=Verdana;fontSize=12;"
  value="Special Step" vertex="1">
  <mxGeometry height="60" width="140" x="30" y="Y" as="geometry" />
</mxCell>
```

## Node label rules

- Avoid a single long token with no spaces, e.g. `Class.method(arg_name)` or `Invoices.createInvoice(merchant_data)`. `whiteSpace=wrap` can only break a line on spaces, so an unbreakable token overflows the node box horizontally and collides with adjacent edge labels or nodes.
- Fix: keep the code identifier but wrap it in spaced Vietnamese prose so the line can break - "Tao invoice tu merchant_data (Invoices.createInvoice)" instead of the bare call. Or widen the node enough to hold the whole token on one line.
- Rule of thumb: every node label should contain at least one space roughly every 18-20 characters; if it does not, rephrase or widen.

## Layout - Y coordinates within a lane

- Start ellipse: y=30
- Each subsequent node: y = previous_node_y + previous_node_height + 20
- Node heights: ellipse=70, rectangle=60, diamond=80
- Nodes logically "at the same level" across different lanes should share the same y value.

## Edges

Always include `exitX`, `exitY`, `entryX`, `entryY` on every edge with both endpoints. Never rely on draw.io auto-routing.

**Within the same lane, downward** (parent = lane id):
```xml
<mxCell id="e1" parent="l1"
  style="edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;exitX=0.5;exitY=1;exitDx=0;exitDy=0;entryX=0.5;entryY=0;entryDx=0;entryDy=0;"
  source="SOURCE_ID" target="TARGET_ID" value="label" edge="1">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
```

**Cross-lane forward edge** (target is to the right, parent = outer container `c1`):
```xml
<mxCell id="e2" parent="c1"
  style="edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=0;entryY=0.5;entryDx=0;entryDy=0;"
  source="SOURCE_ID" target="TARGET_ID" value="" edge="1">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
```

**Cross-lane backward edge** ("no" branch going left, parent = `c1`):
```xml
<mxCell id="e3" parent="c1"
  style="edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;"
  source="SOURCE_ID" target="TARGET_ID" value="no" edge="1">
  <mxGeometry relative="1" as="geometry" />
</mxCell>
```

**Cross-lane backward edge crossing 2+ lanes** (add waypoint):
```xml
<mxCell id="e4" parent="c1"
  style="edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;exitX=0;exitY=0.25;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;"
  source="SOURCE_ID" target="TARGET_ID" value="no" edge="1">
  <mxGeometry relative="1" as="geometry">
    <Array as="points">
      <mxPoint x="SOURCE_LANE_LEFT_X_MINUS_30" y="SOURCE_NODE_CENTER_Y" />
    </Array>
  </mxGeometry>
</mxCell>
```

**Dashed edge** (async - add `dashed=1;` to any style above):
```xml
style="...;dashed=1;"
```

**When 2 edges exit the same side of a node:**
- Edge 1: `exitY=0.25`
- Edge 2: `exitY=0.75`

**When 2 edges enter the same side of a node:**
- Edge 1: `entryY=0.25`
- Edge 2: `entryY=0.75`

**Never share a side between an incoming and an outgoing edge.** If a node already has an edge entering one side, route outgoing edges out a different side - even when the destination node sits in that direction. Example: a node receives error branches on its left; its own response edge must NOT exit left toward a left-hand target - exit the bottom (or top) and route around. Incoming and outgoing arrows on the same side overlap and look like one stub.

**Vertical edges running inside a lane** (error branches converging to one node, returns travelling up/down a lane): pin the vertical run with TWO waypoints at the same track x - one at the top of the run, one at the bottom - so the router keeps it on a fixed track instead of drifting:
```xml
<mxGeometry relative="1" as="geometry">
  <Array as="points">
    <mxPoint x="TRACK_X" y="TOP_Y" />
    <mxPoint x="TRACK_X" y="BOTTOM_Y" />
  </Array>
</mxGeometry>
```
- `TRACK_X` must clear the swimlane border: keep at least 15px from the lane edge so the line never sits on the pool/lane border.
- Multiple vertical edges in the same gutter get distinct tracks ≥15px apart (e.g. x=20, 35, 50), and enter the shared target at staggered `entryY` (0.2 / 0.5 / 0.8) matching track order so their short horizontal entry segments don't cross.
- For an edge crossing INTO an adjacent lane, put its vertical track in the gutter of the lane it ends in (≥15px from that lane's border), not on the boundary between the two lanes.

**When 2+ edges from one decision fan out to the next lane** (e.g. a "network?" diamond branching to several PSP nodes): their labels otherwise pile up at the lane boundary. Give each edge its own horizontal track:
- Route each on a distinct y-level, spaced at least 60px apart, with a waypoint in the gutter just before the boundary - `<mxPoint x="GUTTER_X" y="TRACK_Y" />`.
- Nudge labels apart along the edge with the geometry x offset (-1 = source end, +1 = target end), e.g. `<mxGeometry x="-0.4" relative="1" as="geometry">`.
- Keep the per-edge `exitY` staggered (0.25 / 0.5 / 0.75) so the lines leave the diamond at different heights too.

## Style quick reference

| Element | Key style |
|---|---|
| Outer container | `swimlane;childLayout=stackLayout;startSize=20` |
| Lane | `swimlane;startSize=20` |
| Rectangle | `whiteSpace=wrap;html=1` |
| Diamond | `rhombus;whiteSpace=wrap;html=1` |
| Ellipse | `ellipse;whiteSpace=wrap;html=1;aspect=fixed` |
| Sync edge | `edgeStyle=orthogonalEdgeStyle;rounded=0` |
| Async edge | same + `dashed=1` |
| Highlight fill | `fillColor=#dae8fc;strokeColor=#6c8ebf` |
| Font (all) | `fontFamily=Verdana;fontSize=12` |
| Default colors | black stroke, white fill (omit fillColor/strokeColor) |
