#!/usr/bin/env python3
"""Usage: move-in-workspace.sh left|right

Same as "i3-msg move left|right", except that a container i3 would push out of
its workspace (onto the workspace visible on the neighbouring output) stays
put instead.

The escape check mirrors tree_move() in i3's src/move.c: walk up to the
nearest ancestor whose orientation matches the direction. If that is the
direct parent and there is no sibling on that side, i3 retries one level
higher, except when the parent is the workspace itself: then the container
leaves for the neighbouring output. Running out of matching ancestors also
means leaving the workspace. Window positions on screen cannot be used
instead, because tabs in a tabbed container all share the same rect.
"""
import json
import subprocess
import sys

HORIZONTAL_LAYOUTS = {"splith", "tabbed"}


def find_path(node, path):
    path = path + [node]
    if node.get("focused"):
        return path
    for child in node.get("nodes", []) + node.get("floating_nodes", []):
        found = find_path(child, path)
        if found:
            return found
    return None


def horizontal_ancestor(path, index):
    """Nearest ancestor of path[index] with horizontal orientation, stopping at the workspace."""
    for i in range(index - 1, -1, -1):
        node = path[i]
        if node["layout"] in HORIZONTAL_LAYOUTS:
            return i
        if node["type"] == "workspace":
            return None
    return None


def leaves_workspace(path, direction):
    con = len(path) - 1
    if path[con]["type"] in ("workspace", "floating_con") or path[con - 1]["type"] == "floating_con":
        return False
    index = horizontal_ancestor(path, con)
    while index is not None and index == con - 1:
        siblings = [n["id"] for n in path[index]["nodes"]]
        pos = siblings.index(path[con]["id"])
        if (direction == "left" and pos > 0) or (direction == "right" and pos < len(siblings) - 1):
            return False
        if path[index]["type"] == "workspace":
            return True
        index = horizontal_ancestor(path, index)
    return index is None


def main():
    direction = sys.argv[1] if len(sys.argv) > 1 else ""
    if direction not in ("left", "right"):
        sys.exit("usage: move-in-workspace.sh left|right")
    tree = json.loads(subprocess.check_output(["i3-msg", "-t", "get_tree"]))
    path = find_path(tree, [])
    if path and leaves_workspace(path, direction):
        return
    subprocess.run(["i3-msg", "-q", "move", direction], check=False)


if __name__ == "__main__":
    main()
