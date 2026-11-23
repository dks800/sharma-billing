
import { COLLECTIONS } from "../constants";
import {
  QueryOptions,
  useFirestoreCollection,
} from "./useFirestoreCollection";

export function useProformas(
  companyId?: string | null,
  options: QueryOptions = {}
) {
  const collectionName = companyId
    ? `${COLLECTIONS.INVOICES}/${companyId}/${COLLECTIONS.PROFORMAS}`
    : "";

  return useFirestoreCollection(collectionName, options);
}
