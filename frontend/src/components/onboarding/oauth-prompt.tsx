// ABOUTME: Inline OAuth prompt shown when a repository probe returns possibly_private=true.
// ABOUTME: Triggers a full-page navigation to the backend OAuth start endpoint (not a fetch call).

import { Lock } from "lucide-react";

import { getGitHubOAuthUrl, getGitLabOAuthUrl } from "@/api/auth";
import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";

type OAuthPromptProps = {
  provider: "github" | "gitlab";
  repoUrl: string;
  className?: string;
};

const PROVIDER_LABELS: Record<OAuthPromptProps["provider"], string> = {
  github: "GitHub",
  gitlab: "GitLab",
};

function getOAuthUrl(provider: OAuthPromptProps["provider"], repoUrl: string): string {
  return provider === "github" ? getGitHubOAuthUrl(repoUrl) : getGitLabOAuthUrl(repoUrl);
}

export function OAuthPrompt({ provider, repoUrl, className }: OAuthPromptProps) {
  const label = PROVIDER_LABELS[provider];

  function handleConnect() {
    logger.info("oauth_connect_initiated", { provider });
    // Full-page navigation, not a fetch call.
    // OAuth requires the browser to redirect to the provider's authorization page.
    window.location.href = getOAuthUrl(provider, repoUrl);
  }

  return (
    <div
      data-slot="oauth-prompt"
      className={cn(
        "rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800",
        "dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Lock className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-medium">This repository appears to be private.</p>
          <p className="text-amber-700 dark:text-amber-300">
            Connect your {label} account to scan private repositories.
          </p>
        </div>
      </div>
      <Button variant="default" size="sm" className="mt-3" onClick={handleConnect}>
        Connect {label}
      </Button>
    </div>
  );
}
