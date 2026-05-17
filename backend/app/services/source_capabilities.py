# ABOUTME: Backend-owned source capability contract for scan source IDs and provider support.
# ABOUTME: Keeps onboarding and scan validation aligned with implemented backend fetchers.

from __future__ import annotations

from dataclasses import dataclass

from app.vcs.adapter import SourceType

SUPPORTED_PROVIDERS = ("github", "gitlab")
CANONICAL_SOURCE_TYPES: tuple[SourceType, ...] = (
    SourceType.CODE,
    SourceType.PULL_REQUESTS,
    SourceType.REVIEWS,
    SourceType.ISSUES,
    SourceType.COMMITS,
    SourceType.WIKI,
    SourceType.PIPELINES,
)


@dataclass(frozen=True, slots=True)
class SourceCapability:
    source_type: SourceType
    label: str
    provider_support: dict[str, bool]
    implemented: bool
    default_selected: bool
    unsupported_reason: str | None

    def is_supported_for_provider(self, provider: str | None) -> bool:
        if provider is None:
            return self.implemented and any(self.provider_support.values())
        return self.implemented and self.provider_support.get(provider, False)

    def reason_for_provider(self, provider: str | None) -> str | None:
        if self.is_supported_for_provider(provider):
            return None
        if provider is not None and provider not in SUPPORTED_PROVIDERS:
            return f"Provider '{provider}' is not supported."
        if not self.implemented:
            return self.unsupported_reason
        return f"{self.label} is not available for {provider} repositories."


@dataclass(frozen=True, slots=True)
class UnsupportedSourceSelection:
    source_type: str
    reason: str


@dataclass(frozen=True, slots=True)
class SourceSelectionValidation:
    source_types: list[str]
    invalid_source_types: list[str]
    unsupported_source_types: list[UnsupportedSourceSelection]

    @property
    def is_valid(self) -> bool:
        return not self.invalid_source_types and not self.unsupported_source_types


_CAPABILITIES: tuple[SourceCapability, ...] = (
    SourceCapability(
        source_type=SourceType.CODE,
        label="Code",
        provider_support={"github": True, "gitlab": True},
        implemented=False,
        default_selected=False,
        unsupported_reason="Code fetching is not implemented yet.",
    ),
    SourceCapability(
        source_type=SourceType.PULL_REQUESTS,
        label="Pull Requests",
        provider_support={"github": True, "gitlab": True},
        implemented=True,
        default_selected=True,
        unsupported_reason=None,
    ),
    SourceCapability(
        source_type=SourceType.REVIEWS,
        label="Reviews",
        provider_support={"github": True, "gitlab": True},
        implemented=False,
        default_selected=False,
        unsupported_reason="Review fetching is not implemented yet.",
    ),
    SourceCapability(
        source_type=SourceType.ISSUES,
        label="Issues",
        provider_support={"github": True, "gitlab": True},
        implemented=False,
        default_selected=False,
        unsupported_reason="Issue fetching is not implemented yet.",
    ),
    SourceCapability(
        source_type=SourceType.COMMITS,
        label="Commits",
        provider_support={"github": True, "gitlab": True},
        implemented=True,
        default_selected=True,
        unsupported_reason=None,
    ),
    SourceCapability(
        source_type=SourceType.WIKI,
        label="Wiki",
        provider_support={"github": True, "gitlab": True},
        implemented=False,
        default_selected=False,
        unsupported_reason="Wiki fetching is not implemented yet.",
    ),
    SourceCapability(
        source_type=SourceType.PIPELINES,
        label="Pipelines",
        provider_support={"github": True, "gitlab": True},
        implemented=False,
        default_selected=False,
        unsupported_reason="Pipeline fetching is not implemented yet.",
    ),
)

_CAPABILITY_BY_ID = {capability.source_type.value: capability for capability in _CAPABILITIES}


def list_source_capabilities() -> list[SourceCapability]:
    return list(_CAPABILITIES)


def get_source_capability(source_type: str) -> SourceCapability | None:
    return _CAPABILITY_BY_ID.get(source_type)


def validate_source_selection(provider: str, source_types: list[str]) -> SourceSelectionValidation:
    invalid_source_types: list[str] = []
    unsupported_source_types: list[UnsupportedSourceSelection] = []
    canonical_source_types: list[str] = []
    seen_source_types: set[str] = set()

    for source_type in source_types:
        if source_type in seen_source_types:
            continue
        seen_source_types.add(source_type)

        capability = get_source_capability(source_type)
        if capability is None:
            invalid_source_types.append(source_type)
            continue

        reason = capability.reason_for_provider(provider)
        if reason is not None:
            unsupported_source_types.append(UnsupportedSourceSelection(source_type=source_type, reason=reason))
            continue

        canonical_source_types.append(source_type)

    return SourceSelectionValidation(
        source_types=canonical_source_types,
        invalid_source_types=invalid_source_types,
        unsupported_source_types=unsupported_source_types,
    )
