import { Monitor, Server, Layers } from "lucide-react";
import { apiOnline } from "../lib/health";
import { Theme, Refresh } from "./controls";

export const dynamic = "force-dynamic";

function Service({
  name,
  online,
  icon: Icon,
}: {
  name: string;
  online: boolean;
  icon: typeof Monitor;
}) {
  return (
    <li className="flex items-center gap-4 py-5">
      <Icon className="muted" size={21} aria-hidden />
      <span className="font-medium">{name}</span>
      <span className={online ? "status" : "status unavailable"}>
        {online ? "Online" : "Unavailable"}
      </span>
    </li>
  );
}

export default async function Home() {
  const online = await apiOnline();
  return (
    <>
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
          <Theme />
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-2">
              <Layers size={16} aria-hidden />
              Phase 0 · Foundation
            </p>
            <h1>
              An adaptive chess
              <br />
              opponent that
              <br />
              grows with you.
            </h1>
          </div>
        </section>
        <section aria-labelledby="status" className="services">
          <div className="flex items-center justify-between gap-3 pb-5">
            <h2
              id="status"
              className="text-xl sm:text-2xl font-semibold tracking-tight"
            >
              System status
            </h2>
            <Refresh />
          </div>
          <ul>
            <Service icon={Monitor} name="Web application" online />
            <Service icon={Server} name="Local API" online={online} />
          </ul>
          {!online && (
            <p role="status" className="mt-4 text-sm">
              Check that the API is running with <code>pnpm api</code>, then
              refresh.
            </p>
          )}
        </section>
      </main>
    </>
  );
}
