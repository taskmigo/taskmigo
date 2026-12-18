"use client";

import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@taskmigo/ui/Sheet";
import { TaskmigoBrand } from "@taskmigo/ui/TaskmigoBrand";
import { ChevronRight, LogOut, Menu, Monitor, Moon, MoreHorizontal, PanelLeft, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";
import { matchesRoute, routes } from "#/routes.ts";
import { destinations, overview, settings, type Destination } from "./navigation";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

const AccessContext = createContext<Destination[] | undefined>(undefined);
export const useWorkspaceAccess = () => useContext(AccessContext);

function useReadableDestinations() {
  const sdk = useSDK();

  const access = useQuery({
    queryKey: ["workspace", "access"],
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const results = await Promise.all(
        destinations.map(async (destination) => {
          try {
            const result = await sdk.workspace.canRead({ destination: destination.capability }, { signal });

            return { capability: destination.capability, result };
          } catch {
            return;
          }
        }),
      );

      if (results.some((item) => item && !item.result.ok && item.result.status === 401)) {
        throw new SdkRequestError(401);
      }

      return results.flatMap((item) => (item?.result.ok ? [item.capability] : []));
    },
  });

  const readable = access.isSuccess ? new Set(access.data) : undefined;

  return readable ? destinations.filter((destination) => readable.has(destination.capability)) : undefined;
}

function setAppearance(value: "system" | "light" | "dark") {
  document.documentElement.classList.remove("light", "dark");
  if (value !== "system") {
    document.documentElement.classList.add(value);
  }
  localStorage.setItem("taskmigo-appearance", value);
}

function AccountMenu({ name, compact = false }: { name: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);

  const choose = (value: "system" | "light" | "dark") => {
    setAppearance(value);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label="Account menu"
        render={
          <Button
            variant="ghost"
            className={
              compact
                ? "size-11 p-0"
                : "h-14 w-full justify-start gap-3 px-2 md:max-lg:px-0 lg:group-data-[compact=true]/shell:px-0"
            }
          />
        }
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
          {name
            .split(" ")
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join("")}
        </span>
        {!compact && (
          <span
            className="min-w-0 flex-1 truncate text-left text-sm font-medium md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden"
            title={name}
          >
            {name}
          </span>
        )}
        {!compact && <MoreHorizontal className="md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden" />}
      </PopoverTrigger>
      <PopoverContent
        side={compact ? "bottom" : "top"}
        align={compact ? "end" : "start"}
        className="w-60 space-y-1 p-2"
        aria-label="My account"
      >
        <p className="px-2 py-2 text-sm font-medium">{name}</p>
        <Link
          href={routes.account}
          className={linkButtonVariants("ghost", "w-full justify-start")}
          onClick={() => setOpen(false)}
        >
          <UserRound /> My account
        </Link>
        <p className="border-t px-2 pt-3 text-xs font-medium text-muted-foreground">Appearance</p>
        <Button variant="ghost" className="w-full justify-start" onClick={() => choose("system")}>
          <Monitor /> System
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => choose("light")}>
          <Sun /> Light
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => choose("dark")}>
          <Moon /> Dark
        </Button>
        <SignOutForm className="border-t pt-1">
          <Button type="submit" variant="ghost" className="w-full justify-start">
            <LogOut /> Sign out
          </Button>
        </SignOutForm>
      </PopoverContent>
    </Popover>
  );
}

function isSettingsRoute(pathname: string) {
  return (
    pathname === routes.settings || destinations.some((item) => "group" in item && matchesRoute(pathname, item.href))
  );
}

function Navigation({ close }: { close?: () => void }) {
  const pathname = usePathname();
  const access = useWorkspaceAccess() ?? [];
  const settingsAvailable = access.some((item) => "group" in item);

  const link = (item: typeof overview | typeof settings | Destination) => {
    const selected = item.href === routes.settings ? isSettingsRoute(pathname) : matchesRoute(pathname, item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={selected ? "page" : undefined}
        title={item.title}
        aria-label={item.title}
        className={linkButtonVariants(
          selected ? "secondary" : "ghost",
          `h-11 w-full justify-start gap-3 px-3 md:max-lg:justify-center md:max-lg:px-0 lg:group-data-[compact=true]/shell:justify-center lg:group-data-[compact=true]/shell:px-0 ${selected ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`,
        )}
        {...(close ? { onClick: close } : {})}
      >
        <item.icon className="size-5 shrink-0" />
        <span className="md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden">{item.title}</span>
      </Link>
    );
  };

  return (
    <nav aria-label="Workspace navigation" className="flex flex-col gap-1">
      <p className="px-3 py-2 text-xs font-semibold text-muted-foreground md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden">
        Workspace
      </p>
      {link(overview)}
      {access.filter((item) => item.href === routes.tickets).map((item) => link(item))}
      {access.some((item) => item.href === routes.people || item.href === routes.groups) && (
        <p className="mt-4 px-3 py-2 text-xs font-semibold text-muted-foreground md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden">
          Team
        </p>
      )}
      {access.filter((item) => item.href === routes.people || item.href === routes.groups).map((item) => link(item))}
      {settingsAvailable && <div className="mt-4 border-t pt-3">{link(settings)}</div>}
    </nav>
  );
}

export function WorkspaceShell({ name, children }: { name: string; children: ReactNode }) {
  const access = useReadableDestinations();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    const value = localStorage.getItem("taskmigo-appearance");
    if (value === "light" || value === "dark") {
      setAppearance(value);
    }
  }, []);

  let pageTitle = destinations.find((item) => item.href === pathname)?.title ?? "Overview";
  if (isSettingsRoute(pathname)) {
    pageTitle = "Settings";
  } else if (matchesRoute(pathname, routes.tickets)) {
    pageTitle = "Tickets";
  } else if (matchesRoute(pathname, routes.people)) {
    pageTitle = "People";
  } else if (pathname === routes.account) {
    pageTitle = "My account";
  }

  return (
    <AccessContext.Provider value={access}>
      <div className="flex min-h-dvh">
        <aside
          data-compact={collapsed}
          className="group/shell sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-card p-3 md:flex md:w-14 md:max-lg:p-1 lg:w-55 lg:data-[compact=true]:w-14 lg:data-[compact=true]:p-1"
        >
          <div className="mb-6 hidden px-2 py-2 lg:block lg:group-data-[compact=true]/shell:hidden">
            <TaskmigoBrand />
          </div>
          <div className="mb-6 flex justify-center lg:hidden">
            <ClipboardMark />
          </div>
          <div className="mb-6 hidden justify-center lg:group-data-[compact=true]/shell:flex">
            <ClipboardMark />
          </div>
          <div className="flex-1 overflow-y-auto">
            <Navigation />
          </div>
          <div className="mt-3 border-t pt-3">
            <AccountMenu name={name} />
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-15 items-center gap-3 border-b bg-background px-4 md:h-14 md:px-6">
            <Sheet open={drawer} onOpenChange={setDrawer}>
              <SheetTrigger
                aria-label="Open navigation"
                render={<Button variant="ghost" size="md" iconOnly className="size-11 md:hidden" />}
              >
                <Menu />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-4">
                <SheetHeader>
                  <SheetTitle>
                    <TaskmigoBrand />
                  </SheetTitle>
                  <SheetDescription>Workspace navigation</SheetDescription>
                </SheetHeader>
                <Navigation close={() => setDrawer(false)} />
                <div className="mt-auto">
                  <AccountMenu name={name} />
                </div>
              </SheetContent>
            </Sheet>
            <Button
              variant="ghost"
              size="md"
              iconOnly
              className="hidden lg:inline-flex"
              aria-label="Toggle sidebar"
              onClick={() => setCollapsed((value) => !value)}
            >
              <PanelLeft />
            </Button>
            <span className="hidden text-sm text-muted-foreground sm:inline">Workspace</span>
            <ChevronRight className="hidden size-3 text-muted-foreground sm:inline" />
            <span className="text-sm font-medium">{pageTitle}</span>
            <div className="ml-auto md:hidden">
              <AccountMenu name={name} compact />
            </div>
            <Button
              variant="ghost"
              size="md"
              iconOnly
              className="ml-auto hidden md:inline-flex"
              aria-label="Toggle appearance"
              onClick={() => {
                const dark =
                  document.documentElement.classList.contains("dark") ||
                  (!document.documentElement.classList.contains("light") &&
                    matchMedia("(prefers-color-scheme: dark)").matches);

                setAppearance(dark ? "light" : "dark");
              }}
            >
              <Sun />
            </Button>
          </header>
          <main className="mx-auto w-full max-w-screen-2xl p-4 md:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </AccessContext.Provider>
  );
}

function ClipboardMark() {
  return (
    <span
      className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground"
      aria-label="Taskmigo"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M18 6 7 17l-5-5M22 10l-7 7-2-2" />
      </svg>
    </span>
  );
}
