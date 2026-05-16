// ABOUTME: Tests onboarding repository URL support without rendering the form.
// ABOUTME: Guards against rejecting valid GitHub and GitLab deep links.
import { describe, expect, it } from "vitest";

import { isSupportedRepoUrl } from "@/components/onboarding/repo-url-input";

describe("isSupportedRepoUrl", () => {
  it.each([
    "https://github.com/abhigyanpatwari/GitNexus",
    "https://github.com/abhigyanpatwari/GitNexus/pulls",
    "https://github.com/repowise-dev/repowise/tree/main",
    "https://github.com/repowise-dev/repowise/blob/main/plugins/claude-code/.mcp.json",
    "https://gitlab.com/gitlab-ai-hackathon/participants/35153311",
    "https://gitlab.com/group/subgroup/project/-/blob/main/README.md",
  ])("accepts %s", (url) => {
    expect(isSupportedRepoUrl(url)).toBe(true);
  });

  it.each([
    "not-a-url",
    "git@github.com:owner/repo.git",
    "https://github.com/owner",
    "https://token@github.com/owner/repo",
    "https://gitlab.com/-/dashboard",
    "https://github.example.com/owner/repo",
    "https://example.com/owner/repo",
  ])("rejects %s", (url) => {
    expect(isSupportedRepoUrl(url)).toBe(false);
  });
});
