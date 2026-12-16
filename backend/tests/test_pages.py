import json
import re
from html.parser import HTMLParser
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.content import load_content
from app.schemas import Project
from scripts.pages import case_study_pages, is_page, llms_txt, sitemap_urls, sitemap_xml

DOCX = Path(__file__).resolve().parents[2] / "frontend" / "public" / "Gilbert_Anderson_Resume.docx"


class _Collect(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags, self.ld, self._in_ld, self.text = [], [], False, []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        self._in_ld = tag == "script" and a.get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        self._in_ld = False

    def handle_data(self, data):
        (self.ld if self._in_ld else self.text).append(data)


@pytest.fixture(scope="module")
def content():
    return load_content()


def test_every_case_study_gets_a_page(content):
    pages = case_study_pages(content)
    expected = {p.slug for p in content.projects if p.case_study}
    assert set(pages) == expected and expected


def test_case_study_pages_carry_seo_and_structured_data(content):
    for slug, html in case_study_pages(content).items():
        page = _Collect()
        page.feed(html)
        project = next(p for p in content.projects if p.slug == slug)
        h1 = [t for t, _ in page.tags if t == "h1"]
        assert len(h1) == 1, slug
        metas = {a.get("name") or a.get("property"): a.get("content") for t, a in page.tags if t == "meta"}
        assert metas["description"] and metas["og:title"].startswith(project.title)
        canonical = [a["href"] for t, a in page.tags if t == "link" and a.get("rel") == "canonical"]
        assert canonical == [f"https://gilbertanderson.com/work/{slug}/"]
        graph = json.loads("".join(page.ld))["@graph"]
        assert graph[0]["name"] == project.title and graph[0]["author"]["name"] == content.site.name
        assert graph[1]["@type"] == "BreadcrumbList"


def test_case_study_text_is_escaped(content):
    project = next(p for p in content.projects if p.case_study).model_copy(deep=True)
    project.case_study.lede = '<script>alert("x")</script>'
    content = content.model_copy(update={"projects": [project]})
    html = next(iter(case_study_pages(content).values()))
    assert '<script>alert("x")</script>' not in html and "&lt;script&gt;" in html


def test_sitemap_lists_home_case_studies_and_hosted_demos(content):
    urls = sitemap_urls(content)
    assert urls[0] == "https://gilbertanderson.com/"
    assert len(urls) == len(set(urls))
    for p in content.projects:
        if p.case_study:
            assert f"https://gilbertanderson.com/work/{p.slug}/" in urls
        for d in p.demos:
            if str(d.url).startswith("https://gilbertanderson.com/") and is_page(str(d.url)):
                assert str(d.url) in urls
    assert not any("github.com" in u or "unity.com" in u for u in urls)
    assert sitemap_xml(content).count("<loc>") == len(urls)


def test_case_study_needs_a_slug():
    with pytest.raises(ValidationError, match="needs a slug"):
        Project(title="X", kind="Y", description="Z", case_study={"lede": "L", "sections": [{"heading": "H", "body": "B"}]})


def test_slug_has_no_hyphens():
    with pytest.raises(ValidationError):
        Project(title="X", kind="Y", description="Z", slug="found-frame")


def test_resume_has_no_embedded_fonts():
    # Embedded copies of standard Office fonts made the file 3.7 MB; Word already has them.
    import zipfile

    with zipfile.ZipFile(DOCX) as z:
        assert not [n for n in z.namelist() if re.match(r"word/fonts/", n)]
    assert DOCX.stat().st_size < 500_000


def test_every_role_belongs_to_a_story_act(content):
    # The career arc lights up roles by matching their company; a new role with no act would never light up.
    acts = content.story_acts
    assert acts
    orphans = [r.company for r in content.experience if not any(re.search(m, r.company) for a in acts for m in a.match)]
    assert orphans == []


def test_story_acts_run_in_order(content):
    starts = [a.start for a in content.story_acts]
    assert starts == sorted(starts)


def test_case_study_json_ld_cannot_close_its_script_tag(content):
    import json

    project = next(p for p in content.projects if p.case_study).model_copy(deep=True)
    project.title = "A </script><b>title</b>"
    content = content.model_copy(update={"projects": [project]})
    html = next(iter(case_study_pages(content).values()))
    block = html.split('<script type="application/ld+json">', 1)[1].split("</script>", 1)[0]
    assert json.loads(block)  # the whole block survived and is still valid JSON


def test_sitemap_lists_only_pages_and_includes_strikeworks(content):
    urls = sitemap_urls(content)
    assert "https://gilbertanderson.com/strikeworks/" in urls
    assert not [u for u in urls if u.endswith((".css", ".json", ".js", ".png", ".svg"))]
    assert len(urls) == len(set(urls))


def test_llms_txt_maps_the_site(content):
    text = llms_txt(content)
    assert text.startswith(f"# {content.site.name}\n\n> ")
    for p in content.projects:
        assert f"[{p.title}](" in text or f"- {p.title}:" in text
        if p.case_study and p.slug:
            assert f"https://gilbertanderson.com/work/{p.slug}/" in text
    assert content.experience[0].company in text


def test_hire_page_has_role_resume_contact_and_featured_work(content):
    from scripts.pages import render_hire

    html = render_hire(content)
    assert content.site.role and content.site.role in html
    assert 'name="robots"' not in html  # public and in the sitemap since the recruiter view became the home page
    assert "Download resume" in html and "mailto:" in html
    featured = [p for p in content.projects if p.featured]
    assert featured and all(f"/work/{p.slug}/" in html for p in featured)
    assert "<script src" not in html and 'type="module"' not in html  # plain HTML: no app bundle, no 3D
