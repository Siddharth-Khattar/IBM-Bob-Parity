// ABOUTME: Items demo screen. Lists current items via TanStack Query + creates new ones via RHF + Zod + mutation.
// ABOUTME: Use this as the canonical "how to add a model + endpoint + page" recipe in forks.
import { zodResolver } from "@hookform/resolvers/zod";
import { type UseQueryResult, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { z } from "zod";

import { createItem, type Item, listItems } from "@/api/items";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const itemCreateSchema = z.object({
  name: z.string().trim().min(1, "Give it a name").max(200, "Keep it under 200 characters"),
});

type ItemCreateInput = z.infer<typeof itemCreateSchema>;

export function ItemsPage() {
  const queryClient = useQueryClient();
  const itemsQuery = useQuery({
    queryKey: ["items"],
    queryFn: listItems,
  });

  const form = useForm<ItemCreateInput>({
    resolver: zodResolver(itemCreateSchema),
    defaultValues: { name: "" },
  });

  const createMutation = useMutation({
    mutationFn: createItem,
    onSuccess: async () => {
      form.reset({ name: "" });
      await queryClient.invalidateQueries({ queryKey: ["items"] });
    },
  });
  const nameError = formStateErrorMessage(form.formState.errors.name?.message);
  const mutationError = createMutation.error?.message;
  const nameDescriptionId = "item-name-description";
  const nameErrorId = "item-name-error";
  const mutationErrorId = "item-create-error";

  return (
    <div className="mx-auto flex min-h-0 max-w-2xl flex-col gap-8 px-6 py-16">
      <header className="space-y-2">
        <Link
          className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
          to="/"
        >
          ← Home
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Items</h1>
        <p className="text-muted-foreground">
          Sample feature wired all the way through: <code>POST /api/v1/items</code> writes to
          Postgres and bounces back into the list below.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Add an item</CardTitle>
          <CardDescription>
            Validation runs through Zod; submission goes through TanStack Query.
          </CardDescription>
        </CardHeader>
        <form onSubmit={form.handleSubmit((values) => createMutation.mutate(values))} noValidate>
          <CardContent className="space-y-3">
            <Label htmlFor="item-name">Name</Label>
            <Input
              aria-describedby={[
                nameDescriptionId,
                nameError ? nameErrorId : undefined,
                mutationError ? mutationErrorId : undefined,
              ]
                .filter(Boolean)
                .join(" ")}
              aria-invalid={Boolean(nameError || mutationError)}
              autoComplete="off"
              id="item-name"
              placeholder="e.g. first thing"
              {...form.register("name")}
            />
            <p className="sr-only" id={nameDescriptionId}>
              Enter a name for the item.
            </p>
            {nameError ? (
              <p className="text-sm text-destructive" id={nameErrorId} role="alert">
                {nameError}
              </p>
            ) : null}
            {mutationError ? (
              <p className="text-sm text-destructive" id={mutationErrorId} role="alert">
                {mutationError}
              </p>
            ) : null}
          </CardContent>
          <CardFooter>
            <Button disabled={createMutation.isPending} type="submit">
              {createMutation.isPending ? "Saving..." : "Save item"}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent items</CardTitle>
          <CardDescription>
            {itemsQuery.isPending
              ? "Loading..."
              : itemsQuery.error
                ? "Could not reach the API."
                : `${String(itemsQuery.data?.length ?? 0)} item(s)`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ItemsBody query={itemsQuery} />
        </CardContent>
      </Card>
    </div>
  );
}

function formStateErrorMessage(message: string | undefined) {
  return message && message.length > 0 ? message : undefined;
}

function ItemsBody({ query }: { query: UseQueryResult<Item[], Error> }) {
  if (query.isPending) {
    return <p className="text-sm text-muted-foreground">Loading items...</p>;
  }

  if (query.error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        Could not load items. Try again in a moment.
      </p>
    );
  }

  return <ItemList items={query.data} />;
}

function ItemList({ items }: { items: Item[] | undefined }) {
  if (!items || items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing yet. Add one above and it will appear here.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li className="flex items-center justify-between gap-4 py-3" key={item.id}>
          <span className="font-medium">{item.name}</span>
          <time
            className="text-xs uppercase tracking-wide text-muted-foreground"
            dateTime={item.created_at}
          >
            {new Date(item.created_at).toLocaleString()}
          </time>
        </li>
      ))}
    </ul>
  );
}
