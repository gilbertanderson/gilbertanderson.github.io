from datetime import datetime, timezone

from app.content import load_content
from app.schemas import featured_projects
from scripts.repo_dates import commits_query, refresh_updated


def test_commits_query_reads_repo_and_folder_links():
    assert commits_query("https://github.com/gilbertanderson/bucketseat") == (
        "https://api.github.com/repos/gilbertanderson/bucketseat/commits?per_page=1"
    )
    assert commits_query("https://github.com/gilbertanderson/gilbertanderson.github.io/tree/master/foundframe") == (
        "https://api.github.com/repos/gilbertanderson/gilbertanderson.github.io/commits?per_page=1&sha=master&path=foundframe"
    )
    assert commits_query("https://gilbertanderson.com/") is None


def _fake(dates: dict[str, str]):
    def fetch(url: str):
        for key, when in dates.items():
            if f"/{key}/commits" in url or f"path={key}" in url:
                return [{"commit": {"committer": {"date": when}}}]
        raise OSError("not found")

    return fetch


def test_newer_commits_move_dates_forward_and_reorder_featured(monkeypatch):
    monkeypatch.delenv("SITE_REPO_DATES", raising=False)
    content = load_content()
    before = {p.title: p.updated for p in content.projects}
    # FoundFrame gets a newer push than both BucketSeat repos, so it moves to the front.
    refresh_updated(content, _fake({"foundframe": "2099-01-02T03:04:05Z", "bucketseat": "2000-01-01T00:00:00Z"}))
    by_title = {p.title: p for p in content.projects}
    assert by_title["FoundFrame"].updated == datetime(2099, 1, 2, 3, 4, 5, tzinfo=timezone.utc)
    assert by_title["BucketSeat"].updated == before["BucketSeat"]  # an older commit never moves a date back
    assert [p.title for p in featured_projects(content.projects)][0] == "FoundFrame"
    # Projects without a date stay out of the running, even with fresh commits.
    assert all(by_title[t].updated is None for t, u in before.items() if u is None)


def test_lookup_failures_and_opt_out_keep_site_toml_dates(monkeypatch):
    content = load_content()
    before = [p.updated for p in content.projects]

    def broken(url):
        raise OSError("offline")

    refresh_updated(content, broken)
    assert [p.updated for p in content.projects] == before
    monkeypatch.setenv("SITE_REPO_DATES", "0")
    refresh_updated(content, _fake({"foundframe": "2099-01-01T00:00:00Z"}))
    assert [p.updated for p in content.projects] == before
