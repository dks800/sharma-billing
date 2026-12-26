import { COLLECTIONS } from "../constants";
import { useFirestoreCollection } from "./useFirestoreCollection";

export function usePurchaseOrders(companyId?: string | null, options = {}) {
  const collectionName = companyId
    ? `${COLLECTIONS.INVOICES}/${companyId}/${COLLECTIONS.PURCHASEORDERS}`
    : "";
  return useFirestoreCollection(collectionName, options);
}
