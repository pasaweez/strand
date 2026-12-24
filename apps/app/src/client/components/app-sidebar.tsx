import type { ComponentProps } from "react";
import { Link, useMatch } from "react-router";
import { Link2Icon, StoreIcon, UserIcon } from "lucide-react";
import { useI18n } from "../i18n.tsx";
import { LogoMark } from "../logo.tsx";
import { useWorkspaceOwner } from "../owner.tsx";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

/**
 * shadcn's sidebar-07, collapsing to icons: the logo on top, the navigation,
 * and the Workspace with its Plan at the bottom. On a phone it is a sheet.
 */
export function AppSidebar(props: ComponentProps<typeof Sidebar>) {
  const { t } = useI18n();
  const { workspace } = useWorkspaceOwner();
  // Create Link is part of Links.
  const onList = useMatch({ path: "/", end: true });
  const onCreate = useMatch("/new");
  const onLinks = onList !== null || onCreate !== null;
  const onProfile = useMatch("/profile/*") !== null;
  const { setOpenMobile } = useSidebar();
  const closeOnPhone = () => setOpenMobile(false);
  const nav = [
    { title: t.shell.links, url: "/", icon: <Link2Icon />, active: onLinks },
    { title: t.shell.profile, url: "/profile", icon: <UserIcon />, active: onProfile },
  ];

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/" onClick={closeOnPhone}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <LogoMark />
                </div>
                <span className="truncate font-display text-base font-bold">Strand</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t.shell.nav}</SidebarGroupLabel>
          <nav aria-label={t.shell.nav}>
            <SidebarMenu>
              {nav.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton size="lg" asChild isActive={item.active} tooltip={item.title}>
                    <Link to={item.url} onClick={closeOnPhone} aria-current={item.active ? "page" : undefined}>
                      {/* The icon in a size-8 box, like the logo above: all that shows when collapsed. */}
                      <div className="flex aspect-square size-8 items-center justify-center">{item.icon}</div>
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        {/* NavUser's account label, without its menu: the Workspace isn't a control. Hidden in icons, like NavProjects. */}
        <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm group-data-[collapsible=icon]:hidden">
          <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent">
            <StoreIcon className="size-4" />
          </div>
          <div className="grid flex-1 text-left text-sm leading-tight">
            <span className="truncate font-medium">{workspace.name}</span>
            <span className="truncate text-xs">{t.shell.plans[workspace.plan]}</span>
          </div>
        </div>
      </SidebarFooter>
      <SidebarRail aria-label={t.shell.toggle} title={t.shell.toggle} />
    </Sidebar>
  );
}
