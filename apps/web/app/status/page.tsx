import { Monitor, Server, Layers } from "lucide-react";
import { apiOnline } from "../../lib/health";
import { Refresh } from "../controls";
import { Header } from "../header";
import Link from "next/link";
export const metadata = { title: "ChessMind · System status" };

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
      <Header>
        <Link href="/">Play chess</Link>
      </Header>
      <main className="wrap">
        <section className="hero">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-2">
              <Layers size={16} aria-hidden />
              Local services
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
