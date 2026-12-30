import { Activity, ChartNoAxesCombined } from "lucide-react";
import Link from "next/link";
import { Header } from "./header";
import { Table } from "../features/game/table";
import "./play.css";

export default function Home() {
  return (
    <>
      <Header>
        <Link
          className="dashboard-link"
          href="/dashboard"
          target="_blank"
          rel="noopener"
          aria-label="Dashboard (new tab)"
          title="Dashboard (new tab)"
        >
          <ChartNoAxesCombined size={20} />
          <span>Dashboard</span>
        </Link>
        <Link
          href="/status"
          target="_blank"
          rel="noopener"
          prefetch={false}
          className="diagnostics"
          aria-label="System status (new tab)"
          title="System status (new tab)"
        >
          <Activity size={20} />
        </Link>
      </Header>
      <Table />
    </>
  );
}
