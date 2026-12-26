import { Page, Text, View } from "@react-pdf/renderer";
import { Company, Quotation, SalesBill } from "../../types/bills";
import ProductTable from "./ProductTable";
import OrderConditions, {
  estimateOrderConditionsHeight,
} from "./OrderConditions";

type TypePageTwoProps = {
  styles: any;
  selectedCompany: Company;
  bill: Quotation & SalesBill;
  calculateGst: boolean;
  renderCompanyWatermark: React.ReactNode;
  renderFooterImageSection: React.ReactNode;
  renderQuotationNumberPageHeader: React.ReactNode;
  showTotals?: boolean;
  showConditions?: boolean;
  startingSrNumber?: number;
  showIntroduction?: boolean;
  pageSubTotal?: number;
  pageSubTotalLabel?: string;
  continuedSubTotal?: number;
  showPageSubTotal?: boolean;
};

const PageTwoSQ = ({
  styles,
  bill,
  calculateGst,
  renderCompanyWatermark,
  renderFooterImageSection,
  renderQuotationNumberPageHeader,
  selectedCompany,
  showTotals = true,
  showConditions = true,
  startingSrNumber = 1,
  showIntroduction = true,
  pageSubTotal,
  pageSubTotalLabel,
  continuedSubTotal,
  showPageSubTotal = false,
}: TypePageTwoProps) => {
  const pageBoxContentHeight = 841.89 - 2 * 25 - 2 * 20;
  const introductionHeight = showIntroduction ? 31 : 0;
  const conditionsHeight = showConditions
    ? estimateOrderConditionsHeight(bill)
    : 0;
  const footerHeight = 25 + 2 + 12;
  const availableTableHeight =
    pageBoxContentHeight -
    introductionHeight -
    conditionsHeight -
    footerHeight;

  return (
    <Page size="A4" style={styles.page}>
      {renderCompanyWatermark}
      {renderQuotationNumberPageHeader}
      <View style={styles.pageBox}>
        {showIntroduction ? (
          <Text>
            We,{" "}
            <Text
              style={[
                styles?.bold,
                styles?.brandColor,
                { textTransform: "uppercase" },
              ]}
            >
              {selectedCompany?.name}
            </Text>{" "}
            have great pleasure in presenting our best quotation. Please find
            details for your requirement as given below:
          </Text>
        ) : null}
        <ProductTable
          bill={bill}
          calculateGst={calculateGst}
          styles={styles}
          showTotals={showTotals}
          fillAvailable
          availableHeight={availableTableHeight}
          startingSrNumber={startingSrNumber}
          pageSubTotal={pageSubTotal}
          pageSubTotalLabel={pageSubTotalLabel}
          showPageSubTotal={showPageSubTotal}
          continuedSubTotal={continuedSubTotal}
        />
        {showConditions ? (
          <OrderConditions bill={bill} styles={styles} />
        ) : null}
        {/* Footer */}
        <View style={styles.page1Footer}>{renderFooterImageSection}</View>
      </View>
    </Page>
  );
};

export default PageTwoSQ;
