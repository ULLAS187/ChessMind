import { Header } from "../header";
import Link from "next/link";
import { Dashboard } from "./dashboard";
import "../play.css";
import "./dashboard.css";
export const metadata = { title: "Player dashboard · ChessMind" };
export default function Page() {
  return (
    <>
      <Header>
        <Link href="/" className="dashboard-link">
          Play
        </Link>
      </Header>
      <Dashboard />
    </>
  );
}
