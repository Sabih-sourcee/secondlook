import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SecondLook",
  description:
    "SecondLook scans your project folder. Two agents find and double-check security issues, then write the fix.",
  icons: [{ rel: "icon", url: "/secondlook%20logo.png" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem("secondlook-settings")||"{}");var t=s.theme==="light"||s.theme==="dark"||s.theme==="system"?s.theme:"light";var d=t==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):t;document.documentElement.dataset.theme=d;}catch(e){document.documentElement.dataset.theme="light";}`,
          }}
        />
      </head>
      <body className={`${inter.className} antialiased`}>{children}</body>
    </html>
  );
}
