import "./style.css";
export const metadata = {
  title: "Twiggy Genie",
  description: "Find food and track your delivery",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-stone-50 text-stone-900 antialiased">{children}</body>
    </html>
  );
}
