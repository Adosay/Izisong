import { notFound } from "next/navigation";
import { GiftRevealClient } from "@/components/GiftRevealClient";
import { getOrderBySlug, incrementOrderViews } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function GiftPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ payment?: string; sale?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const order = await getOrderBySlug(slug);
  if (!order) {
    notFound();
  }

  void incrementOrderViews(order);

  return (
    <GiftRevealClient
      initialOrder={order}
      isPaymentReturn={sp.payment === "return"}
      saleParam={sp.sale || ""}
    />
  );
}
