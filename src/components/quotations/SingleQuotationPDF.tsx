import React from "react";
import { Text, View, Document, Image, StyleSheet } from "@react-pdf/renderer";
import anb from "../../images/pdf-optimized/anb-footer.jpg";
import min from "../../images/pdf-optimized/min-footer.jpg";
import sb from "../../images/pdf-optimized/sb-footer.jpg";
import sj from "../../images/pdf-optimized/sj-footer.jpg";
import PageOneSQ from "./PageOneSQ";
import PageTwoSQ from "./PageTwoSQ";
import PageThreeSQ from "./PageThreeSQ";
import PageFourSQ from "./PageFourSQ";
import { getCompanyPdfWatermark } from "../../utils/commonUtils";
import SinglePageQuotation from "./SinglePageQuotation";
import {
  estimateQuotationItemCapacity,
  estimateQuotationRowHeight,
} from "./ProductTable";
import { estimateOrderConditionsHeight } from "./OrderConditions";

interface Props {
  data: any;
  calculateGst?: boolean;
}

type QuotationItem = Record<string, any>;

const hasQuotationItemContent = (item: QuotationItem) =>
  [item.description, item.qty, item.unit, item.rate, item.hsnCode].some(
    (value) => String(value ?? "").trim() !== "",
  );

const isBillableQuotationItem = (item: QuotationItem) =>
  Number(item.qty) > 0 && Number(item.rate) > 0 && Boolean(item.hsnCode);

const PAGE_BOX_CONTENT_HEIGHT = 841.89 - 2 * 25 - 2 * 20;
const QUOTATION_PAGE_FOOTER_HEIGHT = 25 + 2 + 12;

const paginateQuotationItemGroups = (
  items: QuotationItem[],
  bill: Record<string, any>,
  calculateGst: boolean,
) => {
  const groups: QuotationItem[][] = [];

  items.forEach((item) => {
    if (isBillableQuotationItem(item) || groups.length === 0) {
      groups.push([item]);
    } else {
      groups[groups.length - 1].push(item);
    }
  });

  const getGroupHeight = (group: QuotationItem[]) =>
    group.reduce((height, item) => height + estimateQuotationRowHeight(item), 0);
  const orderConditionsHeight = estimateOrderConditionsHeight(bill);
  const getItemCapacity = ({
    showIntroduction,
    showTotals,
    showConditions,
    continuedSubTotal,
    showPageSubTotal,
  }: {
    showIntroduction: boolean;
    showTotals: boolean;
    showConditions: boolean;
    continuedSubTotal: boolean;
    showPageSubTotal: boolean;
  }) => {
    const availableTableHeight =
      PAGE_BOX_CONTENT_HEIGHT -
      (showIntroduction ? 31 : 0) -
      (showConditions ? orderConditionsHeight : 0) -
      QUOTATION_PAGE_FOOTER_HEIGHT;
    return estimateQuotationItemCapacity(availableTableHeight, {
      bill,
      calculateGst,
      showTotals,
      continuedSubTotal,
      showPageSubTotal,
    });
  };
  const firstPageItemHeight = getItemCapacity({
    showIntroduction: true,
    showTotals: false,
    showConditions: false,
    continuedSubTotal: false,
    showPageSubTotal: true,
  });
  const followingPageItemHeight = getItemCapacity({
    showIntroduction: false,
    showTotals: false,
    showConditions: false,
    continuedSubTotal: true,
    showPageSubTotal: true,
  });
  const maxPageItemHeight = Math.min(
    firstPageItemHeight,
    followingPageItemHeight,
  );
  const pages: QuotationItem[][] = [];
  let page: QuotationItem[] = [];
  let pageHeight = 0;

  groups.forEach((group) => {
    const groupHeight = getGroupHeight(group);
    if (page.length > 0 && pageHeight + groupHeight > maxPageItemHeight) {
      pages.push(page);
      page = [];
      pageHeight = 0;
    }
    page.push(...group);
    pageHeight += groupHeight;
  });
  if (page.length > 0) pages.push(page);

  // Reserve space for totals, amount in words, and order conditions after the
  // last item group. If needed, move a complete group to its own final page.
  while (pages.length > 0) {
    const finalPage = pages[pages.length - 1];
    const finalHeight = getGroupHeight(finalPage);
    const finalPageItemHeight = getItemCapacity({
      showIntroduction: pages.length === 1,
      showTotals: true,
      showConditions: true,
      continuedSubTotal: pages.length > 1,
      showPageSubTotal: false,
    });
    if (finalHeight <= finalPageItemHeight) break;

    let groupStart = finalPage.length - 1;
    while (groupStart > 0 && !isBillableQuotationItem(finalPage[groupStart])) {
      groupStart -= 1;
    }
    if (groupStart === 0) break;

    const movedGroup = finalPage.splice(groupStart);
    pages.push(movedGroup);
  }

  return pages;
};

const SingleQuotationPDF: React.FC<Props> = ({ data, calculateGst = true }) => {
  if (!data || Object.keys(data).length === 0) {
    return (
      <Document>
        <Text>No Bill Data Available</Text>
      </Document>
    );
  }

  const { selectedCompany, selectedClient, billData: rawBillData } = data;
  const billData = rawBillData
    ? {
        ...rawBillData,
        // Flatten saved nested rows and discard empty placeholders before
        // pagination so blank rows do not waste page space.
        items: (Array.isArray(rawBillData.items)
          ? rawBillData.items.flat(Infinity)
          : []
        ).filter(
          (item: any) =>
            item &&
            typeof item === "object" &&
            hasQuotationItemContent(item),
        ),
      }
    : rawBillData;

  const brandColor =
    billData?.companyId === "24BFYPS0683D1Z1"
      ? "#D62B26" // dev
      : billData?.companyId === "24AWKPS0186R1ZQ"
        ? "#0033CC" // hqt
        : billData?.companyId === "24HXBPS0898M1ZP"
          ? "#597515" // ssb
          : "#000000"; // default black

  // ✅ PDF Styles
  const styles = StyleSheet.create({
    brandColor: { color: brandColor },
    page: {
      fontFamily: "Helvetica",
      fontSize: 11,
      padding: 25,
      color: "#000",
      lineHeight: 1.4,
      position: "relative",
    },
    pageBox: {
      flex: 1,
      borderWidth: 0.5,
      borderColor: "#000",
      padding: 20,
    },
    header: {
      borderBottom: "0.6pt solid #999",
      paddingBottom: 4,
      marginBottom: 8,
    },
    topRow: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    logo: {
      width: 60,
    },
    twinLogo: {
      width: 120,
    },
    companyName: {
      fontSize: 20,
      color: brandColor,
      fontWeight: "bold",
      marginBottom: 4,
      textAlign: "left",
    },
    contactText: {
      textAlign: "center",
      fontSize: 10,
      color: "#333",
    },
    page1Row2: {
      display: "flex",
      flexDirection: "row",
      justifyContent: "space-between",
      marginVertical: 15,
      fontSize: 12,
    },
    section: {
      display: "flex",
      flexDirection: "column",
      gap: 4,
    },
    line: {
      borderBottom: "0.6pt solid #ccc",
      marginVertical: 6,
    },
    bold: {
      fontWeight: "bold",
    },
    label: {
      fontWeight: "bold",
      color: "#333",
    },
    rightInfo: {
      display: "flex",
      gap: 10,
    },
    titleSection: {
      display: "flex",
      flexDirection: "column",
      gap: 4,
      textAlign: "center",
      marginTop: 20,
      marginBottom: 100,
      justifyContent: "center",
      alignItems: "center",
    },
    expLogo: {
      height: 90,
      width: 90,
      marginBottom: 20,
    },
    quotationFor: {
      fontSize: 14,
      fontWeight: "bold",
    },
    subText: {
      fontSize: 10,
      color: "#777",
      marginTop: 4,
      fontStyle: "italic",
    },
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      fontSize: 10,
    },
    footer: {
      textAlign: "center",
      marginTop: 20,
      fontSize: 9,
      lineHeight: 1.5,
    },
    parentFirm: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 8,
      textAlign: "center",
      marginTop: 15,
      lineHeight: 1.2,
    },
    page1Footer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      width: "100%",
      paddingVertical: 6,
      paddingHorizontal: 15,
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
    },
    footerImageSection: {
      flexDirection: "row",
      justifyContent: "space-evenly",
      alignItems: "center",
      width: "100%",
      marginTop: 2,
    },
    footerImage: {
      width: 25,
      height: 25,
      objectFit: "contain",
    },
    table: {
      width: "100%",
      marginTop: 10,
      borderStyle: "solid",
      borderWidth: 0.6,
      borderColor: "#000",
    },

    tableRow: {
      flexDirection: "row",
      borderBottomWidth: 0.6,
      borderColor: "#000",
      alignItems: "stretch",
    },

    tableHeader: {
      backgroundColor: "#f0f0f0",
      textAlign: "center",
      fontWeight: "bold",
      fontSize: 10,
    },

    tableCell: {
      padding: 4,
      fontSize: 10,
      borderColor: "#000",
      borderStyle: "solid",
      borderWidth: 0.6,
    },

    colSr: { width: "8%", textAlign: "center" },
    colDesc: { width: "52%" },
    colQty: { width: "10%", textAlign: "center" },
    colUnit: { width: "10%" },
    colRate: { width: "15%", textAlign: "center" },
    colAmount: { width: "15%", textAlign: "center", borderRightWidth: 0 },
    specText: { fontStyle: "italic", color: "gray" },
    noVerticalPadding: { paddingVertical: 0 },
    specCell: {
      fontStyle: "italic",
      color: "gray",
      paddingVertical: 0,
      paddingTop: 2,
    },

    specDescPadding: { paddingLeft: 10 },
    colCategory: {
      width: 90,
    },
    colDescription: {
      flex: 1,
      borderRightWidth: 0,
    },
  });

  const quotationNumberPageHeaderNode = (
    <Text
      style={{
        position: "absolute",
        top: 6,
        right: 25,
        opacity: 0.3,
        fontWeight: "bold",
        fontStyle: "italic",
        fontSize: 15,
      }}
    >
      #{billData?.quoteNumber}
    </Text>
  );

  const companyWatermarkNode = (
    <Image
      src={getCompanyPdfWatermark(billData?.companyId || "")}
      style={{
        position: "absolute",
        top: "35%",
        left: "20%",
        width: "60%",
        opacity: 0.06,
      }}
    />
  );

  const footerImageSectionNode = (
    <View style={styles.footerImageSection}>
      <Image src={sb} style={styles.footerImage} />
      <Image src={anb} style={styles.footerImage} />
      <Image src={min} style={styles.footerImage} />
      <Image src={sj} style={styles.footerImage} />
    </View>
  );

  const renderClientList = () => {
    if (!billData || billData?.companyId !== "24AWKPS0186R1ZQ") return null;
    return (
      <PageFourSQ
        styles={styles}
        renderQuotationNumberPageHeader={quotationNumberPageHeaderNode}
        renderCompanyWatermark={companyWatermarkNode}
        renderFooterImageSection={footerImageSectionNode}
      />
    );
  };

  const quotationItemPages = paginateQuotationItemGroups(
    billData?.items || [],
    billData,
    calculateGst,
  );
  const isProformaInvoice = Boolean(billData?.isProformaInvoice);
  const isMultiPageQuotation =
    !isProformaInvoice && (billData?.items?.length || 0) > 10;
  const hasMultipleItemPages = quotationItemPages.length > 1;
  const pageSubTotals = quotationItemPages.map((items) =>
    items.reduce(
      (total, item) =>
        isBillableQuotationItem(item)
          ? total + Number(item.qty) * Number(item.rate)
          : total,
      0,
    ),
  );
  return (
    <Document>
      {isMultiPageQuotation ? (
        <>
          <PageOneSQ
            styles={styles}
            bill={billData}
            selectedCompany={selectedCompany}
            selectedClient={selectedClient}
            renderCompanyWatermark={companyWatermarkNode}
            renderFooterImageSection={footerImageSectionNode}
          />
          {quotationItemPages.map((items, index) => {
            const isLastItemsPage = index === quotationItemPages.length - 1;
            return (
              <PageTwoSQ
                key={`quotation-items-${index}`}
                styles={styles}
                bill={{ ...billData, items }}
                calculateGst={calculateGst}
                selectedCompany={selectedCompany}
                renderCompanyWatermark={companyWatermarkNode}
                renderFooterImageSection={footerImageSectionNode}
                renderQuotationNumberPageHeader={quotationNumberPageHeaderNode}
                showTotals={isLastItemsPage}
                showConditions={isLastItemsPage}
                showIntroduction={index === 0}
                pageSubTotal={pageSubTotals
                  .slice(0, index + 1)
                  .reduce((total, amount) => total + amount, 0)}
                pageSubTotalLabel={
                  index === 0
                    ? "Sub Total (This Page)"
                    : "Sub Total (Cumulative)"
                }
                showPageSubTotal={hasMultipleItemPages && !isLastItemsPage}
                continuedSubTotal={
                  index > 0 && hasMultipleItemPages
                    ? pageSubTotals
                        .slice(0, index)
                        .reduce((total, amount) => total + amount, 0)
                    : undefined
                }
                startingSrNumber={
                  billData.items
                    .slice(
                      0,
                      quotationItemPages
                        .slice(0, index)
                        .reduce((count, pageItems) => count + pageItems.length, 0),
                    )
                    .filter(
                      (item: any) =>
                        Number(item.qty) > 0 &&
                        Number(item.rate) > 0 &&
                        Boolean(item.hsnCode),
                    ).length + 1
                }
              />
            );
          })}
        </>
      ) : (
        <SinglePageQuotation
          styles={styles}
          bill={billData}
          selectedCompany={selectedCompany}
          selectedClient={selectedClient}
          calculateGst={calculateGst}
          renderCompanyWatermark={companyWatermarkNode}
          renderFooterImageSection={footerImageSectionNode}
          showOrderConditions={!isProformaInvoice}
        />
      )}

      {!isProformaInvoice && (
        <>
          <PageThreeSQ
            bill={billData}
            styles={styles}
            renderCompanyWatermark={companyWatermarkNode}
            renderQuotationNumberPageHeader={quotationNumberPageHeaderNode}
            selectedCompany={selectedCompany}
          />
          {renderClientList()}
        </>
      )}
    </Document>
  );
};

export default SingleQuotationPDF;
