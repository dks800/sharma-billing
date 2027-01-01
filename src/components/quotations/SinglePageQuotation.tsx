import { Page, Text, View, Image, Link } from "@react-pdf/renderer";
import { formatDate, getCompanyPdfLogo } from "../../utils/commonUtils";
import ProductTable from "./ProductTable";
import OrderConditions, {
  estimateOrderConditionsHeight,
} from "./OrderConditions";

const A4_PORTRAIT_SIZE: [number, number] = [595.28, 841.89];
const PAGE_BOX_CONTENT_HEIGHT = 841.89 - 2 * 25 - 2 * 20;

const estimateTextLines = (text: string, charactersPerLine: number) =>
  Math.max(1, Math.ceil(text.length / charactersPerLine));

const SinglePageQuotation = ({
  styles,
  bill,
  selectedCompany,
  selectedClient,
  calculateGst,
  renderCompanyWatermark,
  renderFooterImageSection,
  showOrderConditions = true,
}: any) => {
  const companyNameLines = estimateTextLines(selectedCompany?.name || "", 50);
  const companyDetailsLines = [
    selectedCompany?.address,
    `GSTIN: ${selectedCompany?.gstin} | Phone: ${selectedCompany?.contactNumber}`,
    [selectedCompany?.email, selectedCompany?.website]
      .filter(Boolean)
      .join(" | "),
  ]
    .filter(Boolean)
    .reduce(
      (lines: number, text: string) => lines + estimateTextLines(text, 90),
      0,
    );
  const headerHeight =
    Math.max(
      40,
      companyNameLines * 22.4 + 5 + companyDetailsLines * 12.6,
    ) + 6;
  const titleHeight =
    8 +
    estimateTextLines(
      `${bill?.documentTitle || "QUOTATION"} - ${bill?.title || ""}`,
      80,
    ) *
      14 +
    (bill?.subTitle ? 11 : 0);
  const buyerLeftLines = [
    `For: ${selectedClient?.name || ""}`,
    `Address: ${selectedClient?.address || ""}`,
    `GSTIN: ${selectedClient?.gstin || "-"}`,
    selectedClient?.phone ? `Contact: ${selectedClient.phone}` : "",
    selectedClient?.email ? `Email: ${selectedClient.email}` : "",
  ]
    .filter(Boolean)
    .reduce(
      (lines: number, text: string) => lines + estimateTextLines(text, 65),
      0,
    );
  const buyerHeight = Math.max(buyerLeftLines * 14, 31) + 4;
  const conditionsHeight = showOrderConditions
    ? estimateOrderConditionsHeight(bill)
    : 0;
  const manufacturerLines = selectedCompany?.manufacturerDetails
    ? estimateTextLines(selectedCompany.manufacturerDetails, 125)
    : 0;
  const otherFirmsLines = selectedCompany?.otherFirms
    ? estimateTextLines(selectedCompany.otherFirms, 125)
    : 0;
  const footerHeight =
    15 + (manufacturerLines + 1 + otherFirmsLines) * 9.6 + 25 + 2 + 12;
  const availableTableHeight =
    PAGE_BOX_CONTENT_HEIGHT -
    headerHeight -
    titleHeight -
    buyerHeight -
    conditionsHeight -
    footerHeight;

  return (
    <Page
      size={showOrderConditions ? "A4" : A4_PORTRAIT_SIZE}
      orientation="portrait"
      style={[styles.page]}
      wrap={showOrderConditions}
    >
      {renderCompanyWatermark}
      <View style={styles?.pageBox}>
        {/* HEADER */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            borderBottomWidth: 0.6,
            paddingBottom: 6,
          }}
        >
          <View>
            <Text
              style={[
                styles.companyName,
                {
                  fontSize: 16,
                  marginBottom: 5,
                  textTransform: "uppercase",
                },
              ]}
            >
              {selectedCompany?.name}
            </Text>

            <Text style={[styles.contactText, { fontSize: 9 }]}>
              {selectedCompany?.address}
            </Text>

            <Text style={[styles.contactText, { fontSize: 9 }]}>
              GSTIN: {selectedCompany?.gstin} | Phone:{" "}
              {selectedCompany?.contactNumber}
            </Text>

            <Text style={[styles.contactText, { fontSize: 9 }]}>
              {selectedCompany?.email && (
                <Text style={[styles.contactText, { fontSize: 9 }]}>
                  Email: {selectedCompany.email.replace(/^https?:\/\//, "")}
                </Text>
              )}
              {selectedCompany?.website && (
                <>
                  {" "}
                  |{" "}
                  <Link src={selectedCompany.website}>
                    <Text style={[styles.contactText, { fontSize: 9 }]}>
                      {selectedCompany.website.replace(/^https?:\/\//, "")}
                    </Text>
                  </Link>
                </>
              )}
            </Text>
          </View>
          <View>
            <Image
              src={getCompanyPdfLogo(selectedCompany?.gstin, true)}
              style={styles.twinLogo}
            />
          </View>
        </View>

        {/* TITLE */}
        <View
          style={{
            marginTop: 8,
            alignItems: "center",
          }}
        >
          <Text
            style={[
              styles?.brandColor,
              styles?.bold,
              {
                fontSize: 10,
                textDecoration: "underline",
              },
            ]}
          >
            {bill?.documentTitle || "QUOTATION"} - {bill?.title || ""}
          </Text>
          {bill?.subTitle && (
            <Text style={[styles.subText, { margin: 0, fontSize: 8 }]}>
              ({bill?.subTitle ?? "As per your requirements"})
            </Text>
          )}
        </View>

        {/* BUYER */}
        <View
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 4,
            flexDirection: "row",
          }}
        >
          <View
            style={{
              fontSize: 9,
              width: "65%",
            }}
          >
            <Text
              style={[
                styles.bold,
                styles.brandColor,
                { textTransform: "uppercase", fontSize: 10 },
              ]}
            >
              For: {selectedClient?.name}
            </Text>
            <Text>Address: {selectedClient?.address}</Text>
            <Text>GSTIN: {selectedClient?.gstin || "-"}</Text>
            {selectedClient?.phone && (
              <Text>Contact: {selectedClient?.phone || "-"}</Text>
            )}
            {selectedClient?.email && (
              <Text>Email: {selectedClient?.email || "-"}</Text>
            )}
          </View>
          <View
            style={{
              width: "30%",
              fontSize: 9,
              gap: 3,
              textAlign: "right",
            }}
          >
            <Text style={{ fontSize: 10 }}>
              <Text style={[styles.bold, styles.brandColor]}>
                {bill?.isProformaInvoice ? "PI #:" : "Quotation #:"}
              </Text>{" "}
              {bill?.quoteNumber}
            </Text>

            <Text style={{ fontSize: 10 }}>
              <Text style={[styles.bold, styles.brandColor]}>Date:</Text>{" "}
              {formatDate(bill?.quoteDate)}
            </Text>
          </View>
        </View>

        {/* PRODUCTS TABLE */}
        <ProductTable
          bill={bill}
          calculateGst={calculateGst}
          styles={styles}
          fillAvailable
          availableHeight={availableTableHeight}
        />

        {/* TERMS */}
        {showOrderConditions && <OrderConditions bill={bill} styles={styles} />}

        {/* FOOTER */}
        <View style={styles.page1Footer}>
          {/* <View style={styles.parentFirm}>
            <Text style={styles?.brandColor}>
              {selectedCompany?.manufacturerDetails || ""}
            </Text>
            <Text style={[styles?.bold, styles?.brandColor]}>Other Firms:</Text>
            <Text style={{ fontSize: 8 }}>
              {selectedCompany?.otherFirms || ""}
            </Text>
          </View> */}
          {renderFooterImageSection}
        </View>
      </View>
    </Page>
  );
};

export default SinglePageQuotation;
