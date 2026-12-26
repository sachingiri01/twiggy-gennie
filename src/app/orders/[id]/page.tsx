import { Brand } from "@/components/Account";
import { Tracking } from "@/components/Tracking";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="mx-auto grid max-w-xl gap-5 p-6">
      <Brand />
      <Link href="/orders">← All orders</Link>
      <Tracking id={(await params).id} />
    </main>
  );
}

import Link from "next/link";
