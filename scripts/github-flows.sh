#!/usr/bin/env bash
# The GitHub-flows standard for every repository in the obot program
# (developer guidelines → Merging via rulesets; hub requirement #343).
#
#   scripts/github-flows.sh plan  [repo…]   show what apply would change, change nothing
#   scripts/github-flows.sh apply [repo…]   set repository settings and upsert the rulesets
#   scripts/github-flows.sh check [repo…]   one line per repository: matches / drift; exit 1 on drift
#
# check says "matches" only for what it read and compared. A ruleset it could not
# list or read is drift, and so is one whose bypass list it was not shown: GitHub
# returns that list only to an account with admin, so run check as @jwildfire.
#
# Needs `gh` authenticated as an account with admin on the repositories (the
# rulesets API refuses anything less) and `jq`. Idempotent: rulesets are found by
# name and updated in place; settings are only written when they differ.
#
# What the standard is (the audit of 2026-12-01, agreed by @jwildfire that day):
#   Level 1, the release lane: every repository that publishes releases or that the
#   agents build software in.
#     repository settings   auto-merge allowed, delete branch on merge
#     integration ruleset   pull request required (0 approvals), every CI check named
#                           below required, no force push, no deletion
#     release ruleset       pull request required, 1 approving review, stale approvals
#                           dismissed on push, Copilot code review requested on every
#                           pull request and on every later push, no force push, no deletion
#     tag ruleset           release tags (v*) cannot be moved or deleted; making a new
#                           one is not restricted. A mistake in a release is never
#                           fixed by tagging again: publish the next patch version
#     site branch ruleset   where the row names one: no force push, no deletion on
#                           the branch GitHub Pages serves
#   Level 2, the floor: sites, games, the fork and the hub.
#     one ruleset           no force push and no deletion on the default branch, and
#                           nothing else. Settings are left as they are, except on the
#                           hub, which takes bot pull requests with auto-merge
#     where the bot works   a row marked "pr" adds a second ruleset, pull request
#                           required (0 approvals), and allows auto-merge, so the bot's
#                           pull requests merge by themselves and nothing is pushed
#                           straight to the branch
#   Every ruleset           nobody may bypass it: the bypass list is empty
#   Leftovers               no other branch ruleset, and no old-style branch protection
#                           on a branch this script rules. This script never removes
#                           one: plan and check name each, and @jwildfire deletes it
#
# Copilot code review as a ruleset rule needs a Copilot plan that offers it; when the
# API rejects the rule the release ruleset is written without it and the line says so.
set -euo pipefail

# Level 1.
# repo | integration branch | release branch | CI checks required on the integration
# branch, by the name GitHub reports, separated by ";" ("" = none yet) | a site branch
# to hold to the floor (optional)
REPOS=(
  "safety.viz|dev|main|Build, format, and test"
  # The four checks of gsm.safety's older ruleset "integration: checks required" (2026-09-10),
  # which becomes a leftover once this row is applied.
  "gsm.safety|dev|main|ubuntu-latest (release);ubuntu-latest (4.3.3);parity;qcthat / qcthat-reports"
  "bio.viz|dev|main|Build, format, and test"
  "study.viz|dev|main|Build, format, and test"
  "gsm.bio|dev|main|R-CMD-check"
  "open.csr|dev|main|Node — tests, guards, site;R — opencsr testthat suite"
  "open.gismo|dev|main|R-CMD-check;site-tests"
  # Apply these two only once the dev branch exists, and install the bot in the same
  # sitting, rules first (security.hq, 2026-11-26): with the bot installed and no rules
  # it could push straight to main.
  "study.builder|dev|main|Format, copies, tests and build"
  # "Browser checks" is the job of sim.study's Test workflow, on dev since 2026-12-01.
  # Its site is served from gh-pages, which its Pages workflow pushes to with a write
  # token; that workflow adds commits and never forces, so the floor does not stop it.
  "sim.study|dev|main|Browser checks|gh-pages"
  "demo-301|main|site|"
  "obot.agent|main|stable|"
)

# Level 2, the floor.
# repo | default branch | "settings" where auto-merge and delete-on-merge are also set,
# or "pr" where a pull request is required and auto-merge is allowed
FLOOR=(
  # The hub: prep sessions commit to main directly under the standing grant (2026-09-11).
  "obot.roadmap|main|settings"
  # A fork of Gilead-Public/gsm.datasim; its releases are upstream's. The bot is
  # installed there (@jwildfire, 2026-12-01), so a pull request is required on dev: no
  # required check, because the fork has no workflows; no release or tag ruleset,
  # because it has no release branch. Delete-on-merge is left off: its work branches
  # are long-lived, and study.builder's copy of the simulator names one of them.
  "gsm.datasim|dev|pr"
  "ohm|main|"
  "rainbow-hex|main|"
  "ai-roundup|main|"
  "cv|main|"
  "jwildfire.github.io|main|"
  "trampoline-battle|main|"
  "stretcher-bearer|main|"
  "princess-lady-drive|main|"
  "angry-dudes|main|"
  "magic-friends|main|"
  "showlist|main|"
  # gameon goes to the floor (@jwildfire, 2026-12-01). It has two rulesets of its own
  # today: "dev: PR required" (pull request, 0 approvals) and "main: PR with one
  # approval" (pull request, 1 approval, bypass for the admin role). The floor replaces
  # both, so both are to be removed: after that a pull request is no longer required on
  # dev or main there. apply adds the floor ruleset and removes nothing; until
  # @jwildfire deletes the two, they stay in force and plan and check list them as
  # leftovers.
  "gameon|main|"
)

# The tag ruleset is on (security.hq had no concern, 2026-12-01). No workflow on a
# level 1 repository moves or deletes a tag: gsm.safety's and gsm.bio's release
# workflow attaches a file to a release that exists. GITHUB_FLOWS_TAGS=off leaves the
# tag ruleset out: plan says so, apply writes none and check does not ask for one.
TAGS=${GITHUB_FLOWS_TAGS:-on}

OWNER=jwildfire
MODE=${1:-check}; shift || true
ONLY=("$@")

need() { command -v "$1" >/dev/null || { echo "needs $1" >&2; exit 2; }; }
need gh; need jq

KNOWN=("${REPOS[@]%%|*}" "${FLOOR[@]%%|*}")
# -F: a repository name is a name, not a pattern ("safety-viz" matched "safety.viz").
wanted() { [ ${#ONLY[@]} -eq 0 ] || printf '%s\n' "${ONLY[@]}" | grep -qxF "$1"; }
# A name that is in neither list used to print nothing and exit 0, which reads as a
# pass. For plan and apply it is a mistake to stop on. For check it is a gap in the
# standard, not an error in the command: it gets a line of its own and counts as drift.
GAPS=()
for name in ${ONLY[@]+"${ONLY[@]}"}; do
  printf '%s\n' "${KNOWN[@]}" | grep -qxF "$name" && continue
  [ "$MODE" = check ] && { GAPS+=("$name"); continue; }
  echo "unknown repository: $name (known: ${KNOWN[*]})" >&2; exit 2
done

# ---------------------------------------------------------------- rule builders
pr_rule() { # $1 approvals
  jq -cn --argjson n "$1" '{type:"pull_request",parameters:{required_approving_review_count:$n,dismiss_stale_reviews_on_push:($n>0),require_code_owner_review:false,require_last_push_approval:false,required_review_thread_resolution:false,allowed_merge_methods:["merge","squash","rebase"]}}'
}
checks_rule() { # $1 check names, separated by ";"
  jq -cn --arg c "$1" '{type:"required_status_checks",parameters:{strict_required_status_checks_policy:false,do_not_enforce_on_create:false,required_status_checks:($c|split(";")|map({context:.}))}}'
}
copilot_rule() { jq -cn '{type:"copilot_code_review",parameters:{review_on_push:true,review_draft_pull_requests:false}}'; }
protect_rules() { jq -cn '[{type:"non_fast_forward"},{type:"deletion"}]'; }
tag_body() { # release tags: no update, no deletion; creating one is not restricted
  jq -cn '{name:"tags: release tags cannot be moved or deleted",target:"tag",enforcement:"active",bypass_actors:[],conditions:{ref_name:{include:["refs/tags/v*"],exclude:[]}},rules:[{type:"update"},{type:"deletion"}]}'
}

ruleset_body() { # $1 name, $2 branch, $3 rules-json-array
  jq -cn --arg name "$1" --arg ref "refs/heads/$2" --argjson rules "$3" \
    '{name:$name,target:"branch",enforcement:"active",bypass_actors:[],conditions:{ref_name:{include:[$ref],exclude:[]}},rules:$rules}'
}

integration_rules() { # $1 check names, ";" between them
  local rules; rules=$(jq -cn --argjson pr "$(pr_rule 0)" --argjson p "$(protect_rules)" '[$pr]+$p')
  [ -n "$1" ] && rules=$(jq -c --argjson c "$(checks_rule "$1")" '. + [$c]' <<<"$rules")
  echo "$rules"
}
release_rules() { # $1 with_copilot (1/0)
  local rules; rules=$(jq -cn --argjson pr "$(pr_rule 1)" --argjson p "$(protect_rules)" '[$pr]+$p')
  [ "$1" = 1 ] && rules=$(jq -c --argjson c "$(copilot_rule)" '. + [$c]' <<<"$rules")
  echo "$rules"
}

# ---------------------------------------------------------------- github helpers
api() { gh api -H "Accept: application/vnd.github+json" "$@"; }
# `gh api` has no --arg; the lookup runs through jq so a name with spaces is matched exactly.
# Prints the id, "" when no ruleset has that name, or "?" when the list could not be
# read - which is not the same as there being none.
ruleset_id() {
  local list; list=$(api "repos/$OWNER/$1/rulesets" 2>/dev/null) && jq -e 'type=="array"' <<<"$list" >/dev/null 2>&1 || { echo "?"; return; }
  jq -r --arg n "$2" '.[] | select(.name==$n) | .id' <<<"$list" | head -1
}
ruleset_get() { api "repos/$OWNER/$1/rulesets/$2" 2>/dev/null; }

# Compare a live ruleset with the body we want, on the fields this script sets. GitHub
# fills in its own pull-request defaults (required_reviewers,
# require_extra_approval_for_unattributed_changes) and returns keys in its own order, so
# comparing whole documents would always read as drift. Prints "" when it matches,
# otherwise the fields that differ.
compare_ruleset() { # $1 wanted body; live ruleset on stdin
  jq -r --argjson w "$1" '
    . as $live
    | [ (if (.name==$w.name and .target==$w.target and .enforcement==$w.enforcement) then empty else "name/target/enforcement" end),
        (if (has("bypass_actors")|not) then "bypass list not shown to this account"
         elif ((.bypass_actors//[])|length)>0 then "bypass allowed for \(.bypass_actors|map("\(.actor_type) \(.actor_id//"-")")|join(" and "))"
         else empty end),
        (if ((.conditions.ref_name.include//[])==($w.conditions.ref_name.include//[])
             and (.conditions.ref_name.exclude//[])==($w.conditions.ref_name.exclude//[])) then empty else "branch" end),
        ( $w.rules[] as $wr
          | (($live.rules//[]) | map(select(.type==$wr.type)) | .[0]) as $lr
          | if $lr==null then "no \($wr.type) rule"
            else ( ($wr.parameters//{}) | to_entries[]
                   | select((($lr.parameters//{})[.key]) != .value)
                   | "\($wr.type).\(.key)" )
            end ),
        ( (($live.rules//[])[].type) | select(. as $t | ($w.rules|map(.type)|index($t))==null) | "unexpected \(.) rule" )
      ] | unique | join(", ")'
}

upsert_ruleset() { # $1 repo, $2 body → prints ok / ok-without-copilot / error
  local repo=$1 body=$2 name id out
  name=$(jq -r .name <<<"$body"); id=$(ruleset_id "$repo" "$name")
  [ "$id" = "?" ] && { echo "error: could not list the rulesets, so nothing was written"; return; }
  if [ -n "$id" ]; then
    out=$(api -X PUT "repos/$OWNER/$repo/rulesets/$id" --input - <<<"$body" 2>&1) && { echo ok; return; }
  else
    out=$(api -X POST "repos/$OWNER/$repo/rulesets" --input - <<<"$body" 2>&1) && { echo ok; return; }
  fi
  if grep -qi copilot <<<"$out"; then
    body=$(jq -c '.rules |= map(select(.type!="copilot_code_review"))' <<<"$body")
    if [ -n "$id" ]; then api -X PUT "repos/$OWNER/$repo/rulesets/$id" --input - <<<"$body" >/dev/null && { echo ok-without-copilot; return; }
    else api -X POST "repos/$OWNER/$repo/rulesets" --input - <<<"$body" >/dev/null && { echo ok-without-copilot; return; }; fi
  fi
  echo "error: ${out//$'\n'/ }"
}

settings_drift() { # $1 repo, $2 "auto" to ask for auto-merge only → "" or a phrase
  # A failed read has neither setting in it, and used to be reported as both being off.
  local s; s=$(api "repos/$OWNER/$1" --jq '{a:.allow_auto_merge,d:.delete_branch_on_merge}') \
    && jq -e '(.a|type)=="boolean" and (.d|type)=="boolean"' <<<"$s" >/dev/null 2>&1 \
    || { echo "could not read the settings; "; return; }
  local out=""
  [ "$(jq -r .a <<<"$s")" = true ] || out+="auto-merge off; "
  [ "${2:-both}" = auto ] || [ "$(jq -r .d <<<"$s")" = true ] || out+="delete-branch-on-merge off; "
  echo "$out"
}
ruleset_drift() { # $1 repo, $2 wanted body → "" or a phrase
  local id live name why; name=$(jq -r .name <<<"$2"); id=$(ruleset_id "$1" "$name")
  [ "$id" = "?" ] && { echo "could not list the rulesets; "; return; }
  [ -z "$id" ] && { echo "missing ruleset '$name'; "; return; }
  # An empty or broken answer has nothing in it to differ, so it used to read as a match.
  live=$(ruleset_get "$1" "$id") && jq -e 'type=="object" and has("rules")' <<<"$live" >/dev/null 2>&1 \
    || { echo "could not read ruleset '$name'; "; return; }
  why=$(compare_ruleset "$2" <<<"$live")
  [ -z "$why" ] && return
  # Tolerate the one difference a plan without Copilot forces.
  if [ -z "$(compare_ruleset "$(jq -c '.rules |= map(select(.type!="copilot_code_review"))' <<<"$2")" <<<"$live")" ]; then
    echo "ruleset '$name' lacks Copilot review; "
  else
    echo "ruleset '$name' differs ($why); "
  fi
}

# Leftovers: a branch ruleset this script does not write, and old-style protection on a
# branch it rules. Nothing here removes one. One phrase each, "" when there is none.
leftover_rulesets() { # $1 repo, then the names this script wants there
  local repo=$1; shift
  local list; list=$(api "repos/$OWNER/$repo/rulesets" 2>/dev/null) && jq -e 'type=="array"' <<<"$list" >/dev/null 2>&1 \
    || { echo "could not list the rulesets; "; return; }
  jq -r --args '.[] | select(.target=="branch") | select(.name as $n | ($ARGS.positional|index($n))==null) | "leftover ruleset \u0027\(.name)\u0027 (id \(.id)): remove it by hand; "' "$@" <<<"$list" | tr -d '\n'
}
old_protection() { # $1 repo, $2 branch
  local b; b=$(api "repos/$OWNER/$1/branches/$2" 2>/dev/null) && jq -e '.protection|has("enabled")' <<<"$b" >/dev/null 2>&1 \
    || { echo "could not read branch $2; "; return; }
  [ "$(jq -r .protection.enabled <<<"$b")" = true ] && echo "old-style protection on $2: remove it by hand; "
  return 0
}

# What plan prints after "now:". A ruleset that matches prints no line at all, so
# this takes the text and not a pipe: sed has nothing to rewrite when nothing arrives.
now() { local d="${1%; }"; echo "${d:-as wanted}"; }

# ---------------------------------------------------------------- per repository
drift=0
one() { # $1 repo, $2 kind (lane/floor), $3 settings (both/auto/none), $4… the branches it rules; bodies in BODIES
  local repo=$1 kind=$2 settings=$3; shift 3
  local branches=("$@") names=() b d left=""
  for b in "${BODIES[@]}"; do names+=("$(jq -r .name <<<"$b")"); done
  # The tag ruleset is not a leftover whether or not it is switched on.
  left="$(leftover_rulesets "$repo" "${names[@]}")"
  for b in "${branches[@]}"; do left+="$(old_protection "$repo" "$b")"; done

  case $MODE in
    plan)
      echo "== $repo ($kind)"
      case $settings in
        both) echo "settings: allow_auto_merge=true delete_branch_on_merge=true  (now: $(now "$(settings_drift "$repo")"))" ;;
        auto) echo "settings: allow_auto_merge=true, delete_branch_on_merge left as it is  (now: $(now "$(settings_drift "$repo" auto)"))" ;;
        *)    echo "settings: left as they are" ;;
      esac
      for b in "${BODIES[@]}"; do
        echo "ruleset '$(jq -r .name <<<"$b")' on $(jq -r '.conditions.ref_name.include[0]' <<<"$b"): $(jq -r '[.rules[].type]|join(", ")' <<<"$b")  (now: $(now "$(ruleset_drift "$repo" "$b")"))"
        jq -r '.rules[] | select(.type=="required_status_checks") | .parameters.required_status_checks[] | "  required check: \(.context)"' <<<"$b"
      done
      if [ "$kind" = lane ]; then
        b=$(tag_body)
        if [ "$TAGS" = on ]; then
          echo "ruleset '$(jq -r .name <<<"$b")' on refs/tags/v*: update, deletion  (now: $(now "$(ruleset_drift "$repo" "$b")"))"
        else
          echo "ruleset '$(jq -r .name <<<"$b")' on refs/tags/v*: switched off by GITHUB_FLOWS_TAGS=off, so apply will not write it"
        fi
      fi
      [ -n "$left" ] && echo "not touched by apply: ${left%; }"
      return 0 ;;
    apply)
      printf '%s: ' "$repo"
      case $settings in
        both) api -X PATCH "repos/$OWNER/$repo" -F allow_auto_merge=true -F delete_branch_on_merge=true >/dev/null && printf 'settings ok; ' ;;
        auto) api -X PATCH "repos/$OWNER/$repo" -F allow_auto_merge=true >/dev/null && printf 'settings ok; ' ;;
      esac
      for b in "${BODIES[@]}"; do printf "ruleset '%s' %s; " "$(jq -r .name <<<"$b")" "$(upsert_ruleset "$repo" "$b")"; done
      if [ "$kind" = lane ] && [ "$TAGS" = on ]; then
        b=$(tag_body); printf "ruleset '%s' %s; " "$(jq -r .name <<<"$b")" "$(upsert_ruleset "$repo" "$b")"
      fi
      [ -n "$left" ] && printf 'left in place: %s' "${left%; }"
      echo ;;
    check)
      d=""
      case $settings in
        both) d="$(settings_drift "$repo")" ;;
        auto) d="$(settings_drift "$repo" auto)" ;;
      esac
      for b in "${BODIES[@]}"; do d+="$(ruleset_drift "$repo" "$b")"; done
      if [ "$kind" = lane ] && [ "$TAGS" = on ]; then d+="$(ruleset_drift "$repo" "$(tag_body)")"; fi
      d+="$left"
      if [ -z "$d" ]; then echo "$repo: matches"; else echo "$repo: drift — ${d%; }"; drift=1; fi ;;
    *) echo "usage: $0 plan|apply|check [repo…]" >&2; exit 2 ;;
  esac
}

for row in "${REPOS[@]}"; do
  IFS='|' read -r repo integ release check site <<<"$row"
  wanted "$repo" || continue
  BODIES=("$(ruleset_body "integration: checks and auto-merge" "$integ" "$(integration_rules "$check")")"
          "$(ruleset_body "release: review required" "$release" "$(release_rules 1)")")
  if [ -n "$site" ]; then
    BODIES+=("$(ruleset_body "$site: no force push, no deletion" "$site" "$(protect_rules)")")
    one "$repo" lane both "$integ" "$release" "$site"
  else
    one "$repo" lane both "$integ" "$release"
  fi
done
for row in "${FLOOR[@]}"; do
  IFS='|' read -r repo branch settings <<<"$row"
  wanted "$repo" || continue
  BODIES=("$(ruleset_body "$branch: no force push, no deletion" "$branch" "$(protect_rules)")")
  case $settings in
    settings) one "$repo" floor both "$branch" ;;
    pr) BODIES+=("$(ruleset_body "$branch: pull request required" "$branch" "$(jq -cn --argjson pr "$(pr_rule 0)" '[$pr]')")")
        one "$repo" floor auto "$branch" ;;
    *)  one "$repo" floor none "$branch" ;;
  esac
done
for name in ${GAPS[@]+"${GAPS[@]}"}; do
  echo "$name: not in the standard — a gap: no level has been chosen for it"; drift=1
done
[ "$MODE" = check ] && exit $drift || exit 0
