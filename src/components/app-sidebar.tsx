'use client';

import {
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarContent,
  SidebarFooter,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Users,
  Package,
  ListVideo,
  Settings,
  CircleUser,
  Group,
  Sparkles,
  LayoutList,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';

const menuItems = [
  {
    href: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    href: '/playlists',
    label: 'Playlists',
    icon: ListVideo,
  },
  {
    href: '/content',
    label: 'Content',
    icon: LayoutList,
  },
  {
    href: '/groups',
    label: 'Groups',
    icon: Group,
  },
  {
    href: '/packages',
    label: 'Packages',
    icon: Package,
  },
  {
    href: '/users',
    label: 'Users',
    icon: Users,
  },
  {
    href: '/recommendations',
    label: 'AI Magic',
    icon: Sparkles,
  },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <>
      <SidebarHeader className="p-4">
        <div className="flex items-center justify-center">
          <svg viewBox="0 0 600 150" xmlns="http://www.w3.org/2000/svg" height="40">
            <defs>
              <linearGradient id="glossyGreen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#2ecc71" stop-opacity="1"/>
                <stop offset="100%" stop-color="#27ae60" stop-opacity="1"/>
              </linearGradient>
              <linearGradient id="glossySilver" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#ecf0f1" />
                <stop offset="100%" stop-color="#bdc3c7" />
              </linearGradient>
              <linearGradient id="glossyGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#f1c40f" />
                <stop offset="100%" stop-color="#f39c12" />
              </linearGradient>
              <linearGradient id="glossyRed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#e74c3c" />
                <stop offset="100%" stop-color="#c0392b" />
              </linearGradient>
            </defs>
            <text x="20" y="100" fontFamily="Arial Black, sans-serif" fontSize="80" fill="url(#glossyGreen)">EC</text>
            <text x="165" y="100" fontFamily="Arial Black, sans-serif" fontSize="80" fill="url(#glossySilver)">I</text>
            <text x="200" y="100" fontFamily="Arial Black, sans-serif" fontSize="80" fill="url(#glossyGold)">PT</text>
            <text x="360" y="100" fontFamily="Arial Black, sans-serif" fontSize="80" fill="url(#glossyRed)">V</text>
          </svg>
        </div>
      </SidebarHeader>
      <Separator className="bg-sidebar-border" />
      <SidebarContent className="p-2">
        <SidebarMenu>
          {menuItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <Link href={item.href} passHref>
                <SidebarMenuButton
                  isActive={pathname === item.href}
                  tooltip={item.label}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <Separator className="bg-sidebar-border" />
      <SidebarFooter className="p-2">
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton>
                    <CircleUser />
                    <span>Admin</span>
                </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem>
                <SidebarMenuButton>
                    <Settings />
                    <span>Settings</span>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}
