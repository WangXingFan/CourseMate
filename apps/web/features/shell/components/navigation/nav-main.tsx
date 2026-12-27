"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import {
  SidebarGroup,
  SidebarMenu,
  useSidebarActions,
  useSidebarIsMobile,
  useSidebarVisualState,
} from "@/components/ui/sidebar";
import { useSidebarConversationField } from "@/entities/conversation";
import { NavMainItem } from "@/features/shell/components/navigation/nav-main-item";
import { NavigationSearch } from "@/features/shell/components/navigation/navigation-search";
import {
  useShellNavigationSearch,
  useShellNavigationShortcuts,
} from "@/features/shell/hooks/use-shell-navigation-search";
import { NAVIGATION_ITEMS } from "@/features/shell/model/navigation-items";
import {
  filterConversationSearchResults,
  NAVIGATION_SEARCH_PAGE_SIZE,
} from "@/features/shell/model/navigation-search";
import { useFeaturePolicy } from "@/shared/hooks/use-feature-policy";
import { useOptionalAuthSession } from "@/shared/auth/auth-session-context";

export function NavMain({
  onCreateConversation,
}: {
  onCreateConversation: () => void;
}) {
  const t = useTranslations("common.navigation");
  const pathname = usePathname();
  const { knowledgeBaseEnabled } = useFeaturePolicy();
  const sessionUser = useOptionalAuthSession()?.user;
  const canSeeClassrooms =
    sessionUser?.role === "teacher" || sessionUser?.role === "admin" || sessionUser?.role === "superadmin";
  const canSeeActivities = sessionUser?.role === "student";
  const isMobile = useSidebarIsMobile();
  const { setOpenMobile } = useSidebarActions();
  const state = useSidebarVisualState();
  const isCollapsed = !isMobile && state === "collapsed";
  const sidebarConversations = useSidebarConversationField("items");
  const untitled = t("newChat");
  const initialSearchResults = React.useMemo(
    () => filterConversationSearchResults(sidebarConversations, "", { untitled })
      .slice(0, NAVIGATION_SEARCH_PAGE_SIZE),
    [sidebarConversations, untitled],
  );

  const search = useShellNavigationSearch({
    initialResults: initialSearchResults,
    untitled,
  });

  const onCloseMobileSidebar = React.useCallback(() => {
    setOpenMobile(false);
  }, [setOpenMobile]);

  useShellNavigationShortcuts({
    onCreateConversation,
    onOpenSearch: search.openSearch,
  });

  return (
    <>
      <SidebarGroup className="px-3 py-2 classic:px-2 group-data-[collapsible=icon]:px-2">
        <SidebarMenu className="gap-1 classic:gap-0.5">
          {NAVIGATION_ITEMS.filter((item) => item.group === "primary").map((item) => (
            <NavMainItem
              key={item.id}
              item={item}
              title={t(item.id)}
              isCollapsed={isCollapsed}
              isMobile={isMobile}
              onCreateConversation={onCreateConversation}
              onOpenSearch={search.openSearch}
              onCloseMobileSidebar={onCloseMobileSidebar}
            />
          ))}
        </SidebarMenu>

        <SidebarMenu className="mt-3 gap-1 border-t border-sidebar-border pt-3 classic:mt-4 classic:gap-0.5 classic:border-t-0 classic:pt-0">
          {NAVIGATION_ITEMS.filter(
            (item) =>
              item.group === "secondary" &&
              (knowledgeBaseEnabled || item.id !== "knowledgeBases") &&
              (item.id !== "classrooms" || canSeeClassrooms) &&
              (item.id !== "analytics" || canSeeClassrooms) &&
              (item.id !== "questionBank" || canSeeClassrooms) &&
              (item.id !== "rollCall" || sessionUser?.role === "teacher") &&
              (item.id !== "exports" || sessionUser?.role === "teacher") &&
              (item.id !== "dashboard" || canSeeActivities) &&
              (item.id !== "activities" || canSeeActivities) &&
              (item.id !== "discussions" || canSeeActivities) &&
              (item.id !== "homeworks" || canSeeActivities),
          ).map((item) => (
            <NavMainItem
              key={item.id}
              item={item}
              title={t(item.id)}
              active={item.kind === "link" && item.href === pathname}
              isCollapsed={isCollapsed}
              isMobile={isMobile}
              onCreateConversation={onCreateConversation}
              onOpenSearch={search.openSearch}
              onCloseMobileSidebar={onCloseMobileSidebar}
            />
          ))}
        </SidebarMenu>
      </SidebarGroup>

      <NavigationSearch
        open={search.open}
        onOpenChange={search.setOpen}
        query={search.query}
        onQueryChange={search.setQuery}
        results={search.results}
        title={t("searchTitle")}
        description={t("searchDescription")}
        placeholder={t("searchPlaceholder")}
        loading={search.loading}
        loadingMore={search.loadingMore}
        loadFailed={search.loadFailed}
        loadMoreFailed={search.loadMoreFailed}
        hasMore={search.hasMore}
        loadingText={t("searchLoading")}
        loadingMoreText={t("searchLoadingMore")}
        loadFailedText={t("searchLoadFailed")}
        loadMoreFailedText={t("searchLoadMoreFailed")}
        emptyText={t("searchEmpty")}
        showPreviewPane
        previewConversationID={search.preview.conversationID}
        previewMessages={search.preview.messages}
        previewLoading={search.preview.loading}
        previewLoadFailed={search.preview.loadFailed}
        onLoadMore={search.loadMore}
        onRetry={search.retrySearch}
        onPreviewChange={search.previewResult}
        onPreviewRetry={search.retryPreview}
        onSelect={search.selectResult}
      />
    </>
  );
}
