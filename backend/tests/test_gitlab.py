# ABOUTME: Tests for GitLab VCS adapter and session service GitLab token storage.
# ABOUTME: Verifies adapter structure, probe 403/404 handling, and token persistence.

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import pytest

from app.vcs.gitlab import GitLabAdapter, _get_encoded_path, _is_bot_mr, _parse_last_page


class TestGetEncodedPath:
    def test_encodes_slash(self) -> None:
        assert _get_encoded_path("owner", "repo") == "owner%2Frepo"

    def test_encodes_special_chars(self) -> None:
        assert _get_encoded_path("my-org", "my.repo") == "my-org%2Fmy.repo"


class TestIsBotMr:
    def test_known_bot_name(self) -> None:
        mr = {"author": {"username": "renovate-bot"}, "changes_count": "50", "user_notes_count": 5}
        assert _is_bot_mr(mr) is True

    def test_username_ending_with_bot(self) -> None:
        mr = {"author": {"username": "my-custom-bot"}, "changes_count": "50", "user_notes_count": 5}
        assert _is_bot_mr(mr) is True

    def test_trivial_mr(self) -> None:
        mr = {"author": {"username": "developer"}, "changes_count": "5", "user_notes_count": 0}
        assert _is_bot_mr(mr) is True

    def test_real_mr(self) -> None:
        mr = {"author": {"username": "developer"}, "changes_count": "25", "user_notes_count": 3}
        assert _is_bot_mr(mr) is False


class TestParseLastPage:
    def test_valid_link_header(self) -> None:
        header = '<https://gitlab.com/api/v4/projects/123/merge_requests?page=42&per_page=1>; rel="last"'
        assert _parse_last_page(header) == 42

    def test_no_link_header(self) -> None:
        assert _parse_last_page(None) is None

    def test_no_last_rel(self) -> None:
        header = '<https://gitlab.com/api/v4/projects/123/merge_requests?page=2>; rel="next"'
        assert _parse_last_page(header) is None


class TestGitLabAdapterProbe:
    @pytest.mark.anyio
    async def test_probe_returns_possibly_private_on_404(self) -> None:
        adapter = GitLabAdapter()
        mock_response = AsyncMock()
        mock_response.status_code = 404

        with patch("app.vcs.gitlab.httpx.AsyncClient") as mock_client_cls:
            mock_client = AsyncMock()
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=False)
            mock_client.get = AsyncMock(return_value=mock_response)
            mock_client_cls.return_value = mock_client

            result = await adapter.probe_repository("owner", "repo")

        assert result == {"exists": False, "possibly_private": True}

    @pytest.mark.anyio
    async def test_probe_returns_possibly_private_on_403(self) -> None:
        adapter = GitLabAdapter()
        mock_response = AsyncMock()
        mock_response.status_code = 403

        with patch("app.vcs.gitlab.httpx.AsyncClient") as mock_client_cls:
            mock_client = AsyncMock()
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=False)
            mock_client.get = AsyncMock(return_value=mock_response)
            mock_client_cls.return_value = mock_client

            result = await adapter.probe_repository("owner", "repo")

        assert result == {"exists": False, "possibly_private": True}

    @pytest.mark.anyio
    async def test_probe_returns_not_possibly_private_when_token_present(self) -> None:
        adapter = GitLabAdapter()
        mock_response = AsyncMock()
        mock_response.status_code = 404

        with patch("app.vcs.gitlab.httpx.AsyncClient") as mock_client_cls:
            mock_client = AsyncMock()
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=False)
            mock_client.get = AsyncMock(return_value=mock_response)
            mock_client_cls.return_value = mock_client

            result = await adapter.probe_repository("owner", "repo", access_token="token123")

        assert result == {"exists": False, "possibly_private": False}

    @pytest.mark.anyio
    async def test_probe_returns_exists_for_public_project(self) -> None:
        adapter = GitLabAdapter()
        mock_response = AsyncMock()
        mock_response.status_code = 200
        mock_response.json = lambda: {"visibility": "public", "default_branch": "main"}

        with patch("app.vcs.gitlab.httpx.AsyncClient") as mock_client_cls:
            mock_client = AsyncMock()
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=False)
            mock_client.get = AsyncMock(return_value=mock_response)
            mock_client_cls.return_value = mock_client

            result = await adapter.probe_repository("owner", "repo")

        assert result == {"exists": True, "private": False, "default_branch": "main"}


class TestStoreGitlabToken:
    @pytest.mark.anyio
    async def test_store_gitlab_token_sets_attribute(self) -> None:
        from app.services.session_service import store_gitlab_token

        mock_db = AsyncMock()
        mock_session = AsyncMock()
        mock_session.gitlab_access_token = None
        mock_session.id = "test-id"

        await store_gitlab_token(mock_db, mock_session, "gl-token-123")

        assert mock_session.gitlab_access_token == "gl-token-123"
        mock_db.add.assert_called_once_with(mock_session)
