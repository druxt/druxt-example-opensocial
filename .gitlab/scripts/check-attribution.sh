#!/usr/bin/env bash
# Rejects AI authorship claims in commits, the merge request description and
# tracked files. The work is the author's; a tool takes no credit for it.
#
# Usage: check-attribution.sh [--files-only] [<base-sha>]
#
# Commits: the range <base>..HEAD. Without an argument the base is read from
# ATTRIBUTION_BASE_SHA, then CI_MERGE_REQUEST_DIFF_BASE_SHA, then
# CI_COMMIT_BEFORE_SHA. With none of those only HEAD is read.
#
# Description: MERGE_REQUEST_DESCRIPTION, then CI_MERGE_REQUEST_DESCRIPTION.
# GitLab cuts its variable at 2700 characters and a footer sits at the end, so
# one that long is refused. So is a merge request pipeline with no description
# from either source: passing over one it never read is not a pass.
#
# Files: every tracked text file, whatever the range.
#
# Exit codes: 0 clean, 1 attribution found, 2 cannot run.
#
# The rejected strings are assembled from fragments below, so this file passes
# its own scan. Keep them that way.

set -uo pipefail

files_only=0
base=""
for arg in "$@"; do
  case "$arg" in
    --files-only) files_only=1 ;;
    -h|--help) sed -n '2,21p' "$0"; exit 0 ;;
    *) base="$arg" ;;
  esac
done

if ! git rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "[ERROR] not inside a git repository; nothing to check." >&2
  exit 2
fi

# Tool names that must not appear as an author, co-author or generator.
tools='claude|anthropic|copilot|chatgpt|openai|gemini|codex|cursor|aider|devin|windsurf|opencode|glm'
# Of those, the ones a co-author trailer names as a whole word. Two are also
# people's given names, so a trailer has to give the assistant itself: the
# name alone, or followed by a product or model word, and not a surname.
makers='anthropic|copilot|chatgpt|openai|gemini|codex|cursor|aider|windsurf|opencode|glm'
given='claude|devin'
model='code|ai|opus|sonnet|haiku|fable|mythos|[0-9][0-9.]*'

# Each alternative in pieces: the trailer key, the footer, the session link
# and the noreply address are the four shapes seen in practice.
trailer='co-authored'"-by:(.*\\b(${makers})\\b|[[:space:]]*(${given})([[:space:]-]+(${model}))*[[:space:]]*(<|\$)|.*devin-ai)"
footer="generated (with|by).*(${tools}|\\bai\\b)"
session='claude-'"session:|claude\\.ai/code/session"
address='noreply'"@anthropic\\.com"
pattern="(${trailer})|(${footer})|(${session})|(${address})"

# A trailer's value may go on over indented lines, so those are joined to it.
unfold() { awk '/^[[:blank:]]/ && NR > 1 { printf "%s", $0; next } { printf "%s%s", (NR > 1 ? "\n" : ""), $0 } END { print "" }'; }

failures=0
report() {
  echo "[FAIL] $1"
  failures=$((failures + 1))
}

# --- commits -----------------------------------------------------------------

commits_checked=0
if [ "$files_only" -eq 0 ]; then
  if [ -z "$base" ]; then
    base="${ATTRIBUTION_BASE_SHA:-${CI_MERGE_REQUEST_DIFF_BASE_SHA:-}}"
  fi
  if [ -z "$base" ] && [ -n "${CI_COMMIT_BEFORE_SHA:-}" ] \
    && [ "$CI_COMMIT_BEFORE_SHA" != "0000000000000000000000000000000000000000" ]; then
    base="$CI_COMMIT_BEFORE_SHA"
  fi

  # An all-zero sha is what GitHub passes as the previous commit of a first
  # push, and what GitLab passes as CI_COMMIT_BEFORE_SHA for a new branch.
  case "$base" in 0000000000000000000000000000000000000000) base="" ;; esac

  if [ -n "$base" ]; then
    if ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
      echo "[ERROR] base ${base} is not a commit in this repository." >&2
      exit 2
    fi
    if ! shas="$(git rev-list "${base}..HEAD")"; then
      echo "[ERROR] git cannot list the commits since ${base}." >&2
      exit 2
    fi
  else
    shas="$(git rev-parse HEAD)"
  fi

  for sha in $shas; do
    commits_checked=$((commits_checked + 1))
    short="$(git rev-parse --short "$sha")"
    if ! message="$(git log -1 --format=%B "$sha")"; then
      echo "[ERROR] git cannot read commit ${short}." >&2
      exit 2
    fi
    while IFS= read -r line; do
      [ -n "$line" ] && report "commit ${short}: ${line}"
    done < <(printf '%s\n' "$message" | unfold | grep -iE "$pattern" || true)
  done
fi

# --- merge request description -----------------------------------------------

description_checked=0
if [ "$files_only" -eq 0 ]; then
  description=""
  have_description=0

  if [ -n "${MERGE_REQUEST_DESCRIPTION+x}" ]; then
    description="$MERGE_REQUEST_DESCRIPTION"
    have_description=1
  elif [ -n "${CI_MERGE_REQUEST_DESCRIPTION+x}" ]; then
    description="$CI_MERGE_REQUEST_DESCRIPTION"
    have_description=1
    if [ "${#description}" -ge 2700 ]; then
      echo "[ERROR] CI_MERGE_REQUEST_DESCRIPTION is cut at 2700 characters, so the rest of the description cannot be checked." >&2
      echo "        Shorten the description." >&2
      exit 2
    fi
  elif [ -n "${CI_MERGE_REQUEST_IID:-}" ]; then
    echo "[ERROR] merge request pipeline, but the description is not available." >&2
    echo "        GitLab exposes it as CI_MERGE_REQUEST_DESCRIPTION (16.0 and later); other platforms pass MERGE_REQUEST_DESCRIPTION." >&2
    exit 2
  fi

  if [ "$have_description" -eq 1 ]; then
    description_checked=1
    while IFS= read -r line; do
      [ -n "$line" ] && report "merge request description: ${line}"
    done < <(printf '%s\n' "$description" | unfold | grep -iE "$pattern" || true)
  fi
fi

# --- tracked files -----------------------------------------------------------

if ! files="$(git ls-files)"; then
  echo "[ERROR] git cannot list the tracked files." >&2
  exit 2
fi
files_checked="$(printf '%s' "$files" | grep -c '')"

# What is staged as well as what is on disk: a commit takes the first, and the
# two differ when only part of a change is staged.
errors="$(mktemp)"
trap 'rm -f "$errors"' EXIT
search() { git grep "$@" 2>>"$errors"; git grep --cached "$@" 2>>"$errors"; }
found="$(search -nIiE "$pattern" -- .)"

# A trailer or a footer that goes on over the next line is two lines to git
# grep, so the files that have one are read again with those joined. Names are
# read up to a NUL, as git quotes one that is not plain, and awk gets the name
# from the environment, as it reads the backslashes of a -v.
key='co-authored'"-by:|generated (with|by)"
folded() {
  FILE="$1" awk -v key="$key" '
    BEGIN { file = ENVIRON["FILE"] }
    function done() { if (parts > 1) printf "%s:%d:%s\n", file, start, text; parts = 0 }
    parts && /^[[:blank:]]/ { text = text $0; parts++; next }
    { done() }
    tolower($0) ~ key { text = $0; start = NR; parts = 1 }
    END { done() }' | grep -iE "$pattern"
}
while IFS= read -r -d '' file; do
  [ -n "$file" ] || continue
  # shellcheck disable=SC2094 # The first is only its name, for the report.
  found="${found}
$([ -f "$file" ] && folded "$file" < "$file" 2>>"$errors")
$(git show ":0:$file" 2>>"$errors" | folded "$file")"
done < <(search -lzIiE "$key" -- . | sort -zu)
found="$(printf '%s\n' "$found" | sort -u)"

# git grep answers "no match" for a file it could not open, and says so only
# here. A file it did not read is not one that passes.
if [ -s "$errors" ]; then
  echo "[ERROR] git cannot search the tracked files." >&2
  cat "$errors" >&2
  exit 2
fi
while IFS= read -r line; do
  [ -n "$line" ] && report "$line"
done <<< "$found"

# --- verdict -----------------------------------------------------------------

scope="${files_checked} tracked files"
if [ "$files_only" -eq 0 ]; then
  scope="${commits_checked} commits, $([ "$description_checked" -eq 1 ] && echo 'the merge request description' || echo 'no description'), ${scope}"
fi

if [ "$failures" -gt 0 ]; then
  echo "[FAIL] ${failures} attribution line(s) across ${scope}. The work is the author's; remove the credit."
  exit 1
fi
echo "[PASS] no AI attribution in ${scope}."
