import type { Metadata } from "next";
import React from "react";
import { AuthProvider } from "@/lib/auth-context";
import "@/styles/app.css";

export const metadata: Metadata = {
  title: "Kisan Drishti — Maharashtra Field Guide",
  description:
    "Check before you spray. Ask in Marathi, Hindi or English. Check the verified list for your crop and see when you can harvest.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

