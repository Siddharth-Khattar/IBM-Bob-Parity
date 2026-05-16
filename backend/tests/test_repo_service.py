# ABOUTME: Tests repository URL normalization for GitHub and GitLab onboarding inputs.
# ABOUTME: Covers deep web URLs, clone suffixes, and GitLab nested namespace paths.

from __future__ import annotations

import pytest

from app.services.repo_service import parse_repo_url, parse_repository_url


class TestParseRepositoryUrl:
    @pytest.mark.parametrize(
        ("url", "expected"),
        [
            (
                "https://github.com/abhigyanpatwari/GitNexus",
                ("github", "abhigyanpatwari", "GitNexus"),
            ),
            (
                "https://github.com/abhigyanpatwari/GitNexus/pulls",
                ("github", "abhigyanpatwari", "GitNexus"),
            ),
            (
                "https://github.com/repowise-dev/repowise/tree/main",
                ("github", "repowise-dev", "repowise"),
            ),
            (
                "https://github.com/repowise-dev/repowise/blob/main/plugins/claude-code/.mcp.json",
                ("github", "repowise-dev", "repowise"),
            ),
            (
                "https://github.com/repowise-dev/repowise.git?tab=readme-ov-file#install",
                ("github", "repowise-dev", "repowise"),
            ),
            (
                "https://www.github.com/repowise-dev/repowise/",
                ("github", "repowise-dev", "repowise"),
            ),
            (
                "https://gitlab.com/gitlab-ai-hackathon/participants/35153311",
                ("gitlab", "gitlab-ai-hackathon/participants", "35153311"),
            ),
            (
                "https://gitlab.com/group/subgroup/project/-/blob/main/README.md",
                ("gitlab", "group/subgroup", "project"),
            ),
            (
                "https://gitlab.com/group/subgroup/project/merge_requests/12",
                ("gitlab", "group/subgroup", "project"),
            ),
            (
                "https://gitlab.com/group/subgroup/project.git",
                ("gitlab", "group/subgroup", "project"),
            ),
        ],
    )
    def test_extracts_repository_identity(self, url: str, expected: tuple[str, str, str]) -> None:
        assert parse_repo_url(url) == expected

    def test_returns_canonical_repository_url(self) -> None:
        parsed = parse_repository_url("https://github.com/repowise-dev/repowise/blob/main/README.md")

        assert parsed.canonical_url == "https://github.com/repowise-dev/repowise"

    @pytest.mark.parametrize(
        "url",
        [
            "git@github.com:owner/repo.git",
            "https://github.com/owner",
            "https://example.com/owner/repo",
            "https://token@github.com/owner/repo",
            "https://gitlab.com/-/dashboard",
        ],
    )
    def test_rejects_unsupported_or_incomplete_urls(self, url: str) -> None:
        with pytest.raises(ValueError):
            parse_repo_url(url)
