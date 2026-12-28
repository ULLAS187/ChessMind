"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Moon, Sun, RefreshCw } from "lucide-react";

export function Theme() {
  function toggle() {
    const root = document.documentElement;
    root.dataset.theme =
      getComputedStyle(root).colorScheme === "dark" ? "light" : "dark";
  }
  return (
    <button className="theme" onClick={toggle} aria-label="Toggle color theme">
      <Sun size={20} />
      <Moon size={20} />
    </button>
  );
}

export function Refresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="flex items-center gap-2 text-sm font-medium"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      <RefreshCw size={15} aria-hidden />
      {pending ? "Checking…" : "Refresh"}
    </button>
  );
}
