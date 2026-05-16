// ABOUTME: Repository URL input with inline validation using Zod and react-hook-form.
// ABOUTME: Lifts validated URL to parent via onValidUrl callback; detects provider from URL pattern.
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Official GitHub icon (from GitHub's brand assets)
function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-label="GitHub">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

// Official GitLab icon (from GitLab's brand assets)
function GitLabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-label="GitLab">
      <path d="M15.698 9.164l-.86-2.643-.002-.006-1.712-5.265a.456.456 0 00-.173-.234.436.436 0 00-.264-.09.437.437 0 00-.265.09.456.456 0 00-.173.234L10.537 6.515H5.463L3.751 1.25a.456.456 0 00-.173-.234.436.436 0 00-.264-.09.437.437 0 00-.265.09.456.456 0 00-.173.234L1.164 6.515l-.002.006-.86 2.643a.923.923 0 00.334 1.032l7.362 5.348 7.362-5.348a.923.923 0 00.334-1.032z" />
    </svg>
  );
}

const SUPPORTED_REPO_HOSTS = new Set(["github.com", "gitlab.com"]);

function hasRepositoryPath(hostname: string, pathSegments: string[]): boolean {
  if (hostname === "github.com") {
    return pathSegments.length >= 2;
  }

  const gitlabRouteDelimiterIndex = pathSegments.indexOf("-");
  if (gitlabRouteDelimiterIndex >= 0) {
    return gitlabRouteDelimiterIndex >= 2;
  }

  return pathSegments.length >= 2 && pathSegments[0] !== "-";
}

export function isSupportedRepoUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    const pathSegments = url.pathname.split("/").filter(Boolean);

    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.username === "" &&
      url.password === "" &&
      SUPPORTED_REPO_HOSTS.has(hostname) &&
      hasRepositoryPath(hostname, pathSegments)
    );
  } catch {
    return false;
  }
}

const repoUrlSchema = z.object({
  url: z
    .string()
    .url("Enter a valid URL")
    .refine(isSupportedRepoUrl, "Only github.com and gitlab.com repositories are supported"),
});

type RepoUrlFormValues = z.infer<typeof repoUrlSchema>;

type RepoUrlInputProps = {
  onValidUrl: (url: string) => void;
  isProbing: boolean;
  disabled?: boolean;
};

function detectProvider(url: string): "github" | "gitlab" | null {
  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (hostname === "github.com") return "github";
    if (hostname === "gitlab.com") return "gitlab";
  } catch {
    return null;
  }
  return null;
}

export function RepoUrlInput({ onValidUrl, isProbing, disabled = false }: RepoUrlInputProps) {
  const form = useForm<RepoUrlFormValues>({
    resolver: zodResolver(repoUrlSchema),
    defaultValues: { url: "" },
    mode: "onChange",
  });

  const watchedUrl = form.watch("url");
  const provider = detectProvider(watchedUrl);

  function handleSubmit(values: RepoUrlFormValues) {
    onValidUrl(values.url);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-3">
        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <div className="relative">
                <FormControl>
                  <Input
                    placeholder="https://github.com/owner/repo"
                    autoComplete="url"
                    className="pr-24"
                    disabled={disabled}
                    {...field}
                  />
                </FormControl>
                {provider && (
                  <div
                    className={cn(
                      "absolute top-1/2 right-3 -translate-y-1/2",
                      "flex items-center gap-1.5 rounded-sm px-2 py-1",
                      provider === "github"
                        ? "bg-[#24292f] text-white dark:bg-white dark:text-[#24292f]"
                        : "bg-[#FC6D26] text-white",
                    )}
                  >
                    {provider === "github" ? (
                      <GitHubIcon className="size-3.5" />
                    ) : (
                      <GitLabIcon className="size-3.5" />
                    )}
                  </div>
                )}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isProbing} className="w-full">
          {isProbing ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Checking repository...
            </>
          ) : (
            "Check Repository"
          )}
        </Button>
      </form>
    </Form>
  );
}
