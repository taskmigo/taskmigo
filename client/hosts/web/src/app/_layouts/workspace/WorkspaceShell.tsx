"use client";

import { Breadcrumb, BreadcrumbList } from "@taskmigo/ui/Breadcrumb";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { ContentCard } from "@taskmigo/ui/ContentCard";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@taskmigo/ui/Sheet";
import { TaskmigoBrand } from "@taskmigo/ui/TaskmigoBrand";
import {
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Sun,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";
import { matchesRoute, routes } from "#/routes.ts";
import { localPreference } from "./local-preference";
import { BreadcrumbSlot } from "./PageTitle";
import { destinations, isSettingsRoute, overview, settings, type Destination } from "./navigation";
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

type PageWidth = "container" | "fluid";
type ThemeColor = "indigo" | "blue";

function usePreference<Value extends string>(preference: ReturnType<typeof localPreference<Value>>) {
  return useSyncExternalStore(preference.subscribe, preference.read, () => preference.fallback);
}

const pageWidthPreference = localPreference<PageWidth>("taskmigo-page-width", "container", ["container", "fluid"]);
const themeColorPreference = localPreference<ThemeColor>("taskmigo-theme-color", "indigo", ["indigo", "blue"]);

/** Lets colors fade while the theme changes, without keeping transitions on every element. */
function animateThemeChange() {
  const root = document.documentElement;

  root.dataset["themeAnimating"] = "";

  globalThis.setTimeout(() => {
    delete root.dataset["themeAnimating"];
  }, 300);
}

function setAppearance(value: "system" | "light" | "dark") {
  animateThemeChange();
  document.documentElement.classList.remove("light", "dark");
  if (value !== "system") {
    document.documentElement.classList.add(value);
  }
  localStorage.setItem("taskmigo-appearance", value);
}

function AccountMenu({ name, compact = false }: { name: string; compact?: boolean }) {
  const pageWidth = usePreference(pageWidthPreference);
  const themeColor = usePreference(themeColorPreference);
  const t = useTranslations("shell");
  const [open, setOpen] = useState(false);

  const choose = (value: "system" | "light" | "dark") => {
    setAppearance(value);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={t("accountMenu")}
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
        aria-label={t("myAccount")}
      >
        <p className="px-2 py-2 text-sm font-medium">{name}</p>
        <Link
          href={routes.account}
          className={linkButtonVariants("ghost", "w-full justify-start")}
          onClick={() => setOpen(false)}
        >
          <UserRound /> {t("myAccount")}
        </Link>
        <p className="border-t px-2 pt-3 text-xs font-medium text-muted-foreground">{t("appearance")}</p>
        <Button variant="ghost" className="w-full justify-start" onClick={() => choose("system")}>
          <Monitor /> {t("appearanceSystem")}
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => choose("light")}>
          <Sun /> {t("appearanceLight")}
        </Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => choose("dark")}>
          <Moon /> {t("appearanceDark")}
        </Button>
        <p className="hidden border-t px-2 pt-3 text-xs font-medium text-muted-foreground lg:block">
          {t("layoutWidth")}
        </p>
        <Button
          variant="ghost"
          aria-pressed={pageWidth === "container"}
          className="hidden w-full justify-start aria-pressed:bg-muted lg:inline-flex"
          onClick={() => pageWidthPreference.store("container")}
        >
          <Minimize2 /> {t("layoutContainer")}
        </Button>
        <Button
          variant="ghost"
          aria-pressed={pageWidth === "fluid"}
          className="hidden w-full justify-start aria-pressed:bg-muted lg:inline-flex"
          onClick={() => pageWidthPreference.store("fluid")}
        >
          <Maximize2 /> {t("layoutFluid")}
        </Button>
        <p className="border-t px-2 pt-3 text-xs font-medium text-muted-foreground">{t("themeColor")}</p>
        <Button
          variant="ghost"
          aria-pressed={themeColor === "indigo"}
          className="w-full justify-start aria-pressed:bg-muted"
          onClick={() => themeColorPreference.store("indigo")}
        >
          <span aria-hidden="true" className="size-3 rounded-full bg-[#4f46e5] dark:bg-[#a5b4fc]" />
          {t("themeColorIndigo")}
        </Button>
        <Button
          variant="ghost"
          aria-pressed={themeColor === "blue"}
          className="w-full justify-start aria-pressed:bg-muted"
          onClick={() => themeColorPreference.store("blue")}
        >
          <span aria-hidden="true" className="size-3 rounded-full bg-[#2563eb] dark:bg-[#93c5fd]" />
          {t("themeColorBlue")}
        </Button>
        <SignOutForm className="border-t pt-1">
          <Button type="submit" variant="ghost" className="w-full justify-start">
            <LogOut /> {t("signOut")}
          </Button>
        </SignOutForm>
      </PopoverContent>
    </Popover>
  );
}

function Navigation({ close }: { close?: () => void }) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const access = useWorkspaceAccess() ?? [];
  const settingsAvailable = access.some((item) => "group" in item);

  const link = (item: typeof overview | typeof settings | Destination) => {
    const title = t(`nav.${item.label}`);
    const selected = item.href === routes.settings ? isSettingsRoute(pathname) : matchesRoute(pathname, item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={selected ? "page" : undefined}
        title={title}
        aria-label={title}
        className={linkButtonVariants(
          selected ? "secondary" : "ghost",
          `h-11 w-full justify-start gap-3 px-3 md:max-lg:justify-center md:max-lg:px-0 lg:group-data-[compact=true]/shell:justify-center lg:group-data-[compact=true]/shell:px-0 ${selected ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`,
        )}
        {...(close ? { onClick: close } : {})}
      >
        <item.icon className="size-5 shrink-0" />
        <span className="md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden">{title}</span>
      </Link>
    );
  };

  return (
    <nav aria-label={t("workspaceNavigation")} className="flex flex-col gap-1">
      <p className="px-3 py-2 text-xs font-semibold text-muted-foreground md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden">
        {t("workspace")}
      </p>
      {link(overview)}
      {access.filter((item) => item.href === routes.tickets).map((item) => link(item))}
      {access.some((item) => item.href === routes.people || item.href === routes.groups) && (
        <p className="mt-4 px-3 py-2 text-xs font-semibold text-muted-foreground md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden">
          {t("team")}
        </p>
      )}
      {access.filter((item) => item.href === routes.people || item.href === routes.groups).map((item) => link(item))}
      {settingsAvailable && <div className="mt-4 border-t pt-3">{link(settings)}</div>}
    </nav>
  );
}

export function WorkspaceShell({ name, children }: { name: string; children: ReactNode }) {
  const t = useTranslations("shell");
  const access = useReadableDestinations();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  const pageWidth = usePreference(pageWidthPreference);
  const themeColor = usePreference(themeColorPreference);
  const [titleSlot, setTitleSlot] = useState<HTMLOListElement>();
  const titleReference = useCallback((element: HTMLOListElement | null) => setTitleSlot(element ?? undefined), []);

  useEffect(() => {
    const root = document.documentElement;

    if (root.dataset["themeColor"] !== undefined && root.dataset["themeColor"] !== themeColor) {
      animateThemeChange();
    }
    root.dataset["themeColor"] = themeColor;
  }, [themeColor]);

  useEffect(() => {
    const value = localStorage.getItem("taskmigo-appearance");
    if (value === "light" || value === "dark") {
      setAppearance(value);
    }
  }, []);

  return (
    <AccessContext.Provider value={access}>
      <div className="flex min-h-dvh">
        <aside
          data-compact={collapsed}
          className="group/shell sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-card px-3 pb-3 md:flex md:w-14 md:max-lg:px-1 md:max-lg:pb-1 lg:w-64 lg:data-[compact=true]:w-14 lg:data-[compact=true]:px-1 lg:data-[compact=true]:pb-1"
        >
          <div className="mb-2 hidden h-14 items-center px-2 lg:flex lg:group-data-[compact=true]/shell:hidden">
            <TaskmigoBrand />
          </div>
          <div className="mb-2 flex h-14 items-center justify-center lg:hidden">
            <ClipboardMark />
          </div>
          <div className="mb-2 hidden h-14 items-center justify-center lg:group-data-[compact=true]/shell:flex">
            <ClipboardMark />
          </div>
          <div className="flex-1 overflow-y-auto">
            <Navigation />
          </div>
          <div className="mt-3 border-t pt-3">
            <AccountMenu name={name} />
          </div>
        </aside>
        <div className="min-w-0 flex-1 bg-[#ececf0] dark:bg-[#111113]">
          <header className="sticky top-0 z-20 flex h-15 items-center gap-3 border-b bg-[#ececf0] px-4 md:h-14 dark:bg-[#111113] md:px-6">
            <Sheet open={drawer} onOpenChange={setDrawer}>
              <SheetTrigger
                aria-label={t("openNavigation")}
                render={<Button variant="ghost" size="md" iconOnly className="size-11 md:hidden" />}
              >
                <Menu />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-4">
                <SheetHeader>
                  <SheetTitle>
                    <TaskmigoBrand />
                  </SheetTitle>
                  <SheetDescription>{t("workspaceNavigation")}</SheetDescription>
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
              aria-label={t("toggleSidebar")}
              onClick={() => setCollapsed((value) => !value)}
            >
              <PanelLeft />
            </Button>
            <Breadcrumb aria-label={t("breadcrumb")} className="min-w-0">
              <BreadcrumbList ref={titleReference} className="flex-nowrap sm:gap-2" />
            </Breadcrumb>
            <div className="ml-auto md:hidden">
              <AccountMenu name={name} compact />
            </div>
            <Button
              variant="ghost"
              size="md"
              iconOnly
              className="ml-auto hidden md:inline-flex"
              aria-label={t("toggleAppearance")}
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
          <main
            data-page-width={pageWidth}
            className="mx-auto w-full p-2 data-[page-width=container]:max-w-7xl sm:p-4 lg:p-6"
          >
            <BreadcrumbSlot value={titleSlot}>
              {matchesRoute(pathname, routes.overview) ? children : <ContentCard>{children}</ContentCard>}
            </BreadcrumbSlot>
          </main>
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
