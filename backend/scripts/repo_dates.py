"""Keep each featured project's `updated` date in step with its real latest commit.

Projects that carry `updated` in site.toml compete for Featured work (the newest three). The date in
site.toml is a floor: at build time this asks GitHub for the newest commit in the project's repository
(or, for a project that lives in a folder of this repo, the newest commit touching that folder) and
moves `updated` forward when the repository is newer. So pushing to BucketSeat or its MCP server is
enough to move it up the next time the site builds; nobody has to bump the date by hand.

Projects without `updated` are left alone, so only the projects Gilbert put in the running can be
featured. If GitHub can't be reached (offline, rate limited) the site.toml dates are used as they are.
Set SITE_REPO_DATES=0 to skip the lookup.
"""

from __future__ import annotations

import json
import os
import re
import urllib.parse
import urllib.request
from datetime import datetime
from typing import Callable

from app.schemas import Project, SiteContent, mark_featured, updated_at

API = "https://api.github.com"
_GITHUB = re.compile(r"^https://github\.com/(?P<owner>[\w.-]+)/(?P<repo>[\w.-]+)(?:/tree/(?P<ref>[^/]+)(?:/(?P<path>.+?))?)?/?$")

Fetch = Callable[[str], object]


def commits_query(url: str) -> str | None:
    """The GitHub API call for a project's newest commit, or None when its link isn't a GitHub repo."""
    m = _GITHUB.match(url)
    if not m:
        return None
    params = {"per_page": "1"}
    if m["ref"]:
        params["sha"] = m["ref"]
    if m["path"]:
        params["path"] = m["path"]
    return f"{API}/repos/{m['owner']}/{m['repo']}/commits?{urllib.parse.urlencode(params)}"


def _fetch_json(url: str) -> object:
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "site-build"})
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=10) as res:
        return json.load(res)


def latest_commit(project: Project, fetch: Fetch = _fetch_json) -> datetime | None:
    query = commits_query(str(project.url)) if project.url else None
    if not query:
        return None
    try:
        data = fetch(query)
        return datetime.fromisoformat(data[0]["commit"]["committer"]["date"].replace("Z", "+00:00"))
    except Exception as err:  # noqa: BLE001 - a lookup failure must never break the build
        print(f"repo_dates: kept the site.toml date for {project.title} ({err})")
        return None


def refresh_updated(content: SiteContent, fetch: Fetch = _fetch_json) -> SiteContent:
    """Move each dated project's `updated` forward to its repo's newest commit, then re-pick Featured work."""
    if os.environ.get("SITE_REPO_DATES") == "0":
        return content
    for p in content.projects:
        current = updated_at(p)
        if current is None:
            continue
        newest = latest_commit(p, fetch)
        if newest and newest > current:
            p.updated = newest
    mark_featured(content.projects)
    return content
