'use client';

import { usePathname } from "next/navigation";
import Logo from "@/components/myComponents/Logo";
import Link from "next/link";
import { Settings, Bell } from "lucide-react";

const pageTitles: Record<string, string> = {
    "/": "Feeds",
    "/messages": "Messages",
    "/notifications": "Notifications",
    "/settings": "Settings",
};

export default function LayoutHeader() {
    const pathName = usePathname();

    const pageTitle =
        pageTitles[pathName] ||
        pathName.split("/").filter(Boolean).pop()?.replace(/-/g, " ") ||
        "Dashboard";

    const showDesktopHeader = pathName === "/";
    const showMobileHeader =
        pathName === "/" ||
        pathName === "/messages" ||
        pathName === "/notifications" ||
        pathName === "/settings";

    if (!showDesktopHeader && !showMobileHeader) return null;

    return (
        <>
            {showDesktopHeader && (
                <h1 className="border-b h-15 shrink-0 hidden sm:flex items-center p-4 pl-5">
                    {pageTitle}
                </h1>
            )}
            {showMobileHeader && (
                <h1 className="fixed top-0 inset-x-0 z-20 bg-transparent backdrop-blur-md flex w-[90%] justify-between items-center h-15  sm:hidden border border-border rounded-4xl px-4  shadow-lg left-[50%] -translate-x-[50%] translate-y-4">
                    <Logo myClassName="flex" />
                    <div className="flex gap-2">

                    <Link href="/notifications" className=""><Bell className="h-7 w-7 p-1 hover:bg-muted transition-all duration-300 text-muted-foreground hover:text-primary"/></Link>
                    <Link href="/settings" className=""><Settings className="h-7 w-7 p-1 hover:bg-muted transition-all duration-300 text-muted-foreground hover:text-primary"/></Link>
                    </div>
                </h1>
            )}
        </>
    );
}