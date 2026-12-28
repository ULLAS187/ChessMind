import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "ChessMind · System status",
  description: "An adaptive chess opponent that grows with you.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
