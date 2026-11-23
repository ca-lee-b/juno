"use client";

import { request } from "@/lib/request";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock, Hash, Plus, Search, Settings } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from "@/components/shadcn/command";
import type { TaskListResponse } from "@/lib/tasks";

export function WorkspaceCommandMenu({
  connected,
  blocked,
  newTask,
  allTasks,
  lookup,
  connection,
  navigate,
}: {
  connected: boolean;
  blocked: boolean;
  newTask: () => void;
  allTasks: () => void;
  lookup: () => void;
  connection: () => void;
  navigate: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const tasks = useQuery({
    queryKey: ["tasks", "command-menu", search],
    enabled: open && connected,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ search, limit: "20", offset: "0" });
      return request<TaskListResponse>(`/api/tasks?${params}`, { signal });
    },
  });
  const actions = useMemo(
    () => [
      {
        value: "new",
        label: "New task",
        description: "Start from a GitHub issue",
        icon: Plus,
        shortcut: "n",
        onSelect: newTask,
      },
      {
        value: "all",
        label: "View all tasks",
        icon: ArrowRight,
        shortcut: "t",
        keywords: ["home", "overview"],
        onSelect: allTasks,
      },
      {
        value: "lookup",
        label: "Open a task by ID",
        icon: Hash,
        shortcut: "o",
        onSelect: lookup,
      },
      {
        value: "connection",
        label: "Connection settings",
        icon: Settings,
        shortcut: "c",
        keywords: ["API", "connect"],
        onSelect: connection,
      },
    ],
    [newTask, allTasks, lookup, connection],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !blocked &&
        !event.isComposing &&
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setOpen((previous) => !previous);
        setQuery("");
        setSearch("");
        return;
      }
      if (
        blocked ||
        open ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [role='textbox'], [role='dialog']"))
      )
        return;
      const action = actions.find((item) => item.shortcut === event.key.toLowerCase());
      if (action) {
        event.preventDefault();
        action.onSelect?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actions, blocked, open]);

  const waiting = query.trim() !== search || tasks.isFetching;
  const matches = connected && query.trim() === search ? (tasks.data?.tasks ?? []) : [];
  const matchingActions = actions.filter((action) =>
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((term) =>
        [action.label, action.description, ...(action.keywords ?? [])]
          .join(" ")
          .toLowerCase()
          .includes(term),
      ),
  );
  function run(action: () => void) {
    setOpen(false);
    setQuery("");
    setSearch("");
    action();
  }

  return (
    <>
      <Button
        variant="outline"
        className="sm:min-w-44"
        aria-label="Search tasks and actions"
        aria-keyshortcuts="Meta+K Control+K"
        onClick={() => setOpen(true)}
      >
        <Search />
        <span className="hidden sm:inline">Search</span>
        <CommandShortcut className="hidden sm:inline">⌘/Ctrl K</CommandShortcut>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setQuery("");
            setSearch("");
          }
        }}
        title="Search tasks and actions"
      >
        <Command label="Search tasks and actions" shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search tasks or run an action…"
          />
          <CommandList>
            {!tasks.isError && <CommandEmpty>
              {waiting && connected ? "Searching tasks…" : "No matching tasks or actions."}
            </CommandEmpty>}
            {matchingActions.length > 0 && (
              <CommandGroup heading="Quick actions">
                {matchingActions.map((action) => (
                  <CommandItem
                    key={action.value}
                    value={action.value}
                    onSelect={() => run(action.onSelect)}
                  >
                    <action.icon />
                    <span>{action.label}</span>
                    <CommandShortcut>{action.shortcut.toUpperCase()}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {matches.length > 0 && (
              <CommandGroup heading={search ? "Tasks" : "Recent tasks"}>
                {matches.map((task) => (
                  <CommandItem
                    key={task.id}
                    value={task.id}
                    onSelect={() => run(() => navigate(task.id))}
                  >
                    <Clock />
                    <span className="truncate">
                      {task.input.owner}/{task.input.repo} #{task.input.issueNumber}
                    </span>
                    <span className="ml-auto capitalize text-muted-foreground">{task.status}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          <p role="status" className="px-4 py-2 text-caption text-muted-foreground">
            {!connected
              ? "Connect your API to search tasks."
              : tasks.isError
                ? <>Could not load tasks. <Button variant="link" onClick={() => void tasks.refetch()}>Try again</Button></>
                : waiting
                  ? "Searching tasks…"
                  : tasks.data?.hasMore
                    ? "Showing the first 20 matches. Refine your search for more."
                    : !tasks.data?.tasks.length
                      ? "No tasks found."
                      : "Search by repository, issue number, or task ID."}
          </p>
        </Command>
      </CommandDialog>
    </>
  );
}
