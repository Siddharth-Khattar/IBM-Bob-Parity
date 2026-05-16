// ABOUTME: Repository URL input with inline validation using Zod and react-hook-form.
// ABOUTME: Lifts validated URL to parent via onValidUrl callback; detects provider from URL pattern.
import { zodResolver } from "@hookform/resolvers/zod";
import { GitBranch, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const repoUrlSchema = z.object({
  url: z
    .string()
    .url("Enter a valid URL")
    .refine(
      (v) => /^https?:\/\/(github\.com|gitlab\.com)\/[^/]+\/[^/]+/.test(v),
      "Only github.com and gitlab.com repositories are supported",
    ),
});

type RepoUrlFormValues = z.infer<typeof repoUrlSchema>;

type RepoUrlInputProps = {
  onValidUrl: (url: string) => void;
  isProbing: boolean;
};

function detectProvider(url: string): "github" | "gitlab" | null {
  if (/github\.com/.test(url)) return "github";
  if (/gitlab\.com/.test(url)) return "gitlab";
  return null;
}

export function RepoUrlInput({ onValidUrl, isProbing }: RepoUrlInputProps) {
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
                    {...field}
                  />
                </FormControl>
                {provider && (
                  <div
                    className={cn(
                      "absolute top-1/2 right-3 -translate-y-1/2",
                      "flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground",
                    )}
                  >
                    <GitBranch className="size-3.5" />
                    <span className="capitalize">{provider}</span>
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
