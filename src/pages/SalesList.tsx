import { useState, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSalesBill } from "../hooks/useInvoices";
import Loader from "../components/Loader";
import { FiDownload, FiEdit, FiPrinter, FiTrash2 } from "react-icons/fi";
import {
  formatCurrency,
  formatDate,
  formatFinYear,
} from "../utils/commonUtils";
import renderPaymentStatus from "../components/invoices/getPaymentStatus";
import Modal from "../components/common/Modal";
import DeleteSalesBillModal from "../components/invoices/DeleteSalesBillModal";
import { ROUTES } from "../constants";
import { PDFDownloadLink } from "@react-pdf/renderer";
import SalesListPDF from "../components/invoices/SalesListPDF";
import { toast } from "react-toastify";
import SingleBillPDF from "../components/invoices/SingleBillPDF";
import { BsFillPlusCircleFill } from "react-icons/bs";
import EmptyState from "../components/common/EmptyState";
import SalesSummary from "../components/invoices/SalesSummary";
import { getFinancialYear } from "../utils/billingHelper";
import { Client } from "../components/customer/CustomerDropdown";
import { useClients } from "../hooks/useClients";
import { CgClose } from "react-icons/cg";
import FiltersSection from "../components/invoices/FiltersSection";

export default function SalesList() {
  const navigate = useNavigate();
  const location = useLocation();
  const companyId = location.state?.companyId;
  const companyName = location.state?.companyName;

  useEffect(() => {
    if (!companyId || !companyName) {
      navigate(ROUTES?.SELECTCOMPANYSALES);
    }
  }, [companyId, navigate]);
  const [showModal, setShowModal] = useState(false);
  const [orderByField, setOrderByField] = useState("billNumber");
  const [orderDirection, setOrderDirection] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [customerList, setCustomerList] = useState<Client[]>([]);
  const { data: allClients = [] } = useClients();
  const [filters, setFilters] = useState({
    financialYear: getFinancialYear(new Date()),
    customer: "",
    paymentStatus: "",
    dateRange: {
      start: null as Date | null,
      end: null as Date | null,
    },
  });
  const rowsPerPage = 50;
  const {
    data: sales,
    loading,
    error,
    deleteItem,
  } = useSalesBill(companyId || "", {
    orderByField,
    orderDirection,
    financialYear: filters.financialYear || undefined,
    where: [
      ...(filters.customer ? [["customerGSTIN", "==", filters.customer]] : []),
      ...(filters.paymentStatus
        ? [["paymentStatus", "==", filters.paymentStatus]]
        : []),
    ],

    dateRange:
      filters.dateRange.start && filters.dateRange.end
        ? filters.dateRange
        : undefined,
  });

  useEffect(() => {
    const companyClients = allClients?.map(({ name, taxType, gstin }) => ({
      name,
      taxType,
      gstin,
    }));
    setCustomerList(companyClients as any);
  }, [allClients]);

  const [selectedBill, setSelectedBill] = useState<any | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  const handleSortChange = (field: string) => {
    if (orderByField === field) {
      setOrderDirection(orderDirection === "asc" ? "desc" : "asc");
    } else {
      setOrderByField(field);
      setOrderDirection("asc");
    }
  };

  const paginatedSales = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;

    const sortedSales = [...sales].sort((a, b) => {
      const yearA = Number(a.financialYear.split("-")[0]);
      const yearB = Number(b.financialYear.split("-")[0]);

      if (yearA !== yearB) {
        return yearB - yearA;
      }
      return Number(b.billNumber) - Number(a.billNumber);
    });

    return sortedSales.slice(start, start + rowsPerPage);
  }, [sales, currentPage, rowsPerPage]);

  console.log("paginatedSales --->", paginatedSales);

  const totalPages = Math.ceil(sales.length / rowsPerPage);

  const getTaxType = () => {
    if (selectedBill?.taxType === "NA") return "(NA)";
    if (selectedBill?.taxType !== "18") {
      return `(${selectedBill?.taxType} + ${selectedBill?.taxType})%`;
    }
    return `(${selectedBill?.taxType})%`;
  };

  const handleConfirmDelete = async () => {
    await deleteItem(selectedBill.id);
    setConfirmDelete(false);
    setSelectedBill(null);
  };

  const getDeleteFooter = () => {
    return (
      <div className="grid grid-cols-2 sm:flex justify-center gap-3 mt-4">
        <button
          className="w-full sm:w-auto px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 transition"
          onClick={() => {
            setConfirmDelete(false);
            if (selectedBill) setShowDetailsModal(true);
          }}
        >
          Close
        </button>
        <button
          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition shadow-sm"
          onClick={handleConfirmDelete}
          disabled={!selectedBill?.billNumber}
        >
          Confirm Delete
        </button>
      </div>
    );
  };

  const renderSingleBillPrint = (bill: any) => {
    if (!bill) return null;
    return (
      <PDFDownloadLink
        document={<SingleBillPDF bill={bill} />}
        fileName={`sales_${bill?.billNumber}_${formatFinYear(
          bill?.financialYear,
        )}.pdf`}
        className="flex items-center gap-1 text-gray-700 hover:underline"
        onClick={(e) => {
          e.stopPropagation();
          toast.success("PDF download started!");
        }}
      >
        {({ loading }) => {
          return (
            <>
              <FiPrinter className="text-sm" />
              {loading ? "Loading..." : "Print"}
            </>
          );
        }}
      </PDFDownloadLink>
    );
  };

  const removeFilter = (key: string) => {
    setFilters((prev) => {
      const updated = { ...prev };

      if (key === "dateRange") {
        updated.dateRange = { start: null, end: null };
      } else {
        (updated as any)[key] = "";
      }

      return updated;
    });
  };

  const clearAllFilters = () => {
    setFilters({
      financialYear: "",
      customer: "",
      paymentStatus: "",
      dateRange: { start: null, end: null },
    });
  };

  const appliedFilters = [
    filters.financialYear && {
      key: "financialYear",
      label: `FY: ${filters.financialYear}`,
      color: "bg-blue-100 text-blue-700",
    },

    filters.customer && {
      key: "customer",
      label: `Customer: ${filters.customer}`,
      color: "bg-purple-100 text-purple-700",
    },

    filters.paymentStatus && {
      key: "paymentStatus",
      label: `Status: ${filters.paymentStatus}`,
      color: "bg-green-100 text-green-700",
    },

    filters.dateRange.start &&
      filters.dateRange.end && {
        key: "dateRange",
        label: `${filters.dateRange.start.toLocaleDateString()} - ${filters.dateRange.end.toLocaleDateString()}`,
        color: "bg-orange-100 text-orange-700",
      },
  ].filter(Boolean);

  const getCardBorder = (paymentStatus: string) => {
    const base = "border-l-4 border-r-4";

    const statusMap: Record<string, string> = {
      paid: "border-green-500",
      pending: "border-red-500",
      partial: "border-yellow-500",
    };

    return `${base} ${statusMap[paymentStatus] ?? ""}`;
  };

  return (
    <div className="p-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
        <h1 className="text-xl font-bold">Sales Bills - {companyName}</h1>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <div className="flex gap-2 w-full sm:w-auto justify-between">
            <button
              className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 flex items-center gap-2"
              onClick={() =>
                navigate(ROUTES?.ADDSALES, {
                  state: { companyId, companyName },
                })
              }
            >
              <BsFillPlusCircleFill /> Sales Bill
            </button>
            {sales?.length ? (
              <PDFDownloadLink
                document={<SalesListPDF billList={sales} />}
                fileName="sales_list.pdf"
              >
                {({ loading }) => (
                  <button
                    className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                    disabled={loading}
                    onClick={() => {
                      if (!loading) {
                        toast.success("PDF download started!");
                      }
                    }}
                  >
                    <FiDownload className="text-lg" />
                    {loading ? "Loading..." : "Export List"}
                  </button>
                )}
              </PDFDownloadLink>
            ) : null}
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <FiltersSection
          customerList={customerList}
          filters={filters}
          setFilters={setFilters}
        />
        <div>
          <p className="text-sm text-gray-500 m-2">
            {appliedFilters.length} filters applied
          </p>
          {appliedFilters.length > 0 && (
            <div className="bg-white p-4 rounded-2xl shadow mb-4 flex flex-wrap items-center gap-2">
              {appliedFilters.map((filter: any) => (
                <div
                  key={filter.key}
                  className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${filter.color} cursor-pointer`}
                >
                  <span>{filter.label}</span>

                  <button
                    onClick={() => removeFilter(filter.key)}
                    className="hover:bg-black/10 rounded-full px-1"
                  >
                    <CgClose />
                  </button>
                </div>
              ))}
              <button
                onClick={clearAllFilters}
                className="ml-auto text-sm text-red-600 bg-red-100 hover:bg-red-200 px-3 py-1 rounded-xl transition"
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </div>
      {loading ? (
        <Loader />
      ) : error ? (
        <p className="text-red-500">Error: {error.message}</p>
      ) : paginatedSales?.length === 0 ? (
        <EmptyState
          title="No sales bills found"
          ctaLabel={"+ Sales Bill"}
          onCta={() =>
            navigate(ROUTES?.ADDSALES, { state: { companyId, companyName } })
          }
        />
      ) : (
        <>
          <SalesSummary sales={sales} />
          <div className="hidden sm:block overflow-x-auto bg-white rounded shadow">
            <table className="min-w-full border text-sm">
              <thead className="bg-gray-100">
                <tr>
                  {[
                    { label: "No", field: "billNumber" },
                    { label: "FY", field: "fy" },
                    { label: "Date", field: "date" },
                    { label: "Customer", field: "customerName" },
                    { label: "Amount", field: "totalAmount" },
                    { label: "Payment Status", field: "paymentStatus" },
                    { label: "Comments", field: "internalComments" },
                  ].map((col) => (
                    <th
                      key={col.field}
                      onClick={() =>
                        col.field !== "fy" && handleSortChange(col.field)
                      }
                      className="px-4 py-2 text-left cursor-pointer"
                    >
                      {col.label}{" "}
                      {orderByField === col.field &&
                        (orderDirection === "asc" ? "▲" : "▼")}
                    </th>
                  ))}
                  <th className="px-4 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedSales?.map((bill, index) => (
                  <tr
                    key={bill.id}
                    className={`hover:bg-gray-50 cursor-pointer
                        ${index < paginatedSales.length - 1 && bill.financialYear !== paginatedSales?.[index + 1]?.financialYear ? "border-b border-black" : "border-t"}`}
                    onClick={(e) => {
                      if ((e?.currentTarget as any)?.type) return;
                      setShowDetailsModal(true);
                      setShowModal(true);
                      setSelectedBill(bill);
                    }}
                  >
                    <td className="px-4 py-2">{bill?.billNumber}</td>
                    <td className="px-4 py-2">
                      {getFinancialYear(new Date(bill?.billDate))}
                    </td>
                    <td className="px-4 py-2">{formatDate(bill?.billDate)}</td>
                    <td
                      className="px-4 py-2 truncate max-w-[200px]"
                      title={bill?.customerName}
                    >
                      {bill?.customerName}
                    </td>
                    <td className="px-4 py-2">
                      {formatCurrency(bill.totalAmount)}
                    </td>
                    <td className="px-4 py-2">
                      {renderPaymentStatus(bill.paymentStatus)}
                    </td>
                    <td className="px-4 py-2 max-w-[200px] truncate">
                      {bill.comments || "-"}
                    </td>
                    <td className="px-4 py-2 space-x-2">
                      <button
                        title="Edit"
                        className="text-blue-500 hover:underline hover:bg-blue-500 hover:text-white rounded px-1 py-1 pt-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(ROUTES?.EDITSALES, {
                            state: { bill, companyId, companyName },
                          });
                        }}
                      >
                        <FiEdit className="inline" />
                      </button>
                      <button
                        title="Delete"
                        className="text-red-500 hover:underline hover:bg-red-500 hover:text-white rounded px-1 py-1 pt-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setShowDetailsModal(false);
                          setSelectedBill(bill);
                          setConfirmDelete(true);
                        }}
                      >
                        <FiTrash2 className="inline" />
                      </button>
                      {/* <button
                        title="Copy"
                        className="text-amber-500 hover:underline hover:bg-amber-500 hover:text-white rounded px-1 py-1 pt-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          navigate(ROUTES?.ADDQUOTE, {
                            state: {
                              copyFrom: bill,
                              companyId,
                              companyName,
                            },
                          });
                        }}
                      >
                        <FiCopy className="inline" />
                      </button> */}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="sm:hidden space-y-3">
            {paginatedSales.map((bill) => (
              <div
                key={bill.id}
                className={`bg-white rounded shadow p-3 cursor-pointer ${getCardBorder(bill?.paymentStatus?.toLowerCase() || "")}`}
                onClick={() => {
                  setShowDetailsModal(true);
                  setSelectedBill(bill);
                  setShowModal(true);
                }}
              >
                <div className="flex justify-between text-sm font-semibold">
                  <span>{formatDate(bill.billDate)}</span>
                  <p>
                    <span className="text-sm text-gray-500">
                      ({getFinancialYear(new Date(bill.billDate))})
                    </span>
                    &nbsp; Bill #
                    <span className="text-lg">{bill.billNumber}</span>
                  </p>
                </div>
                <div className="mt-1 text-gray-700">
                  <p>{bill.customerName}</p>

                  <p className="font-bold mt-1 flex items-center  justify-between gap-2">
                    {formatCurrency(bill.totalAmount)}
                    <span className="mt-1">
                      {renderPaymentStatus(bill.paymentStatus)}
                    </span>
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          <div className="flex justify-center items-center gap-2 mt-4">
            <button
              className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => p - 1)}
            >
              Prev
            </button>
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <button
              className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}

      {/* Modal (shared for desktop + mobile) */}
      {showModal && showDetailsModal && selectedBill && (
        <Modal
          title={`Bill #${
            selectedBill.billNumber
          } - ${companyName} (${getFinancialYear(new Date(selectedBill.billDate))})`}
          type="info"
          isOpen={showDetailsModal && selectedBill}
          onClose={() => {
            setSelectedBill(null);
            setShowDetailsModal(false);
            setShowModal(false);
          }}
          footer={
            <div className="flex justify-between w-full">
              <div className="flex gap-2">
                <button
                  className="px-4 py-2 rounded border border-blue-500 text-blue-600 hover:bg-blue-50"
                  onClick={() => {
                    navigate(ROUTES?.EDITSALES, {
                      state: { bill: selectedBill, companyId, companyName },
                    });
                    setSelectedBill(null);
                  }}
                >
                  Edit
                </button>
                <button
                  className="px-4 py-2 rounded border border-red-500 text-red-600 hover:bg-red-50"
                  onClick={() => {
                    setConfirmDelete(true);
                    setShowDetailsModal(false);
                  }}
                >
                  Delete
                </button>
                {renderSingleBillPrint(selectedBill)}
              </div>

              <div>
                <button
                  className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 text-gray-700"
                  onClick={() => {
                    setSelectedBill(null);
                    setShowDetailsModal(false);
                    setShowModal(false);
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          }
        >
          {/* Content Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <p>
              <span className="font-medium">Date:</span>{" "}
              {formatDate(selectedBill.billDate)}
            </p>
            <p>
              <span className="font-medium">Customer:</span>{" "}
              {selectedBill.customerName}
            </p>
            <p>
              <span className="font-medium">GSTIN:</span>{" "}
              {selectedBill.customerGSTIN || "-"}
            </p>
            <p className="flex gap-2 items-center">
              <p className="flex items-center gap-2">
                <span className="font-medium">Status:</span>{" "}
                {renderPaymentStatus(selectedBill.paymentStatus)}
              </p>
            </p>
            <p>
              <span className="font-medium">Currency:</span>{" "}
              {renderPaymentStatus(selectedBill.currency)}
            </p>
            <p>
              <span className="font-medium">Eway Bill:</span>{" "}
              {selectedBill.ewayBillNo}
            </p>

            <p className="sm:col-span-2">
              <span className="font-medium">Internal Comments:</span>{" "}
              {selectedBill.internalComments || "-"}
            </p>
            <p className="sm:col-span-2">
              <span className="font-medium">External Comments:</span>{" "}
              {selectedBill.externalComments || "-"}
            </p>

            {/* Bill Summary */}
            <div className="sm:col-span-2 bg-gray-50 rounded-lg mt-2 shadow-sm">
              <h3 className="text-base font-semibold mb-2">Bill Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="font-medium">Sub Total:</span>
                  <span>{formatCurrency(selectedBill.totalBeforeTax)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">Tax {getTaxType()}:</span>
                  <span>{formatCurrency(selectedBill.totalGST)}</span>
                </div>
                {selectedBill.roundUp ? (
                  <div className="flex justify-between">
                    <span className="font-medium">Round Up:</span>
                    <span>{formatCurrency(selectedBill.roundUp)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t py-2 bg-green-50 rounded text-green-800 font-semibold">
                  <span>Grand Total:</span>
                  <span>{`${formatCurrency(selectedBill.totalAmount)} (${
                    selectedBill?.currency
                  })`}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Items Section */}
          <div className="mt-4">
            <h3 className="text-base font-semibold mb-2">Items</h3>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="min-w-full border border-gray-200 text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="border px-3 py-2 text-left">#</th>
                    <th className="border px-3 py-2 text-left">Description</th>
                    <th className="border px-3 py-2 text-right">Qty</th>
                    <th className="border px-3 py-2 text-right">Rate</th>
                    <th className="border px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedBill.items?.map((item: any, idx: number) => (
                    <tr key={idx}>
                      <td className="border px-3 py-2">
                        {item?.qty && item?.rate ? idx + 1 : ""}
                      </td>
                      <td
                        className={`border px-3 py-2 ${
                          !item?.qty && !item?.rate ? "italic py-0" : ""
                        }`}
                      >
                        {item.description}
                      </td>
                      <td className="border px-3 py-2 text-right">
                        {item.qty ? Number(item.qty) : ""}
                      </td>
                      <td className="border px-3 py-2 text-right">
                        {item.rate ? formatCurrency(item.rate) : ""}
                      </td>
                      <td className="border px-3 py-2 text-right">
                        {item.qty && item.rate
                          ? formatCurrency(Number(item.qty) * Number(item.rate))
                          : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Accordion */}
            <div className="sm:hidden space-y-2">
              {selectedBill.items
                ?.filter((i: any) => i?.description)
                ?.map((item: any, idx: number) => (
                  <details
                    key={idx}
                    className="border rounded-lg p-3 shadow-sm bg-white"
                  >
                    <summary className="font-medium cursor-pointer">
                      {idx + 1}. {item.description}
                    </summary>
                    <div className="mt-2 text-sm space-y-1">
                      <p>
                        <span className="font-medium">Qty:</span> {item.qty}
                      </p>
                      <p>
                        <span className="font-medium">Rate:</span>{" "}
                        {formatCurrency(item.rate)}
                      </p>
                      <p>
                        <span className="font-medium">Total:</span>{" "}
                        {formatCurrency(item.qty * item.rate)}
                      </p>
                    </div>
                  </details>
                ))}
            </div>
          </div>
        </Modal>
      )}

      {confirmDelete ? (
        <DeleteSalesBillModal
          isOpen={confirmDelete}
          footerContent={getDeleteFooter()}
          selectedBill={selectedBill}
          setConfirmDelete={setConfirmDelete}
        />
      ) : null}
    </div>
  );
}
