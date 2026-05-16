// ABOUTME: Centralized OAuth URL construction for GitHub and GitLab authorization flows.
// ABOUTME: Full-page navigation (not fetch) since OAuth requires browser redirects to provider sites.

/**
 * Build the backend URL that initiates GitHub OAuth authorization code flow.
 * The backend handles the redirect to github.com and the callback token exchange.
 */
export function getGitHubOAuthUrl(repoUrl: string): string {
  return `/api/v1/auth/github/start?repo_url=${encodeURIComponent(repoUrl)}`;
}

/**
 * Build the backend URL that initiates GitLab OAuth authorization code flow.
 * Placeholder for Plan 03 (GitLab adapter); follows the same pattern as GitHub.
 */
export function getGitLabOAuthUrl(repoUrl: string): string {
  return `/api/v1/auth/gitlab/start?repo_url=${encodeURIComponent(repoUrl)}`;
}
