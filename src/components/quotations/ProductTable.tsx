import { Text, View } from "@react-pdf/renderer";
import {
  formatCurrency,
  getCurrencyIcon,
  numberToWords,
} from "../../utils/commonUtils";

export const estimateQuotationRowHeight = (item: Record<string, any>) => {
  const textLengths = [
    String(item.description || "").length,
    String(item.qty ? `${item.qty} ${item.unit || ""}` : "").length,
    String(item.rate || "").length,
  ];
  const wrappedLines = Math.max(
    1,
    ...textLengths.map((length) => Math.ceil(length / 48)),
  );
  const isBillable =
    Number(item.qty) > 0 && Number(item.rate) > 0 && Boolean(item.hsnCode);
  return (isBillable ? 21 : 18) + (wrappedLines - 1) * 12;
};

export const estimateQuotationTableOverhead = ({
  bill,
  calculateGst,
  showTotals,
  continuedSubTotal,
  showPageSubTotal,
}: {
  bill: Record<string, any>;
  calculateGst: boolean;
  showTotals: boolean;
  continuedSubTotal: boolean;
  showPageSubTotal: boolean;
}) => {
  const aggregationRows = 3 + (bill?.roundUp ? 1 : 0);
  const amountInWords = numberToWords(
    Number(calculateGst ? bill?.totalAmount : bill?.totalBeforeTax),
    bill?.currency,
  );
  const amountInWordsLines = Math.max(1, Math.ceil(amountInWords.length / 105));

  return (
    10 +
    18 +
    (continuedSubTotal ? 18 : 0) +
    (showPageSubTotal ? 18 : 0) +
    (showTotals ? aggregationRows * 17 + amountInWordsLines * 17 : 0)
  );
};

export const estimateQuotationItemCapacity = (
  availableHeight: number,
  options: Parameters<typeof estimateQuotationTableOverhead>[0],
) => Math.max(0, availableHeight - estimateQuotationTableOverhead(options));

const ProductTable = ({
  bill,
  calculateGst,
  styles,
  showTotals = true,
  startingSrNumber = 1,
  pageSubTotal,
  showPageSubTotal = false,
  continuedSubTotal,
  pageSubTotalLabel = "Sub Total (This Page)",
  fillAvailable = false,
  availableHeight = 0,
}: {
  bill: any;
  calculateGst: any;
  styles: any;
  showTotals?: boolean;
  startingSrNumber?: number;
  pageSubTotal?: number;
  showPageSubTotal?: boolean;
  continuedSubTotal?: number;
  pageSubTotalLabel?: string;
  fillAvailable?: boolean;
  availableHeight?: number;
}) => {
  let srCounter = startingSrNumber;
  const fillerRowCount = (() => {
    if (!fillAvailable || availableHeight <= 0) return 0;

    const itemHeight = (bill?.items || []).reduce(
      (height: number, item: Record<string, any>) =>
        height + estimateQuotationRowHeight(item),
      0,
    );
    const remainingHeight =
      estimateQuotationItemCapacity(availableHeight, {
        bill,
        calculateGst,
        showTotals,
        continuedSubTotal: continuedSubTotal !== undefined,
        showPageSubTotal,
      }) - itemHeight;

    return Math.max(0, Math.floor(remainingHeight / 19));
  })();
  const fillerCellStyle = { padding: 0, fontSize: 1, lineHeight: 0.1 };
  const tableStyle = fillAvailable && fillerRowCount > 0
    ? {
        flexGrow: 1,
        flexShrink: 0,
      }
    : {};

  const getTotals = () => {
    const getTaxType = () => {
      if (bill?.taxType === "NA") return "Exempted/Non-GST";
      if (bill?.taxType === "18") return `IGST ${bill?.taxType}%`;
      return `SGST ${bill?.taxType}% + CGST ${bill?.taxType}%`;
    };

    const aggregation = [
      {
        label: getCurrencyIcon("Sub Total", bill?.currency),
        value: formatCurrency(bill?.totalBeforeTax),
        fontWeight: "bold",
      },
      {
        label: getTaxType(),
        value: calculateGst ? formatCurrency(bill?.totalGST) : "EXTRA",
      },
      bill?.roundUp
        ? {
            label: getCurrencyIcon("Round Up", bill?.currency),
            value: calculateGst ? formatCurrency(bill?.roundUp) : "0.00",
          }
        : null,
      {
        label: getCurrencyIcon("Grand Total", bill?.currency),
        value: calculateGst
          ? formatCurrency(bill?.totalAmount)
          : formatCurrency(bill?.totalBeforeTax),
        fontWeight: "bold",
      },
    ]?.filter(Boolean);
    return (
      <View>
        {aggregation?.map((agg, idx) => (
          <View
            key={idx}
            style={[
              styles.tableRow,
              idx === aggregation.length - 1 ? { borderBottomWidth: 0 } : {},
              { fontSize: 9, lineHeight: 1.0 },
            ]}
          >
            <Text
              style={[
                styles?.brandColor,
                {
                  width: "85%",
                  textAlign: "right",
                  fontWeight: agg?.fontWeight || "normal",
                  padding: "4px",
                  borderRightWidth: 0.6,
                },
              ]}
            >
              {agg?.label}
            </Text>
            <Text
              style={[
                styles.colAmount,
                {
                  fontWeight: agg?.fontWeight || "normal",
                  padding: "4px",
                  textAlign: "right",
                },
              ]}
            >
              {agg?.value}
            </Text>
          </View>
        ))}
        <Text
          style={[
            {
              fontSize: 9,
              width: "100%",
              padding: "4px",
              lineHeight: 1.0,
              borderTopWidth: 0.6,
            },
          ]}
        >
          <Text style={[styles?.bold, styles?.brandColor]}>In Words:</Text>{" "}
          {numberToWords(
            Number(calculateGst ? bill?.totalAmount : bill?.totalBeforeTax),
            bill?.currency,
          )}
        </Text>
      </View>
    );
  };
  return (
    <View style={[styles.table, tableStyle]}>
      <View
        style={[
          styles.tableRow,
          styles.tableHeader,
          { borderBottomWidth: 0, lineHeight: 1.0 },
        ]}
      >
        <Text style={[styles.tableCell, styles.colSr, styles?.brandColor]}>
          Sr No
        </Text>
        <Text style={[styles.tableCell, styles.colDesc, styles?.brandColor]}>
          Description
        </Text>
        <Text style={[styles.tableCell, styles.colQty, styles?.brandColor]}>
          Qty
        </Text>
        <Text style={[styles.tableCell, styles.colRate, styles?.brandColor]}>
          {getCurrencyIcon("Rate", bill?.currency)}
        </Text>
        <Text style={[styles.tableCell, styles.colAmount, styles?.brandColor]}>
          {bill?.currency !== "INR" ? (
            <Text style={{ fontSize: 9 }}>Amount ({bill?.currency})</Text>
          ) : (
            "Amount"
          )}
        </Text>
      </View>
      {continuedSubTotal !== undefined ? (
        <View
          style={[
            styles.tableRow,
            { fontSize: 9, lineHeight: 1.0, backgroundColor: "#f7f7f7" },
          ]}
        >
          <Text
            style={[
              styles?.brandColor,
              {
                width: "85%",
                textAlign: "right",
                fontWeight: "bold",
                padding: 4,
                borderRightWidth: 0.6,
              },
            ]}
          >
            Continued Sub Total
          </Text>
          <Text
            style={[
              styles.colAmount,
              { fontWeight: "bold", padding: 4, textAlign: "right" },
            ]}
          >
            {formatCurrency(continuedSubTotal)}
          </Text>
        </View>
      ) : null}
      {bill?.items?.map((item: any, index: number) => {
        const isAmountValid = Number(item.qty) > 0 && Number(item.rate) > 0;
        const isValid = isAmountValid && item?.hsnCode;
        const isSpec = !isValid;
        const sr = isValid ? srCounter++ : "";
        const specCellStyle = isSpec ? styles.specCell : {};
        return (
          <View
            key={index}
            wrap={false}
            style={[
              styles.tableRow,
              index !== bill?.items?.length - 1 ? { borderBottomWidth: 0 } : {},
              { lineHeight: 0.8 },
            ]}
          >
            <Text
              style={[
                styles.tableCell,
                styles.colSr,
                isSpec ? styles.noVerticalPadding : {},
              ]}
            >
              {sr || "\u00A0"}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.colDesc,
                specCellStyle,
                isSpec ? styles.specDescPadding : {},
              ]}
            >
              {item.description || "\u00A0"}
            </Text>
            <Text style={[styles.tableCell, styles.colQty, specCellStyle]}>
              {item?.qty ? `${item.qty} ${item.unit || ""}` : "\u00A0"}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.colRate,
                isSpec ? styles.noVerticalPadding : {},
                { paddingTop: "4px" },
              ]}
            >
              {isAmountValid ? formatCurrency(item.rate) : "\u00A0"}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.colAmount,
                isSpec ? styles.noVerticalPadding : {},
                { paddingTop: "4px" },
              ]}
            >
              {isAmountValid
                ? formatCurrency(Number(item.qty) * Number(item.rate))
                : "\u00A0"}
            </Text>
          </View>
        );
      })}
      {fillerRowCount > 0 ? (
        Array.from({ length: fillerRowCount }, (_, index) => (
          <View
            key={`filler-row-${index}`}
            style={[
              styles.tableRow,
              { flexGrow: 1, flexShrink: 0, borderBottomWidth: 0 },
            ]}
          >
            <Text
              style={[
                styles.tableCell,
                styles.colSr,
                fillerCellStyle,
              ]}
            >
              {"\u00A0"}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.colDesc,
                fillerCellStyle,
              ]}
            >
              {"\u00A0"}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.colQty,
                fillerCellStyle,
              ]}
            >
              {"\u00A0"}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.colRate,
                fillerCellStyle,
              ]}
            >
              {"\u00A0"}
            </Text>
            <Text
              style={[
                styles.tableCell,
                styles.colAmount,
                fillerCellStyle,
              ]}
            >
              {"\u00A0"}
            </Text>
          </View>
        ))
      ) : null}
      {showPageSubTotal ? (
        <View
          style={[
            styles.tableRow,
            { fontSize: 9, lineHeight: 1.0, backgroundColor: "#f7f7f7" },
          ]}
        >
          <Text
            style={[
              styles?.brandColor,
              {
                width: "85%",
                textAlign: "right",
                fontWeight: "bold",
                padding: 4,
                borderRightWidth: 0.6,
              },
            ]}
          >
            {pageSubTotalLabel}
          </Text>
          <Text
            style={[
              styles.colAmount,
              { fontWeight: "bold", padding: 4, textAlign: "right" },
            ]}
          >
            {formatCurrency(pageSubTotal || 0)}
          </Text>
        </View>
      ) : null}
      {showTotals ? getTotals() : null}
    </View>
  );
};

export default ProductTable;
