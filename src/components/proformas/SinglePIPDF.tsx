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

export default function SinglePIPDF({ data, calculateGst = true }: Props) {
  if (!data?.billData || !data?.selectedCompany || !data?.selectedClient) {
    return null;
  }

  const { billData, selectedCompany, selectedClient } = data;

  // Reuse the quotation PDF layout while retaining PI-specific data.
  const piData = {
    ...billData,
    quoteNumber: billData.piNumber,
    quoteDate: billData.piDate,
    documentTitle: "PROFORMA INVOICE",
    isProformaInvoice: true,
  };

  const pdfData = {
    billData: piData,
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
