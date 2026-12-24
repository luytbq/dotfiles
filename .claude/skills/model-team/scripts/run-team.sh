#!/usr/bin/env bash
# Chạy một việc của đội trên nhiều họ model. Mỗi họ nhận một mật danh xáo ngẫu nhiên;
# bảng mật danh-model, log thô và giờ chạy chỉ nằm trong <R>-sealed, phiên điều phối không
# đọc thư mục đó.
#
# Dùng:
#   run-team.sh <R> <job> <prompt-template>            vòng 1, hoặc FINAL
#   run-team.sh <R> --round2 <job> <prompt-template>   vòng 2, phản biện chéo
#
#   R: thư mục làm việc chung do init.sh dựng. Quyền đọc từ R/perm:
#     read: chỉ đọc, cwd là R.
#     full: được chạy shell, ghi file, gọi server; mỗi mật danh có cwd riêng R/work/<mật danh>.
#   job: chữ và số, không có dấu gạch (A, B, C, FINAL, T). Là tiền tố của mật danh.
#   Trong template: {{CODENAME}} --> mật danh, {{R}} --> đường dẫn R, {{OTHERS}} --> đường dẫn
#   kết quả vòng 1 của các mật danh khác cùng job.
#
# Vòng 2 chạy lại từng mật danh của lượt vòng 1 gần nhất của job trên đúng model cũ.
# Kết quả: R/out/<mật danh>.md (vòng 2: R/out/r2/), đã che tên model. stdout chỉ in mật danh
# kèm OK hoặc FAIL.
#
# Biến môi trường:
#   MODELS="claude-opus opencode agy"  họ model cho vòng 1 (FINAL luôn chỉ claude-opus)
#   ONLY="A-Lam A-Do"                  chỉ chạy các mật danh này (chạy lại lượt lỗi)
#   OPENCODE_MODEL                     model free của opencode (mặc định deepseek-v4.1-flash-free)
#   TIMEOUT                            giây cho mỗi lượt (mặc định 1200)
set -u
[[ $# -ge 3 ]] || { sed -n '2,25p' "$0"; exit 2; }
R="$(cd "$1" && pwd)" || exit 2; shift
SEALED="$R-sealed"
OUT="$R/out"
round=1
if [[ "$1" == --round2 ]]; then round=2; shift; OUT="$OUT/r2"; fi
job="$1"; tpl="$2"
[[ "$job" =~ ^[A-Za-z0-9]+$ ]] || { echo "job chỉ gồm chữ và số: $job" >&2; exit 2; }
[[ -f "$tpl" ]] || { echo "không thấy template: $tpl" >&2; exit 2; }
mkdir -p "$SEALED/raw" "$OUT"
touch "$SEALED/mapping.tsv" "$SEALED/runs.tsv"
TIMEOUT="${TIMEOUT:-1200}"
PERM="$(cat "$R/perm" 2>/dev/null || echo read)"
[[ "$PERM" == read || "$PERM" == full ]] || { echo "R/perm phải là read hoặc full" >&2; exit 2; }
REPOS=()
[[ -f "$R/repos.txt" ]] && mapfile -t REPOS < <(grep -v -e '^\s*#' -e '^\s*$' "$R/repos.txt")
add_dirs=(); for d in "${REPOS[@]}"; do add_dirs+=(--add-dir "$d"); done
if [[ $PERM == full ]]; then
  add_dirs+=(--add-dir "$R")
  claude_perm=(--allowedTools Read Grep Glob WebSearch Bash Write Edit --disallowedTools Agent NotebookEdit)
  acpx_perm=(--approve-all)
  agy_perm=(--dangerously-skip-permissions)
else
  claude_perm=(--allowedTools Read Grep Glob WebSearch --disallowedTools Write Edit NotebookEdit Bash Agent)
  acpx_perm=(--approve-reads --non-interactive-permissions deny)
  agy_perm=()
fi

if [[ $round -eq 2 ]]; then
  # mapping.tsv: giờ, mật danh, model, mã lượt. Lấy lượt vòng 1 gần nhất của job.
  batch="$(awk -F'\t' -v j="$job-" 'index($2,j)==1{b=$4} END{print b}' "$SEALED/mapping.tsv")"
  [[ -n "$batch" ]] || { echo "job $job chưa có vòng 1" >&2; exit 2; }
  models=(); picked=()
  while IFS=$'\t' read -r _t code model b; do
    [[ "$b" == "$batch" ]] && { models+=("$model"); picked+=("${code#"$job"-}"); }
  done < "$SEALED/mapping.tsv"
elif [[ -n "${ONLY:-}" ]] && grep -q "	$job-" "$SEALED/mapping.tsv" 2>/dev/null; then
  # Chạy lại lượt lỗi: dùng lại mật danh, model và mã lượt của lượt vòng 1 gần nhất,
  # để vòng 2 thấy đủ thành viên của job trong cùng một lượt.
  batch="$(awk -F'\t' -v j="$job-" 'index($2,j)==1{b=$4} END{print b}' "$SEALED/mapping.tsv")"
  models=(); picked=()
  while IFS=$'\t' read -r _t code model b; do
    [[ "$b" == "$batch" ]] && { models+=("$model"); picked+=("${code#"$job"-}"); }
  done < "$SEALED/mapping.tsv"
  rerun=1
else
  if [[ "$job" == FINAL* ]]; then models=(claude-opus)
  else read -r -a models <<<"${MODELS:-claude-opus opencode agy}"; fi
  names=(Lam Do Vang Luc Tim Cam Xam Nau Bac Hong Tram Ngoc)
  mapfile -t picked < <(printf '%s\n' "${names[@]}" | shuf -n "${#models[@]}")
  batch="$job.$(date +%s)"
fi

run_one() {
  local model="$1" prompt="$2" raw="$3" cwd="$4"
  case "$model" in
    claude-opus)
      (cd "$cwd" && timeout "$TIMEOUT" claude -p --model opus "${claude_perm[@]}" \
        "${add_dirs[@]}" < "$prompt" > "$raw.out" 2> "$raw.err") ;;
    opencode)
      timeout "$TIMEOUT" acpx --cwd "$cwd" "${acpx_perm[@]}" \
        --format quiet --timeout "$TIMEOUT" \
        --model "opencode/${OPENCODE_MODEL:-deepseek-v4.1-flash-free}" \
        opencode exec --file "$prompt" > "$raw.out" 2> "$raw.err" ;;
    agy)
      (cd "$cwd" && timeout "$TIMEOUT" agy --output-format json --print-timeout "${TIMEOUT}s" \
        "${agy_perm[@]}" "${add_dirs[@]}" -p "$(cat "$prompt")" > "$raw.json" 2> "$raw.err"; rc=$?
        # Lỗi của agy (kể cả hết hạn mức) nằm trong trường error, response khi đó là chuỗi rỗng.
        python3 -I -c 'import json,sys
d=json.load(open(sys.argv[1]))
if d.get("error"): sys.exit(d["error"])
t=d.get("result") or d.get("response") or d.get("text")
if not t: sys.exit("trả lời rỗng")
print(t)' \
          "$raw.json" > "$raw.out" 2>> "$raw.err"; exit $rc) ;;
    *) echo "model lạ: $model" > "$raw.err"; return 2 ;;
  esac
}

pids=(); codes=(); starts=()
for i in "${!models[@]}"; do
  code="$job-${picked[$i]}"
  if [[ -n "${ONLY:-}" && " $ONLY " != *" $code "* ]]; then continue; fi
  codes+=("$code"); starts+=("$(date '+%F %T')")
  [[ $round -eq 1 && -z "${rerun:-}" ]] && printf '%s\t%s\t%s\t%s\n' "${starts[-1]}" "$code" "${models[$i]}" "$batch" >> "$SEALED/mapping.tsv"
  others=""
  for j in "${!models[@]}"; do [[ $j -ne $i ]] && others+="$R/out/$job-${picked[$j]}.md "; done
  raw="$SEALED/raw/$code.r$round"
  sed -e "s/{{CODENAME}}/$code/g" -e "s#{{OTHERS}}#$others#g" -e "s#{{R}}#$R#g" "$tpl" > "$raw.prompt"
  cwd="$R"; [[ $PERM == full ]] && { cwd="$R/work/$code"; mkdir -p "$cwd"; }
  run_one "${models[$i]}" "$raw.prompt" "$raw" "$cwd" & pids+=($!)
done
[[ ${#codes[@]} -gt 0 ]] || { echo "không có mật danh nào để chạy" >&2; exit 2; }

# Chờ đủ cả nhóm rồi mới công bố, để thứ tự hoàn thành không lộ model.
rcs=()
for pid in "${pids[@]}"; do wait "$pid"; rcs+=($?); done

scrub='s/\b(claude|anthropic|opus|sonnet|haiku|openai|gpt[-0-9a-z.]*|codex|gemini|google|deepmind|deepseek[-0-9a-z.]*|opencode|agy|antigravity|acpx|qwen[-0-9a-z.]*|kimi|grok|mimo[-0-9a-z.]*|nemotron|minimax|glm[-0-9a-z.]*|llama|mistral)\b/[ẩn]/Ig'
for i in "${!codes[@]}"; do
  code="${codes[$i]}"; raw="$SEALED/raw/$code.r$round"
  end="$(date -r "$raw.out" '+%F %T' 2>/dev/null || date '+%F %T')"
  attempt=$(( $(awk -F'\t' -v r="$round" -v c="$code" '$1==r && $2==c' "$SEALED/runs.tsv" | wc -l) + 1 ))
  if [[ "${rcs[$i]}" -eq 0 && -s "$raw.out" ]]; then
    sed -E "$scrub" "$raw.out" > "$OUT/$code.md"
    printf '%s\t%s\t%s\t%s\t%s\tOK\t\n' "$round" "$code" "$attempt" "${starts[$i]}" "$end" >> "$SEALED/runs.tsv"
    echo "$code OK"
  else
    note="lỗi rc=${rcs[$i]}"
    grep -qiE 'usage limit|quota|rate.?limit|429' "$raw.err" 2>/dev/null && note="hết hạn mức"
    grep -q 'trả lời rỗng' "$raw.err" 2>/dev/null && note="trả lời rỗng"
    [[ "${rcs[$i]}" -eq 124 ]] && note="quá thời gian"
    printf '%s\t%s\t%s\t%s\t%s\tFAIL\t%s\n' "$round" "$code" "$attempt" "${starts[$i]}" "$end" "$note" >> "$SEALED/runs.tsv"
    echo "$code FAIL ($note)"
  fi
done
