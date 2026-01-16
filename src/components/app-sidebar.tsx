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
            <svg width="180" height="45" viewBox="0 0 600 150" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="glossyGreen" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2ecc71" />
                        <stop offset="100%" stopColor="#27ae60" />
                    </linearGradient>
                    <linearGradient id="glossySilver" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ecf0f1" />
                        <stop offset="100%" stopColor="#bdc3c7" />
                    </linearGradient>
                    <linearGradient id="glossyGold" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f1c40f" />
                        <stop offset="100%" stopColor="#f39c12" />
                    </linearGradient>
                    <linearGradient id="glossyRed" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e74c3c" />
                        <stop offset="100%" stopColor="#c0392b" />
                    </linearGradient>
                    <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="white" stopOpacity="0.6"/>
                        <stop offset="40%" stopColor="white" stopOpacity="0.6"/>
                        <stop offset="50%" stopColor="white" stopOpacity="0.1"/>
                        <stop offset="100%" stopColor="transparent" stopOpacity="0.1"/>
                    </linearGradient>
                </defs>

                <g transform="skewX(-12)">
                    {/* Stroke/Black Background Layer */}
                    <text x="0" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" stroke="black" strokeWidth="20" strokeLinejoin="round" fill="black">EC</text>
                    <text x="155" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" stroke="black" strokeWidth="20" strokeLinejoin="round" fill="black">I</text>
                    <text x="195" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" stroke="black" strokeWidth="20" strokeLinejoin="round" fill="black">PT</text>
                    <text x="355" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" stroke="black" strokeWidth="20" strokeLinejoin="round" fill="black">V</text>
                    
                    {/* Color Layer */}
                    <text x="0" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#glossyGreen)">EC</text>
                    <text x="155" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#glossySilver)">I</text>
                    <text x="195" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#glossyGold)">PT</text>
                    <text x="355" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#glossyRed)">V</text>

                    {/* Gloss Layer */}
                    <text x="0" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#gloss)">EC</text>
                    <text x="155" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#gloss)">I</text>
                    <text x="195" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#gloss)">PT</text>
                    <text x="355" y="115" fontFamily="Arial Black, Gadget, sans-serif" fontSize="100" fontWeight="900" fill="url(#gloss)">V</text>
                </g>
            </svg>
        </div>
      </SidebarHeader>
      <Separator className="bg-sidebar-border" />
      <SidebarContent className="p-2">
        <SidebarMenu>
          {menuItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <Link href={item.href}>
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
