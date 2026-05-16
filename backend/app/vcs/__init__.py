# ABOUTME: VCS provider abstraction package. Houses the Protocol interface and per-provider adapters.
# ABOUTME: Consumers import VCSAdapter Protocol and SourceType enum; adapters are resolved via repo_service factory.

from app.vcs.adapter import ArtifactPayload, SourceType, VCSAdapter
from app.vcs.github import GitHubAdapter
from app.vcs.gitlab import GitLabAdapter

__all__ = ["ArtifactPayload", "GitHubAdapter", "GitLabAdapter", "SourceType", "VCSAdapter"]
