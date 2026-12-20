#!/usr/bin/env python3
"""Handle one failed GitHub Actions run, right after it finishes (.github/workflows/ci-failure.yml).

What it does, in order:
  1. Reads the failed jobs and the tail of their logs.
  2. If the run was on the branch of an open pull request, it comments on that PR and stops: the
     session or agent that owns the PR fixes it there.
  3. Otherwise it opens (or updates) one issue per workflow and branch, labeled ci-failure, with the
     failing step and the log tail. Claude Duet turns open ci-failure issues into tasks.
  4. It starts the ci_fix agent (agent-run.yml) on that issue, which diagnoses the failure and opens a
     fix PR for Alon. Only for failures on main (other branches get the issue only), and not when: a fix PR for this issue is already open, the agent already ran on this
     issue in the last COOLDOWN_HOURS, or DAILY_CAP fix runs started in the last 24 hours.

It never merges, deploys or changes a branch. The only writes are issue and PR comments, the issue
itself, the ci-failure label and the agent dispatch.

usage: ci_failure.py [--dry-run]   (reads the workflow_run event from $GITHUB_EVENT_PATH)
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys

REPO = os.environ.get("GITHUB_REPOSITORY", "alonmaoz-ship-it/ampee-site")
LABEL = "ci-failure"
FIX_AGENT = os.environ.get("CI_FIX_AGENT", "ci_fix")  # empty: file issues only, start no agent
SHOW_LOGS = os.environ.get("CI_SHOW_LOGS", "1") != "0"   # 0 in a public repo: steps and links only
FIX_BRANCH_PREFIX = f"agent/{FIX_AGENT}/"
DISPATCH_MARK = "<!-- ci-fix-dispatched -->"
COOLDOWN_HOURS = 3
DAILY_CAP = 8
LOG_LINES = 80
LOG_CHARS = 12000
HANDLED = {"failure", "timed_out", "startup_failure"}
TS = re.compile(r"^\d{4}-\d\d-\d\dT[\d:.]+Z ")
ANSI = re.compile(r"\x1b\[[0-9;]*m")
DRY = "--dry-run" in sys.argv


def gh(*args, input_text=None, ok_fail=False):
    r = subprocess.run(["gh", *args], capture_output=True, text=True, input=input_text)
    if r.returncode != 0 and not ok_fail:
        raise RuntimeError(f"gh {' '.join(args[:3])} failed: {r.stderr.strip()[:500]}")
    return r.stdout


def api(path, method="GET", fields=None, ok_fail=False):
    args = ["api", "-X", method, path]
    if fields is not None:
        args += ["--input", "-"]
        return _json(gh(*args, input_text=json.dumps(fields), ok_fail=ok_fail))
    return _json(gh(*args, ok_fail=ok_fail))


def _json(out):
    try:
        return json.loads(out) if out.strip() else None
    except json.JSONDecodeError:
        return out


def write(desc, fn):
    """Run a write, or print it in a dry run."""
    if DRY:
        print(f"[dry run] would {desc}")
        return None
    return fn()


def skip_reason(run):
    if run.get("conclusion") not in HANDLED:
        return f"conclusion is {run.get('conclusion')}"
    if run.get("name") == "Agent run" and run.get("display_title") == f"agent: {FIX_AGENT}":
        return "the fix agent's own run (no loops)"
    if (run.get("head_repository") or {}).get("full_name") != REPO:
        return "a run from a fork"
    return None


def failed_jobs(run_id):
    jobs = api(f"repos/{REPO}/actions/runs/{run_id}/jobs?per_page=100").get("jobs", [])
    out = []
    for j in jobs:
        if j.get("conclusion") not in HANDLED:
            continue
        steps = [s["name"] for s in j.get("steps", []) if s.get("conclusion") in HANDLED]
        log = gh("api", f"repos/{REPO}/actions/jobs/{j['id']}/logs", ok_fail=True)
        lines = [ANSI.sub("", TS.sub("", line)) for line in log.splitlines()]
        # The useful part is just before the first error, not the clean-up steps at the end.
        err = next((i for i, line in enumerate(lines) if "##[error]" in line), None)
        part = lines[max(0, err - LOG_LINES + 10): err + 10] if err is not None else lines[-LOG_LINES:]
        tail = "\n".join(part)[-LOG_CHARS:]
        out.append({"name": j["name"], "steps": steps, "url": j.get("html_url"), "tail": tail})
    return out


def pr_for(run):
    """The PR this run belongs to, as it is now (open or closed), or None."""
    branch = run["head_branch"]
    if branch in ("main", "master") or branch.startswith(FIX_BRANCH_PREFIX):
        return None
    for p in run.get("pull_requests") or []:
        pr = api(f"repos/{REPO}/pulls/{p['number']}", ok_fail=True)
        if isinstance(pr, dict) and pr.get("number"):
            return pr
    owner = REPO.split("/")[0]
    prs = api(f"repos/{REPO}/pulls?state=all&head={owner}:{branch}&per_page=5") or []
    return prs[0] if prs else None


def summary(run, jobs, with_logs=SHOW_LOGS):
    when = run.get("updated_at", "")
    lines = [f"**{run['name']}** failed on `{run['head_branch']}` at {when} UTC "
             f"(commit {run['head_sha'][:7]}, {run['event']}). Run: {run['html_url']}"]
    if run.get("display_title"):
        lines.append(f"Title: {run['display_title'][:200]}")
    for j in jobs:
        lines.append(f"\nJob **{j['name']}**, failed step: {', '.join(j['steps']) or 'unknown'} ({j['url']})")
        if with_logs and j["tail"]:
            lines.append(f"<details><summary>Log lines up to the error</summary>\n\n```\n{j['tail']}\n```\n</details>")
    return "\n".join(lines)


def ensure_label():
    have = api(f"repos/{REPO}/labels/{LABEL}", ok_fail=True)
    if isinstance(have, dict) and have.get("name") == LABEL:
        return
    write("create the ci-failure label", lambda: api(
        f"repos/{REPO}/labels", "POST",
        {"name": LABEL, "color": "d73a4a", "description": "A GitHub Actions run failed (ci-failure.yml)"},
        ok_fail=True))


def find_issue(title):
    issues = api(f"repos/{REPO}/issues?state=open&labels={LABEL}&per_page=100") or []
    for i in issues:
        if i.get("title") == title and "pull_request" not in i:
            return i
    return None


def open_fix_pr(issue_no):
    prs = api(f"repos/{REPO}/pulls?state=open&per_page=100") or []
    for p in prs:
        if p["head"]["ref"].startswith(FIX_BRANCH_PREFIX) and f"#{issue_no}" in (p.get("body") or ""):
            return p
    return None


def last_dispatch(issue_no):
    comments = api(f"repos/{REPO}/issues/{issue_no}/comments?per_page=100") or []
    times = [c["created_at"] for c in comments if DISPATCH_MARK in (c.get("body") or "")]
    return max(times) if times else None


def fix_runs_last_day():
    since = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M:%SZ")
    runs = api(f"repos/{REPO}/actions/workflows/agent-run.yml/runs?per_page=100&created=>={since}") or {}
    return sum(1 for r in runs.get("workflow_runs", []) if r.get("display_title") == f"agent: {FIX_AGENT}")


def hours_since(iso):
    t = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
    return (dt.datetime.now(dt.timezone.utc) - t).total_seconds() / 3600


def comment(issue_no, body):
    if DRY:
        print(f"--- comment for #{issue_no} ---\n{body[:1500]}\n---")
    write(f"comment on #{issue_no}: {body[:120]!r}",
          lambda: api(f"repos/{REPO}/issues/{issue_no}/comments", "POST", {"body": body}))


def main():
    event = json.load(open(os.environ["GITHUB_EVENT_PATH"]))
    run = event["workflow_run"]
    why = skip_reason(run)
    if why:
        print(f"Skipped: {why}")
        return 0
    jobs = failed_jobs(run["id"])
    branch = run["head_branch"]

    pr = pr_for(run)
    if pr and pr.get("state") != "open":
        print(f"Skipped: PR #{pr['number']} on this branch is already closed or merged")
        return 0
    if pr:
        body = ("A check on this PR failed. Whoever owns this branch fixes it here; nothing else will "
                "change the branch.\n\n" + summary(run, jobs))
        comment(pr["number"], body)
        print(f"Commented on PR #{pr['number']} (the branch owner fixes it)")
        return 0

    ensure_label()
    title = f"CI failure: {run['name']} on {branch}"
    issue = find_issue(title)
    if issue:
        n = issue["number"]
        comment(n, "Failed again.\n\n" + summary(run, jobs))
    else:
        body = summary(run, jobs) + "\n\nOpened by ci-failure.yml right after the run failed."
        if FIX_AGENT:
            body += " The ci_fix agent diagnoses it and opens a fix PR for Alon's OK; it never merges or deploys."
        made = write(f"open issue {title!r}", lambda: api(
            f"repos/{REPO}/issues", "POST", {"title": title, "body": body, "labels": [LABEL]}))
        n = made["number"] if made else 0
    print(f"Issue #{n}: {title}")

    if not FIX_AGENT:
        print("No fix agent in this repo: the issue is filed for Claude Duet")
        return 0
    if branch not in ("main", "master"):
        print("Not starting the fix agent: it only fixes main; the issue is filed for Claude Duet")
        return 0
    fix = open_fix_pr(n) if n else None
    if fix:
        comment(n, f"Not starting another fix: PR #{fix['number']} is already open for this.")
        return 0
    last = last_dispatch(n) if n else None
    if last and hours_since(last) < COOLDOWN_HOURS:
        print(f"Not starting the fix agent: it already ran on #{n} at {last} (cool-down {COOLDOWN_HOURS} h)")
        return 0
    if fix_runs_last_day() >= DAILY_CAP:
        comment(n, f"Not starting the fix agent: {DAILY_CAP} fix runs already started in the last 24 hours. "
                   "Claude Duet will pick this issue up as a task.")
        return 0

    items = json.dumps({"issue": n, "run_id": run["id"], "workflow": run["name"], "branch": branch,
                        "sha": run["head_sha"], "run_url": run["html_url"]})
    write(f"start the {FIX_AGENT} agent with {items}", lambda: gh(
        "workflow", "run", "agent-run.yml", "--repo", REPO, "--ref", "main",
        "-f", f"agent={FIX_AGENT}", "-f", f"items={items}"))
    comment(n, f"{DISPATCH_MARK}\nStarted the {FIX_AGENT} agent on this failure. It will comment here with the "
               "cause and a link to a fix PR, if one is needed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
