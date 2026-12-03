import Link from "next/link";
import Logo from "@/components/myComponents/Logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-12 px-6 text-center">
      <Logo myClassName="!flex" animationDuration={0.12} />

      <div className="flex max-w-lg flex-col items-center">
        <p className="font-mono text-sm tracking-[0.3em] text-muted-foreground">
          404 / NOT FOUND
        </p>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-5xl">
          This page isn&apos;t here.
        </h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
          The link may be broken, or the page may have moved.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Back to Echo
        </Link>
      </div>
    </main>
  );
}
