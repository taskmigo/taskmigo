"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { defaultOrganizationId } from "@taskmigo/protocol";
import { Breadcrumb, BreadcrumbList } from "@taskmigo/ui/Breadcrumb";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { ContentCard } from "@taskmigo/ui/ContentCard";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@taskmigo/ui/Sheet";
import { TaskmigoBrand } from "@taskmigo/ui/TaskmigoBrand";
import { LogOut, Menu, MoreHorizontal, PanelLeft, Sun, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { memo, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useOpenAccount } from "./account-dialog-context.ts";
import { AccountDialogProvider } from "./AccountDialogProvider.tsx";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";
import { TimeZoneNotice } from "#/features/account/time-zone/TimeZoneNotice.tsx";
import { matchesRoute, routes } from "#/routes.ts";
import { DisplayPreferences } from "./DisplayPreferences";
import { restoreDisplayPreferences, toggleAppearance } from "./display-preferences";
import { OrganizationProvider, useOrganizationSelection } from "./OrganizationProvider.tsx";
import { OrganizationSwitcher } from "./OrganizationSwitcher.tsx";
import { BreadcrumbSlot } from "./PageTitle";
import { isSettingsRoute, overview, settings, type Destination } from "./navigation";
import { DiscoveryFailure, useWorkspaceAccess, WorkspaceAccessProvider } from "./WorkspaceAccess.tsx";
import { SdkReady } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { UIAccessNotice } from "#/features/shared/ui-access/UiAccessNotice.tsx";
import { UIAccessProvider } from "#/internal/shared/ui-access/UiAccessProvider.tsx";

// The shell frame renders on every sidebar, drawer, theme and breadcrumb change; keep the menu out of those commits.
const AccountMenu = memo(function AccountMenu({
  name,
  compact = false,
  onOpenAccount,
}: {
  name: string;
  compact?: boolean;
  onOpenAccount?: () => void;
}) {
  const t = useTranslations("shell");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const openAccount = useOpenAccount();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        ref={trigger}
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
        <SdkReady>
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={() => {
              setOpen(false);
              if (onOpenAccount) {
                onOpenAccount();
              } else {
                openAccount(trigger.current);
              }
            }}
          >
            <UserRound /> {t("myAccount")}
          </Button>
          <DisplayPreferences />
        </SdkReady>
        <SignOutForm className="border-t pt-1">
          <Button type="submit" variant="ghost" className="w-full justify-start">
            <LogOut /> {t("signOut")}
          </Button>
        </SignOutForm>
      </PopoverContent>
    </Popover>
  );
});

function Navigation({ close }: { close?: () => void }) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const { items } = useWorkspaceAccess();
  const access = items ?? [];
  const settingsAvailable = access.some((item) => "group" in item);

  const link = (item: typeof overview | typeof settings | Destination) => {
    const title = t(`nav.${item.label}`);
    const selected = item.href === routes.settings ? isSettingsRoute(pathname) : matchesRoute(pathname, item.href);

    return (
      <WorkLink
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
      </WorkLink>
    );
  };

  return (
    <nav aria-label={t("workspaceNavigation")} className="flex flex-col gap-1">
      <OrganizationSwitcher close={close} />
      <p className="px-3 py-2 text-xs font-semibold text-muted-foreground md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden">
        {t("workspace")}
      </p>
      {items ? link(overview) : <Skeleton aria-hidden="true" className="h-11 w-full" />}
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

function NavigationDrawer({ name }: { name: string }) {
  const t = useTranslations("shell");
  const [drawer, setDrawer] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const openAccount = useOpenAccount();

  function showAccount() {
    setDrawer(false);
    openAccount(trigger.current);
  }

  return (
    <Sheet open={drawer} onOpenChange={setDrawer}>
      <SheetTrigger
        ref={trigger}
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
          <AccountMenu name={name} onOpenAccount={showAccount} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Reads which protected parts may be shown in the Organization of the workspace. */
function WorkspaceUIAccess({ children }: { children: ReactNode }) {
  const { id = defaultOrganizationId, settled } = useOrganizationSelection();

  return (
    <UIAccessProvider organizationId={id} settled={settled}>
      {children}
    </UIAccessProvider>
  );
}

// Holds no state, so these elements keep their identity and React skips them when the frame's state changes.
export function WorkspaceShell({
  name,
  languagePreference,
  children,
}: {
  name: string;
  languagePreference: LocalePreference;
  children: ReactNode;
}) {
  return (
    <OrganizationProvider>
      <WorkspaceUIAccess>
        <WorkspaceAccessProvider>
          <AccountDialogProvider name={name} languagePreference={languagePreference}>
            <ShellFrame name={name} navigation={<Navigation />} drawer={<NavigationDrawer name={name} />}>
              {children}
            </ShellFrame>
          </AccountDialogProvider>
        </WorkspaceAccessProvider>
      </WorkspaceUIAccess>
    </OrganizationProvider>
  );
}

function ShellFrame({
  name,
  navigation,
  drawer,
  children,
}: {
  name: string;
  navigation: ReactNode;
  drawer: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("shell");
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const [titleSlot, setTitleSlot] = useState<HTMLOListElement>();
  const titleReference = useCallback((element: HTMLOListElement | null) => setTitleSlot(element ?? undefined), []);

  useLayoutEffect(restoreDisplayPreferences, []);

  return (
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
        <div className="-mx-1 -my-1 flex-1 overflow-y-auto px-1 py-1">{navigation}</div>
        <div className="mt-3 border-t pt-3">
          <AccountMenu name={name} />
        </div>
      </aside>
      <div className="min-w-0 flex-1 bg-[#ececf0] dark:bg-[#111113]">
        <header className="sticky top-0 z-20 flex h-15 items-center gap-3 border-b bg-[#ececf0] px-4 md:h-14 dark:bg-[#111113] md:px-6">
          {drawer}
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
            onClick={toggleAppearance}
          >
            <Sun />
          </Button>
        </header>
        <main className="w-full p-2 sm:p-4 lg:p-6">
          <BreadcrumbSlot value={titleSlot}>
            <SdkReady fallback={<PagePlaceholder />}>
              <DiscoveryFailure />
              <UIAccessNotice />
              <TimeZoneNotice />
              {matchesRoute(pathname, routes.overview) ? children : <ContentCard>{children}</ContentCard>}
            </SdkReady>
          </BreadcrumbSlot>
        </main>
      </div>
    </div>
  );
}

function PagePlaceholder() {
  return (
    <div aria-hidden="true" className="space-y-4">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-48 w-full" />
    </div>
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
