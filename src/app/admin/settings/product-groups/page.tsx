import { requireAdminSession } from "@/src/lib/auth-guard";
import { getProductGroupsAction } from "@/src/features/product-groups/actions";
import { ProductGroupsClient } from "@/src/features/product-groups/product-groups-client";

export const instant = false;

export const metadata = {
  title: "Product Groups | Stock Emphasis CRM",
  description: "Organize advisory and trading products into reusable groups.",
};

export default async function ProductGroupsPage() {
  await requireAdminSession();

  const res = await getProductGroupsAction();

  return (
    <ProductGroupsClient
      initialGroups={res.groups ?? []}
      availableProducts={res.products ?? []}
    />
  );
}
