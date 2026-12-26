import SinglePageQuotation from "../quotations/SinglePageQuotation";
import { getCompanyPdfWatermark } from "../../utils/commonUtils";

interface Props {
  data: {
    selectedCompany: any;
    selectedClient: any;
    billData: any;
  };
  calculateGst?: boolean;
}

export default function SinglePurchaseOrderPDF({ data, calculateGst = true }: Props) {
  if (!data?.billData || !data?.selectedCompany || !data?.selectedClient) {
    return null;
  }

  const { billData, selectedCompany, selectedClient } = data;

  // Reuse the quotation PDF layout while retaining purchase order data.
  const purchaseOrderData = {
    ...billData,
    quoteNumber: billData.purchaseOrderNumber,
    quoteDate: billData.purchaseOrderDate,
    documentTitle: "PURCHASE ORDER",
    isProformaInvoice: false,
  };

  const pdfData = {
    billData: purchaseOrderData,
    selectedCompany,
    selectedClient,
  };

  const watermark = getCompanyPdfWatermark(selectedCompany);

  return (
    <SinglePageQuotation
      data={pdfData}
      calculateGst={calculateGst}
      watermark={watermark}
    />
  );
}
