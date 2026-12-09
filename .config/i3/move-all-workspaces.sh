#!/bin/sh
# Dồn mọi workspace sang một màn hình, giữ nguyên số workspace.
# usage: move-all-workspaces.sh <output>   (vd: eDP-1, HDMI-1)
out="$1"
[ -n "$out" ] || exit 1
cur=$(i3-msg -t get_workspaces | jq -r '.[] | select(.focused) | .name')
cmd=""
for ws in $(i3-msg -t get_workspaces | jq -r '.[].name'); do
    cmd="$cmd workspace \"$ws\"; move workspace to output $out;"
done
i3-msg -q "$cmd workspace \"$cur\""
