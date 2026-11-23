import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import HQTLogo from "../images/HQTLogo.png";
import DevLogo from "../images/DEVLogo.png";
import SLELogo from "../images/SLELogo.png";
import SSBLogo from "../images/SSBLogo.png";
import SLEWatermark from "../images/SLEWatermark.png";
import SSBWatermark from "../images/SSBWatermark.png";
import HQTStamp from "../images/HQTStamp.png";
import DevStamp from "../images/DevStamp.png";
import SSBStamp from "../images/SSBStamp.png";
import SLEStamp from "../images/SLEStamp.png";
import PdfHQTLogo from "../images/pdf-optimized/hqt-logo.jpg";
import PdfHQTLogoExp from "../images/pdf-optimized/hqt-logo-exp.png";
import PdfDevLogo from "../images/pdf-optimized/dev-logo.jpg";
import PdfSLELogo from "../images/pdf-optimized/sle-logo.jpg";
import PdfSSBLogo from "../images/pdf-optimized/ssb-logo.jpg";
import PdfHQTWatermark from "../images/pdf-optimized/hqt-watermark.jpg";
import PdfDevWatermark from "../images/pdf-optimized/dev-watermark.jpg";
import PdfSLEWatermark from "../images/pdf-optimized/sle-watermark.jpg";
import PdfSSBWatermark from "../images/pdf-optimized/ssb-watermark.jpg";

export function numberToWords(num: number, currency = "Rupees"): string {
  if (num === 0) return `Zero ${currency} Only`;

  const a = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const b = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const scales = [
    { value: 10000000, word: "Crore" },
    { value: 100000, word: "Lakh" },
    { value: 1000, word: "Thousand" },
    { value: 100, word: "Hundred" },
  ];

  const inWords = (n: number): string => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 ? " " + a[n % 10] : "");

    for (const scale of scales) {
      if (n >= scale.value) {
        const quotient = Math.floor(n / scale.value);
        const remainder = n % scale.value;
        return (
          inWords(quotient) +
          " " +
          scale.word +
          (remainder ? " " + inWords(remainder) : "")
        );
      }
    }

    return "";
  };

  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  let words = inWords(rupees) + " " + currency;
  if (paise > 0) {
    words += " and " + inWords(paise) + " Paise";
  }

  return words + " Only";
}

export function formatCurrency(
  amount: string | number,
  showCurrency = false,
): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;

  if (isNaN(num)) return `${showCurrency ? "Rs. " : ""}0.00`;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(num)
    ?.replace("₹", showCurrency ? "Rs. " : "");
}

export function formatDate(dateStr: string | Date): string {
  if (!dateStr) return "";
  const date = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
  if (isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const formatFinYear = (input: string) => {
  if (!input) return "";
  return input?.replace(/(\d{2})(\d{2})\D+(\d{2})(\d{2})/, "$2-$4");
};

export const getCompanyLogo = (companyId: string) => {
  const logoMap: Record<string, string> = {
    "24AWKPS0186R1ZQ": HQTLogo,
    "24BFYPS0683D1Z1": DevLogo,
    "24HXBPS0898M1ZP": SSBLogo,
    "24GHHPS2424G1ZC": SLELogo,
  };
  return logoMap[companyId || ""] || "";
};

export const getCompanyWatermark = (companyId: string) => {
  const watermarkMap: Record<string, string> = {
    "24AWKPS0186R1ZQ": HQTLogo,
    "24BFYPS0683D1Z1": DevLogo,
    "24HXBPS0898M1ZP": SSBWatermark,
    "24GHHPS2424G1ZC": SLEWatermark,
  };
  return watermarkMap[companyId || ""] || "";
};

export const getCompanyPdfLogo = (companyId: string, singlePage = false) => {
  const logoMap: Record<string, string> = {
    "24AWKPS0186R1ZQ": singlePage ? PdfHQTLogoExp : PdfHQTLogo,
    "24BFYPS0683D1Z1": PdfDevLogo,
    "24HXBPS0898M1ZP": PdfSSBLogo,
    "24GHHPS2424G1ZC": PdfSLELogo,
  };
  return logoMap[companyId || ""] || getCompanyLogo(companyId);
};

export const getCompanyPdfWatermark = (companyId: string) => {
  const watermarkMap: Record<string, string> = {
    "24AWKPS0186R1ZQ": PdfHQTWatermark,
    "24BFYPS0683D1Z1": PdfDevWatermark,
    "24HXBPS0898M1ZP": PdfSSBWatermark,
    "24GHHPS2424G1ZC": PdfSLEWatermark,
  };
  return watermarkMap[companyId || ""] || getCompanyWatermark(companyId);
};

export const getCompanyStamp = (companyId: string) => {
  const companyMap: Record<string, string> = {
    "24AWKPS0186R1ZQ": HQTStamp,
    "24BFYPS0683D1Z1": DevStamp,
    "24HXBPS0898M1ZP": SSBStamp,
    "24GHHPS2424G1ZC": SLEStamp,
  };
  return companyMap[companyId || ""] || "";
};

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const getFinancialYearsList = () => {
  const years = [];
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  let startYear = currentMonth >= 3 ? currentYear : currentYear - 1;

  for (let y = startYear; y >= 2021; y--) {
    years.push(`${y}-${y + 1}`);
  }

  return years;
};

export const generateFinancialYears = (
  startYear = 2020,
  yearsAhead = 10,
): string[] => {
  const currentYear = new Date().getFullYear();
  const endYear = currentYear + yearsAhead;

  const years: string[] = [];

  for (let year = startYear; year <= endYear; year++) {
    years.push(`${String(year).slice(-2)}-${String(year + 1).slice(-2)}`);
  }

  return years.reverse();
};

export const createSalaryRow = () => ({
  id: crypto.randomUUID(),
  financialYear: "",
  monthlySalary: 0,
  effectiveFrom: "",
});

export const getCurrencyIcon = (label: string, currency: string): string => {
  return `${label}${currency !== "INR" ? " (" +  currency + ")" : ""}`;
};
