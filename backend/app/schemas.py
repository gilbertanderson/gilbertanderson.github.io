"""Pydantic models: the single source of truth for the site's data shapes.

FastAPI turns these into openapi.json, and the frontend generates its
TypeScript types from that file, so a change here shows up as a type error
in the React code that uses it.
"""

import re
from datetime import date, datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator, model_validator

HEX_COLOR = r"^#[0-9A-Fa-f]{6}$"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Site(Strict):
    name: str = Field(min_length=1)
    title: str = Field(min_length=1, description="Short role line shown above the headline.")
    headline: str = Field(min_length=1)
    role: str | None = Field(default=None, description="The one role to sell first, shown above the headline in the recruiter view.")
    pitch: str = Field(default="", description="One or two sentences under the headline in the recruiter view: years, stack, clearance.")
    headline_highlights: list[str] = Field(default=[], description="Words in the headline shown in the accent color.")
    headline_warm: list[str] = Field(default=[], description="Words in the headline shown in the warm light yellow-orange.")
    bio: str = ""
    url: HttpUrl
    accent: str = Field(default="#0B63CE", pattern=HEX_COLOR)
    accent_on_dark: str = Field(default="#6CB2FF", pattern=HEX_COLOR)
    banner: str | None = Field(default=None, description="Profile banner, path under frontend/public.")
    avatar: str | None = Field(default=None, description="Profile photo, path under frontend/public.")
    resume: str | None = Field(default=None, description="Path under frontend/public, e.g. /Resume.docx.")
    resume_pdf: str | None = Field(default=None, description="PDF copy of the resume, path under frontend/public.")


class Link(Strict):
    label: str = Field(min_length=1)
    url: HttpUrl


class Demo(Strict):
    label: str = Field(min_length=1)
    url: HttpUrl
    hint: str | None = Field(default=None, description="Short note shown next to the label in the menu.")


class Fact(Strict):
    """A headline figure on a case study, e.g. '32' / 'automated tests'."""

    value: str = Field(min_length=1)
    label: str = Field(min_length=1)


class CaseSection(Strict):
    heading: str = Field(min_length=1)
    body: str = Field(default="", description="Paragraphs separated by a blank line.")
    bullets: list[str] = Field(default=[])

    @model_validator(mode="after")
    def _has_content(self) -> "CaseSection":
        if not self.body.strip() and not self.bullets:
            raise ValueError(f"section '{self.heading}' needs a body or bullets")
        return self


class CaseStudy(Strict):
    """A project's own page at /work/<slug>/: the problem, what was built and how it was checked."""

    lede: str = Field(min_length=1, description="One or two sentences under the title.")
    facts: list[Fact] = Field(default=[], max_length=4)
    sections: list[CaseSection] = Field(min_length=1)
    stack: list[str] = Field(default=[])


class Project(Strict):
    title: str = Field(min_length=1)
    kind: str = Field(min_length=1, description="Short category tag, e.g. 'React'.")
    description: str = Field(min_length=1)
    url: HttpUrl | None = Field(default=None, description="Repository or live link; leave out for unreleased work.")
    category: Literal["design", "development", "games"] = "development"
    link_label: str = "View on GitHub"
    demos: list[Demo] = Field(default=[], description="Playable or live versions; two or more appear as a Try it menu.")
    article_url: HttpUrl | None = Field(default=None, description="Optional write-up, e.g. a blog post about the project.")
    image: str | None = Field(default=None, description="Path under frontend/public, e.g. /projects/dive-log.png.")
    slug: str | None = Field(default=None, pattern=r"^[a-z0-9]+$", description="Lowercase, no hyphens; the case study lives at /work/<slug>/.")
    summary: str | None = Field(default=None, max_length=200, description="One line for the card; the full description moves to the case study.")
    case_study: CaseStudy | None = None
    updated: datetime | date | None = Field(
        default=None,
        description=(
            "When the project last shipped a change (its latest merged PR). Projects that carry a date compete for Featured work: "
            "the newest three are featured, newest first. The site build moves it forward to the repo's latest commit (scripts/repo_dates.py)."
        ),
    )
    featured: bool = Field(
        default=False,
        description="Set automatically, never by hand: true for the (up to) three projects with the newest `updated`, shown first as Featured work, newest first.",
    )

    @model_validator(mode="after")
    def _case_study_needs_slug(self) -> "Project":
        if self.case_study and not self.slug:
            raise ValueError(f"{self.title}: a case study needs a slug for its URL")
        return self


class ToolGroup(Strict):
    group: str = Field(min_length=1)
    items: list[str] = Field(min_length=1)


class SkillLevel(Strict):
    """A headline skill shown as a card with a progress bar (level is 0 to 100)."""

    name: str = Field(min_length=1)
    level: int = Field(ge=0, le=100)


class Position(Strict):
    """One title held at a company, shown nested under it like LinkedIn does."""

    title: str = Field(min_length=1)
    period: str = Field(min_length=1)
    note: str | None = Field(default=None, description="Optional line under the title, e.g. the program or employer.")
    highlights: list[str] = Field(default_factory=list)


class Role(Strict):
    company: str = Field(min_length=1)
    logo: str | None = Field(default=None, description="Company logo, path under frontend/public.")
    sector: Literal["defense", "intelligence", "commercial"] | None = Field(
        default=None, description="Who the work was for, used to color the career timeline."
    )
    period: str = Field(min_length=1, description="Display text, e.g. 'Jul 2023 – Jul 2025'.")
    title: str | None = None
    highlights: list[str] = []
    positions: list[Position] = Field(default=[], description="Several titles at one company, newest first.")

    @model_validator(mode="after")
    def _title_or_positions(self) -> "Role":
        if self.positions:
            if self.title or self.highlights:
                raise ValueError("use either title/highlights or positions, not both")
        elif not self.title:
            raise ValueError("a role needs a title, or a list of positions")
        return self


class Stat(Strict):
    """A headline figure shown in the By the numbers strip; use only figures already on the resume."""

    value: str = Field(min_length=1, description="The figure as shown, e.g. '15+'.")
    label: str = Field(min_length=1)


class SkillTrack(Strict):
    """A skill you can pick above the career timeline to highlight the roles whose text mentions it."""

    name: str = Field(min_length=1)
    match: list[str] = Field(min_length=1, description="Case-sensitive regular expressions tested against each role's titles, notes and highlights.")

    @field_validator("match")
    @classmethod
    def _patterns_compile(cls, v: list[str]) -> list[str]:
        for pattern in v:
            re.compile(pattern)
        return v


class StoryAct(Strict):
    """One act of the career arc: the timeline zooms to these years and lights up the matching roles."""

    title: str = Field(min_length=1)
    years: str = Field(min_length=1, description="Display text, e.g. '2016 to 2019'.")
    start: int = Field(ge=1990, le=2100, description="First year the camera frames.")
    end: int | None = Field(default=None, ge=1990, le=2100, description="Last year framed; leave out for 'to today'.")
    body: str = Field(min_length=1)
    match: list[str] = Field(min_length=1, description="Regular expressions tested against each role's company; matching roles light up.")

    @field_validator("match")
    @classmethod
    def _patterns_compile(cls, v: list[str]) -> list[str]:
        for pattern in v:
            re.compile(pattern)
        return v

    @model_validator(mode="after")
    def _years_in_order(self) -> "StoryAct":
        if self.end is not None and self.end < self.start:
            raise ValueError(f"act '{self.title}' ends before it starts")
        return self


class Article(Strict):
    title: str = Field(min_length=1)
    summary: str = ""
    url: HttpUrl
    source: str = Field(default="", description="Where it was published, e.g. 'Medium'.")


class LinkedInPost(Strict):
    text: str = Field(min_length=1, description="The post text, or your own commentary on a repost.")
    url: HttpUrl
    date: str = Field(min_length=1, description="Display date, e.g. 'Nov 2026'.")
    context: str = Field(default="", description="Optional one-line note, e.g. what the post is reposting.")


class Question(Strict):
    question: str = Field(min_length=1)
    answer: str = Field(min_length=1, description="Separate paragraphs with a blank line.")


class HowBuilt(Strict):
    heading: str = Field(min_length=1)
    blurb: str = ""
    points: list[str] = Field(min_length=1)
    video: str | None = Field(default=None, description="Short silent tour of the site, path under frontend/public.")
    video_poster: str | None = Field(default=None, description="Still shown before the tour plays, path under frontend/public.")
    video_caption: str = Field(default="", description="What the tour shows, for screen readers and as a caption.")


class ContactSection(Strict):
    heading: str = Field(min_length=1)
    blurb: str = ""
    email: str | None = Field(default=None, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    phone: str | None = Field(default=None, description="Display text, e.g. '504-233-3599'.")


class SiteContent(Strict):
    site: Site
    links: list[Link]
    projects: list[Project] = Field(min_length=1)
    experience: list[Role] = []
    stats: list[Stat] = []
    skill_tracks: list[SkillTrack] = []
    story_acts: list[StoryAct] = []
    tools: list[ToolGroup]
    core_skills: list[SkillLevel] = []
    credentials: list[ToolGroup] = []
    writing: list[Article] = []
    linkedin_posts: list[LinkedInPost] = []
    how_built: HowBuilt | None = None
    questions: list[Question] = []
    contact: ContactSection

    @model_validator(mode="after")
    def _unique_slugs(self) -> "SiteContent":
        slugs = [p.slug for p in self.projects if p.slug]
        dupes = sorted({s for s in slugs if slugs.count(s) > 1})
        if dupes:
            raise ValueError(f"project slugs must be unique: {', '.join(dupes)}")
        mark_featured(self.projects)
        return self


FEATURED_COUNT = 3


def updated_at(p: Project) -> datetime | None:
    """A project's `updated` as an aware datetime (a plain date counts as midnight UTC)."""
    u = p.updated
    if u is None:
        return None
    if isinstance(u, datetime):
        return u if u.tzinfo else u.replace(tzinfo=timezone.utc)
    return datetime(u.year, u.month, u.day, tzinfo=timezone.utc)


def featured_projects(projects: list[Project]) -> list[Project]:
    """Featured work: the newest `FEATURED_COUNT` dated projects, newest first; ties keep site.toml order."""
    dated = [p for p in projects if p.updated]
    return sorted(dated, key=lambda p: updated_at(p), reverse=True)[:FEATURED_COUNT]


def mark_featured(projects: list[Project]) -> None:
    """Set `featured` from the dates alone, so a flag set by hand in site.toml never sticks."""
    chosen = {id(p) for p in featured_projects(projects)}
    for p in projects:
        p.featured = id(p) in chosen


class ContactMessage(Strict):
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=3, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    message: str = Field(min_length=1, max_length=5000)


class ContactReceipt(BaseModel):
    ok: bool
    detail: str
