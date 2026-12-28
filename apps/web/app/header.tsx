import { Theme } from "./controls";
import type { ReactNode } from "react";
export function Header({ children }: { children: ReactNode }) {
  return (
    <header>
      <div className="wrap flex items-center justify-between">
        <div className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
          <svg
            width="34"
            height="34"
            viewBox="0 0 36 36"
            fill="currentColor"
            aria-hidden
          >
            <path d="M1 9Q1 1 9 1H17V17H1ZM19 19H35V27Q35 35 27 35H19ZM1 19H17V35H9Q1 35 1 27Z" />
            <circle cx="27" cy="9" r="8" opacity=".55" />
          </svg>
          ChessMind
        </div>
        <div className="flex items-center gap-3">
          {children}
          <Theme />
        </div>
      </div>
    </header>
  );
}
