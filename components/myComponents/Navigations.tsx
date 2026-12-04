'use client';

import Link from 'next/link';
import { Bell, House, MessageSquare, Settings, User, Sun, Moon } from "lucide-react";
import { twMerge } from 'tailwind-merge';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { BlurFade } from '../ui/blur-fade';
import { motion } from 'framer-motion';
import { useAnimatedTheme } from '@/hooks/useAnimatedTheme'; 
import { useUnreadCounts } from './UnreadCountsProvider';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { backend } from '@/lib/backend';
import { getErrorMessage } from '@/lib/posts';
import { applyTheme, type ThemePreference } from '@/lib/theme';
import { toast } from '@/lib/toast';
import { getProfileHref } from '@/lib/profile';
import { useCurrentUser } from '@/hooks/useCurrentUser';

const navItems = [
    { id: 1, title: "Feeds", href: "/", icon: House },
    { id: 2, title: "Messages", href: "/messages", icon: MessageSquare },
    { id: 3, title: "Notifications", href: "/notifications", icon: Bell },
    { id: 4, title: "Profile", href: null, icon: User },
    { id: 5, title: "Settings", href: "/settings", icon: Settings },
];

const Navigations = () => {
    const [hoveredId, setHoveredId] = useState<number | null>(null);
    const pathname = usePathname();
    const currentUser = useCurrentUser();
    const profileHref = getProfileHref(currentUser?.username || currentUser?.userName);
    
    const { isDark, toggleTheme } = useAnimatedTheme("circle", 450);
    const { notifications, messages, posts, markMessagesRead, markPostsRead } = useUnreadCounts();

    const handleThemeToggle = async (event: ReactMouseEvent<HTMLElement>) => {
        const user = backend.authStore.record;
        if (!user) {
            toast.error("You must be signed in to save your theme.");
            return;
        }

        const userSettings: Record<string, unknown> =
            user.settings && typeof user.settings === "object" && !Array.isArray(user.settings)
                ? user.settings as Record<string, unknown>
                : {};
        const previousTheme: ThemePreference =
            userSettings.theme === "light" || userSettings.theme === "system"
                ? userSettings.theme
                : "dark";
        const nextTheme: ThemePreference = isDark ? "light" : "dark";

        toggleTheme(event);

        try {
            const updatedUser = await backend.collection("users").update(user.id, {
                settings: { ...userSettings, theme: nextTheme },
            });
            backend.authStore.save(backend.authStore.token, updatedUser);
        } catch (error) {
            console.error("Unable to save theme preference:", error);
            applyTheme(previousTheme);
            toast.error("Unable to save theme", getErrorMessage(error, "Please try again."));
        }
    };

    return (
        <ul className="navContainer flex flex-col gap-1 font-medium text-muted-foreground text-sm w-fit sm:w-full" onMouseLeave={() => setHoveredId(null)}>
            {navItems.map((item, idx) => {
                const Icon = item.icon;
                const href = item.href ?? profileHref;
                if (!href) return null;
                const isActive =
                    item.title === "Profile"
                        ? pathname.startsWith(href)
                        : item.href === "/"
                        ? pathname === "/"
                        : pathname.startsWith(item.href ?? "");
                return (
                    <BlurFade key={item.id} delay={0.05 + idx * 0.05} inView>
                        <Link
                            href={href}
                            onClick={() => {
                                if (item.href === "/messages") markMessagesRead();
                                if (item.href === "/") markPostsRead();
                            }}
                            onMouseEnter={() => setHoveredId(item.id)}
                            className={twMerge(
                                "relative flex px-3 py-2 gap-2 rounded-sm items-center transition-colors duration-200 sm:w-full z-10",
                                isActive ? "text-accent-foreground font-semibold bg-muted" : "text-muted-foreground hover:text-accent-foreground"
                            )}
                        >
                            {hoveredId === item.id && (
                                <motion.div
                                    layoutId="navbar-hover"
                                    className="absolute inset-0 bg-muted rounded-sm -z-10"
                                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                                />
                            )}

                            <Icon height={18} width={18} className='cursor-none' />
                            <p className='hidden md:flex'>
                                {item.title}
                            </p>
                            {item.title === "Notifications" && notifications > 0 && <span className="ml-auto flex size-5 items-center justify-center rounded-full bg-white text-[10px] font-semibold leading-none text-black">{notifications > 99 ? "99+" : notifications}</span>}
                            {item.title === "Messages" && messages > 0 && <span className="ml-auto flex size-5 items-center justify-center rounded-full bg-white text-[10px] font-semibold leading-none text-black">{messages > 99 ? "99+" : messages}</span>}
                            {item.title === "Feeds" && posts > 0 && <span className="ml-auto flex size-5 items-center justify-center rounded-full bg-white text-[10px] font-semibold leading-none text-black">{posts > 99 ? "99+" : posts}</span>}
                        </Link>
                    </BlurFade>
                )
            })}
            
            <BlurFade delay={0.05 + navItems.length * 0.05} inView>
                <li
                    onMouseEnter={() => setHoveredId(99)}
                    className="relative flex px-3 py-2 gap-2 rounded-sm items-center text-muted-foreground transition-colors duration-200 sm:w-full select-none z-10 hover:text-accent-foreground"
                    onClick={(event) => void handleThemeToggle(event)}
                >
                    {hoveredId === 99 && (
                        <motion.div
                            layoutId="navbar-hover"
                            className="absolute inset-0 bg-muted rounded-sm -z-10"
                            transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        />
                    )}

                    {isDark ? (
                        <>
                            <Sun height={18} width={18} />
                            <p className='hidden md:flex'>Light Mode</p>
                        </>
                    ) : (
                        <>
                            <Moon height={18} width={18} />
                            <p className='hidden md:flex'>Dark Mode</p>
                        </>
                    )}
                </li>
            </BlurFade>
        </ul>
    );
};

export default Navigations;