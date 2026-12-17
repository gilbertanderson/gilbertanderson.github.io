"""Export the API's schema and the site content for the static frontend build.

GitHub Pages can only serve static files, so instead of calling the API at
runtime the frontend is built from these exports:

  frontend/openapi.json       -> TypeScript types (npm run gen:client)
  frontend/src/content.json   -> validated site content, bundled into the page
  frontend/public/sitemap.xml, robots.txt and llms.txt
  frontend/public/work/<slug>/index.html   -> one static case-study page per project

Run from backend/:  python -m scripts.export
"""

import json
from pathlib import Path

import shutil

from app.content import load_content
from app.main import app
from scripts.repo_dates import refresh_updated
from scripts.pages import case_study_pages, llms_txt, render_hire, sitemap_xml

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {path.relative_to(FRONTEND.parent)}")


def main() -> None:
    content = load_content()  # raises a readable ValidationError if site.toml is wrong
    content = refresh_updated(content)  # featured projects follow their repos' real latest commits
    base = str(content.site.url).rstrip("/")

    write(FRONTEND / "openapi.json", json.dumps(app.openapi(), indent=2) + "\n")
    write(FRONTEND / "src" / "content.json", content.model_dump_json(indent=2) + "\n")
    write(FRONTEND / "public" / "sitemap.xml", sitemap_xml(content))
    work = FRONTEND / "public" / "work"
    shutil.rmtree(work, ignore_errors=True)  # drop pages for projects that no longer have a case study
    for slug, html in case_study_pages(content).items():
        write(work / slug / "index.html", html)
    write(FRONTEND / "public" / "hire" / "index.html", render_hire(content))
    write(FRONTEND / "public" / "llms.txt", llms_txt(content))
    write(FRONTEND / "public" / "robots.txt", f"User-agent: *\nAllow: /\nSitemap: {base}/sitemap.xml\n")


if __name__ == "__main__":
    main()
