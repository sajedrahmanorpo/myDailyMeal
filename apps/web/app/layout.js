import "./globals.css";
import { Hind_Siliguri } from "next/font/google";

// Bangla text font (food names and labels sit next to the English ones).
const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-bn",
  display: "swap",
});

export const metadata = {
  title: "DailyMeal — build your own meal plan",
  description:
    "DailyMeal: search foods in English or Bangla, set grams, and see live protein and nutrition totals for your own custom meal plan.",
  icons: { icon: "/logo.svg" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={hindSiliguri.variable}>
      <body>{children}</body>
    </html>
  );
}
