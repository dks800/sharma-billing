import SingleQuotationPDF from "../quotations/SingleQuotationPDF";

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

  return (
    <SingleQuotationPDF
      data={pdfData}
      calculateGst={calculateGst}
    />
  );
}
