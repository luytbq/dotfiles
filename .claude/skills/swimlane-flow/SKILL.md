---
name: swimlane-flow
description: Create a cross-functional swimlane flowchart .drawio file in the house style (Verdana 12, black/white default, orthogonal edges). Use when the user wants to diagram a multi-service API flow, business process flow, or any process that spans multiple actors/systems. Triggers: "swimlane", "flow diagram", "API flow", "cross-functional", "sơ đồ luồng", "swimlane diagram".
---

# Swimlane Flow Diagram Skill

Generate a cross-functional swimlane flowchart and write it as a `.drawio` file to the working directory.

## Quick start

```
User: "Tạo sơ đồ luồng thanh toán: Client gọi API, WSP validate, MSP xử lý, PSP gọi bank"
--> Claude hỏi thêm về steps/decisions trong từng lane
--> Claude show outline để confirm
--> Ghi file ./payment-flow.drawio
```

## Workflow

1. Ask the user to describe their flow briefly.
2. Ask one clarifying question at a time until you know:
   - (mandatory) Lane names in left-to-right order
   - (mandatory) Steps in each lane, decisions, and branches
3. **Plan layout** before writing the outline (see Layout Planning below).
4. Show plain-text outline + lane widths and ask:
   - Confirm the flow is correct
   - For any dense lane (many steps): "Lane X có N steps — muốn dàn ngang để giảm chiều cao không?"
5. Wait for explicit confirmation, then generate XML (see [XML-REFERENCE.md](XML-REFERENCE.md)).
6. Write file to working directory as `<flow-name>.drawio`.
7. **Check 1** - run structural validation:
   ```
   SKILL_DIR=$(find ~/.claude/skills -name "check1_structural.py" | head -1)
   python3 "$SKILL_DIR" <file.drawio>
   ```
   If issues found: fix XML, rewrite file, run Check 1 again.
8. **Check 2** (only if Check 1 passes) - visual validation:
   - Verify drawio CLI available: `which drawio || echo "NOT FOUND"`. If not found, skip Check 2 and note it.
   - Export PNG to scratchpad (use the session scratchpad dir from environment, not /tmp):
     `drawio -x -f png -s 2 -t -o "$SCRATCHPAD/check2.png" <file.drawio>`
   - Spawn subagent with the PNG image and this prompt:
     > "Look at this swimlane flowchart. List every place where edges (arrows) visually overlap or cross each other in a confusing way. For each issue describe: which area of the diagram (which lane, which step), and what the edges are doing. Be specific."
   - If subagent reports overlaps: fix XML, rewrite file, go back to Check 1.
   - Max 2 full Check 1 + Check 2 cycles. If still overlapping after 2 cycles, report remaining issues to user.
9. Report done with filename and any unresolved issues.

## Inference Rules

- Dashed edge: user mentions "async", "event", "IPN", "callback", "background", "bất đồng bộ"
- Highlighted node (blue `#dae8fc`): only when user explicitly says "special", "nổi bật", or names a color
- Edge labels: use user's exact yes/no text; empty if not mentioned
- Always add Start ellipse at entry point and End/Response ellipse at terminal

## Layout Planning (Step 3)

Before writing the outline, calculate layout for each lane:

### Node width
- Label ≤15 chars: node_width = 120px
- Label 16-25 chars: node_width = 160px
- Label >25 chars: node_width = 200px

### Horizontal rows in a lane
A lane can have multiple nodes on the same horizontal row when:
- A **branch** (yes/no from diamond) creates two parallel paths in the same lane
- The user explicitly requests horizontal spreading of dense lanes (asked in step 4)

`max_row_width` = widest horizontal row in that lane = sum of node widths in that row + 20px gap between nodes.

### Side gaps (depend on how many edges run vertically down the lane)
A lane needs a clear left and right gutter for any edge that runs vertically inside it (error branches converging to one node, returns travelling up/down the lane). Size each gutter by how many vertical edges it carries - the more edges, the wider the gutter:

`gutter = border_clearance(15px) + N_vertical_edges × 15px + node_clearance(15px)`

Count left-side and right-side vertical edges separately - the two gutters are usually asymmetric (e.g. 3 error edges down the left, 0 down the right). A side with no vertical edges only needs a small gutter (~30px).

### Lane width
`lane_width = left_gutter + max_row_width + right_gutter` (and at least 160px). `max_row_width` already includes inter-node gaps; the gutters are the extra room for vertical edge tracks, on top of it.

### Total container
`TOTAL_WIDTH = sum of lane_widths`, `TOTAL_HEIGHT = (tallest lane step count) × 80 + 100`

## Edge Routing Rules

See [XML-REFERENCE.md](XML-REFERENCE.md) for full XML snippets.

**Determine exit/entry side by target lane direction:**

| Case | exitX | exitY | entryX | entryY |
|---|---|---|---|---|
| Forward (target lane is to the right) | 1 | 0.5 | 0 | 0.5 |
| Backward (target lane is to the left) | 0 | 0.5 | 1 | 0.5 |
| Same lane, downward | 0.5 | 1 | 0.5 | 0 |
| "yes" from diamond, same lane down | 0.5 | 1 | 0.5 | 0 |
| "yes" from diamond, target right | 1 | 0.5 | 0 | 0.5 |
| "no" from diamond | determined by target lane direction (rows above) | | | |

**When 2+ edges share the same exit side of a node:**
- First edge: use `exitY=0.25`
- Second edge: use `exitY=0.75`

**When 2+ edges share the same entry side of a node:**
- First edge: use `entryY=0.25`
- Second edge: use `entryY=0.75`

**Waypoint rule:** for leftward edges crossing 2+ lanes, add one `mxPoint` at `x = source_lane_left_x - 30, y = source_node_center_y`.
