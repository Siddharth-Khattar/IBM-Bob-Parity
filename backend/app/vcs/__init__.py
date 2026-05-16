# ABOUTME: VCS provider abstraction package. Houses the Protocol interface and per-provider adapters.
# ABOUTME: Consumers import VCSAdapter Protocol and SourceType enum; never import github.py directly.

from app.vcs.adapter import ArtifactPayload, SourceType, VCSAdapter

__all__ = ["ArtifactPayload", "SourceType", "VCSAdapter"]
