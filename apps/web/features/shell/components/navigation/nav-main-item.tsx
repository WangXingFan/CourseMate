"use client";

import { ArrowBigUp, Command as CommandIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  SidebarMenuItem,
  SidebarTransitionContent,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { NavigationItem, ShortcutKey } from "@/features/shell/types/navigation";
import { cn } from "@/lib/utils";
import { platformModifierLabel } from "@/shared/lib/platform-shortcuts";

function ShortcutGlyph({
  value,
  modifierLabel,
}: {
  value: ShortcutKey;
  modifierLabel: "Command" | "Ctrl";
}) {
  if (value === "shift") {
    return <ArrowBigUp strokeWidth={1.6} className="size-3.5 shrink-0" />;
  }

  if (value === "command") {
    if (modifierLabel === "Command") {
      return <CommandIcon strokeWidth={1.6} className="size-3.5 shrink-0" />;
    }
    return <span className="text-xs leading-none font-medium">Ctrl</span>;
  }

  return <span className="text-xs leading-none font-medium">{value}</span>;
}

export function NavMainItem({
  item,
  title,
  active,
  isCollapsed,
  isMobile,
  onCreateConversation,
  onOpenSearch,
  onCloseMobileSidebar,
}: {
  item: NavigationItem;
  title: string;
  active?: boolean;
  isCollapsed: boolean;
  isMobile: boolean;
  onCreateConversation: () => void;
  onOpenSearch: () => void;
  onCloseMobileSidebar: () => void;
}) {
  const Icon = item.icon;
  const isPrimary = item.variant === "primary";
  const [isHovered, setIsHovered] = React.useState(false);
  const [modifierLabel, setModifierLabel] = React.useState<"Command" | "Ctrl">("Command");

  React.useEffect(() => {
    setModifierLabel(platformModifierLabel());
  }, []);

  const itemClassName = cn(
    "group/item h-9 gap-0 overflow-hidden rounded-md px-0 text-left text-sm font-normal text-sidebar-foreground transition-colors duration-200",
    isCollapsed
      ? "w-8 justify-center hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      : "w-full justify-start px-1.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground classic:px-0",
    isPrimary && "bg-sidebar-primary font-medium text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground classic:bg-transparent classic:font-normal classic:text-sidebar-foreground classic:hover:bg-sidebar-accent",
    active && "bg-sidebar-accent font-semibold text-sidebar-primary shadow-[inset_2px_0_0_var(--sidebar-primary)] hover:text-sidebar-primary",
  );

  const itemContent = (
    <>
      <span className="flex w-8 items-center justify-center">
        <Icon aria-hidden size={18} strokeWidth={1.6} className={cn("size-4.5 text-current classic:size-4", isPrimary && "classic:grid classic:size-6 classic:place-items-center classic:rounded-full classic:bg-muted")} animate={isHovered ? "default" : undefined} />
      </span>

      <SidebarTransitionContent asChild>
        <span
          className={cn(
            "ml-1 flex min-w-0 flex-1 items-center overflow-hidden transition-[opacity,max-width,margin-left] duration-200 ease-linear",
            isCollapsed && "ml-0",
          )}
        >
          <span className="flex-1 truncate">{title}</span>
          {item.shortcut && !isCollapsed ? (
            <KbdGroup className="mr-2 shrink-0 text-current opacity-0 transition-opacity duration-200 group-hover/item:opacity-100">
              {item.shortcut.map((value) => (
                <Kbd
                  key={value}
                  className="h-auto min-w-0 bg-transparent px-0 text-current"
                >
                  <ShortcutGlyph value={value} modifierLabel={modifierLabel} />
                </Kbd>
              ))}
            </KbdGroup>
          ) : null}
        </span>
      </SidebarTransitionContent>
    </>
  );

  return (
    <SidebarMenuItem key={item.id}>
      <Tooltip>
        <TooltipTrigger asChild>
          {item.kind === "command" ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={itemClassName}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              onClick={() => {
                if (item.id === "newChat") {
                  onCreateConversation();
                  if (isMobile) onCloseMobileSidebar();
                } else {
                  onOpenSearch();
                }
              }}
            >
              {itemContent}
            </Button>
          ) : (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className={itemClassName}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
            >
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                prefetch={false}
                onClick={() => {
                  if (isMobile) onCloseMobileSidebar();
                }}
              >
                {itemContent}
              </Link>
            </Button>
          )}
        </TooltipTrigger>
        <TooltipContent side="right" hidden={!isCollapsed}>
          <span>{title}</span>
        </TooltipContent>
      </Tooltip>
    </SidebarMenuItem>
  );
}
