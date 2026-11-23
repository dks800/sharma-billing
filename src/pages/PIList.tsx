import { useState, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useProformas } from "../hooks/useProformas";
import Loader from "../components/Loader";
import {
  FiCopy,
  FiEdit,
  FiPrinter,
  FiTrash2,
} from "react-icons/fi";
import { formatCurrency, formatDate } from "../utils/commonUtils";
import Modal from "../components/common/Modal";
import DeleteSalesBillModal from "../components/invoices/DeleteSalesBillModal";
import { ROUTES } from "../constants";
import { PDFDownloadLink } from "@react-pdf/renderer";
import { toast } from "react-toastify";
import { BsFillPlusCircleFill } from "react-icons/bs";
import EmptyState from "../components/common/EmptyState";
import { useCompanyById } from "../hooks/useCompanyById";
import { useClientById } from "../hooks/useClientById";
import SinglePIPDF from "../components/proformas/SinglePIPDF";

export default function PIList() {
  const navigate = useNavigate();
  const location = useLocation();
  const companyId = location.state?.companyId;
  const companyName = location.state?.companyName;

  useEffect(() => {
    if (!companyId || !companyName) {
      navigate(ROUTES?.SELECTCOMPANYPI);
    }
  }, [companyId, companyName, navigate]);

  const [search, setSearch] = useState("");
  const [orderByField, setOrderByField] = useState("piNumber");
  const [orderDirection, setOrderDirection] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 100;

  const {
    data: piList = [],
    loading,
    error,
    deleteItem,
  } = useProformas(companyId || "", {
    orderByField,
    orderDirection,
  });

  const [selectedPI, setSelectedPI] = useState<any | null>(null);
  const [printGst, setPrintGst] = useState(true);
  const [printPI, setPrintPI] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { company } = useCompanyById(companyId || "");
  const { client } = useClientById(selectedPI?.customerGSTIN || "");

  const filteredPIs = useMemo(() => {
    if (!piList?.length) return [];

    return piList.filter((pi: any) =>
      [
        pi.piNumber,
        pi.customerName,
        pi.customerPhone,
        pi.totalAmount?.toString(),
        pi.title,
        pi.items?.map((item: any) => item.description).join(" "),
      ]
        .filter(Boolean)
        .some((field) =>
          String(field).toLowerCase().includes(search.toLowerCase()),
        ),
    );
  }, [piList, search]);

  useEffect(() => {
    if (showDetailsModal && selectedPI) {
      setPrintPI(structuredClone(selectedPI));
    } else {
      setPrintPI(null);
    }
  }, [showDetailsModal, selectedPI]);

  const handleSortChange = (field: string) => {
    if (orderByField === field) {
      setOrderDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setOrderByField(field);
      setOrderDirection("asc");
    }
  };

  const paginatedPIs = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredPIs.slice(start, start + rowsPerPage);
  }, [filteredPIs, currentPage]);

  const totalPages = Math.max(1, Math.ceil(filteredPIs.length / rowsPerPage));

  const getTaxType = () => {
    if (selectedPI?.taxType === "NA") return "(NA)";
    if (selectedPI?.taxType !== "18") {
      return `(${selectedPI?.taxType} + ${selectedPI?.taxType})%`;
    }
    return `(${selectedPI?.taxType})%`;
  };

  const handleConfirmDelete = async () => {
    if (!selectedPI?.id) return;

    setIsDeleting(true);
    const id = selectedPI.id;

    setShowDetailsModal(false);
    setSelectedPI(null);

    await new Promise((resolve) => setTimeout(resolve, 0));
    await deleteItem(id);

    setConfirmDelete(false);
    setIsDeleting(false);
  };

  const getDeleteFooter = () => (
    <div className="grid grid-cols-2 sm:flex justify-center gap-3 mt-4">
      <button
        className="w-full sm:w-auto px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100"
        onClick={() => {
          setConfirmDelete(false);
          if (selectedPI) setShowDetailsModal(true);
        }}
      >
        Close
      </button>
      <button
        className="w-full sm:w-auto px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50"
        onClick={handleConfirmDelete}
        disabled={!selectedPI?.piNumber || isDeleting}
      >
        Confirm Delete
      </button>
    </div>
  );

  const preparePIForPrint = (pi: any, maxRows = 10) => {
    if (!pi) return null;

    const items = [...(pi.items || [])];
    const emptyRows = Math.max(0, maxRows - items.length);

    for (let i = 0; i < emptyRows; i++) {
      items.push({
        description: "",
        hsnCode: "",
        qty: "",
        rate: "",
        unit: "",
      });
    }

    return { ...pi, items };
  };

  const preparedPrintData = useMemo(() => {
    if (!printPI || !company || !client) return null;

    return {
      billData: preparePIForPrint(
        printPI,
        printPI?.items?.length > 10 ? 23 : 10,
      ),
      selectedCompany: company,
      selectedClient: client,
    };
  }, [printPI, company, client]);

  const renderSinglePIPDF = () => {
    if (!printPI?.piNumber || !preparedPrintData) return null;

    return (
      <PDFDownloadLink
        document={
          <SinglePIPDF data={preparedPrintData} calculateGst={printGst} />
        }
        fileName={`PI-${printPI.piNumber}-${printPI.customerName}-${printPI.title || ""}.pdf`}
        className="flex gap-2 items-center px-4 py-2 rounded border border-green-500 text-green-600 hover:bg-green-50"
        onClick={(event) => {
          event.stopPropagation();
          toast.success("PDF download started!");
        }}
      >
        {({ loading: pdfLoading }) => (
          <>
            <FiPrinter className="text-sm" />
            {pdfLoading ? "Loading..." : "Print"}
          </>
        )}
      </PDFDownloadLink>
    );
  };

  return (
    <div className="p-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
        <h1 className="text-xl font-bold">Proforma Invoices - {companyName}</h1>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <div className="flex gap-2 w-full sm:w-auto justify-between">
            <button
              className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 flex items-center gap-2"
              onClick={() =>
                navigate(ROUTES.ADDPI, {
                  state: { companyId, companyName },
                })
              }
            >
              <BsFillPlusCircleFill />Add New PI
            </button>
          </div>

          <input
            type="text"
            placeholder="Search PI, customer, amount, items..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            className="border rounded p-2 w-full sm:w-64"
          />
        </div>
      </div>

      {loading ? (
        <Loader />
      ) : error ? (
        <p className="text-red-500">Error: {error.message}</p>
      ) : filteredPIs.length === 0 ? (
        <EmptyState
          title="No proforma invoices found"
          ctaLabel="Add New PI"
          onCta={() =>
            navigate(ROUTES.ADDPI, { state: { companyId, companyName } })
          }
        />
      ) : (
        <>
          <div className="hidden sm:block overflow-x-auto bg-white rounded shadow">
            <table className="min-w-full border">
              <thead className="bg-gray-100">
                <tr>
                  {[
                    { label: "PI No.", field: "piNumber" },
                    { label: "Date", field: "piDate" },
                    { label: "Customer", field: "customerName" },
                    { label: "Title", field: "title" },
                    { label: "Amount", field: "totalAmount" },
                  ].map((column) => (
                    <th
                      key={column.field}
                      onClick={() => handleSortChange(column.field)}
                      className="px-4 py-2 text-left cursor-pointer"
                    >
                      {column.label}{" "}
                      {orderByField === column.field &&
                        (orderDirection === "asc" ? "▲" : "▼")}
                    </th>
                  ))}
                  <th className="px-4 py-2">Actions</th>
                </tr>
              </thead>

              <tbody>
                {paginatedPIs.map((pi: any) => (
                  <tr
                    key={pi.id}
                    className="border-t hover:bg-gray-50 cursor-pointer"
                    onClick={() => {
                      setShowDetailsModal(true);
                      setPrintGst(true);
                      setSelectedPI(pi);
                    }}
                  >
                    <td className="px-4 py-1 w-[80px] text-sm">
                      {pi.piNumber}
                    </td>
                    <td className="px-2 py-1 w-[120px] text-sm">
                      {formatDate(pi.piDate)}
                    </td>
                    <td className="px-2 py-1 max-w-[150px] truncate text-sm">
                      {pi.customerName}
                    </td>
                    <td className="px-2 py-1 text-sm">{pi.title}</td>
                    <td className="px-2 py-1 text-sm">
                      {formatCurrency(pi.totalAmount)}
                    </td>
                    <td className="px-2 py-1 text-sm">
                      <button
                        title="Edit"
                        className="text-blue-500 hover:bg-blue-500 hover:text-white rounded px-1 py-1"
                        onClick={(event) => {
                          event.stopPropagation();
                          navigate(ROUTES.EDITPI, {
                            state: { pi, companyId, companyName },
                          });
                        }}
                      >
                        <FiEdit className="inline" />
                      </button>
                      <button
                        title="Delete"
                        className="text-red-500 hover:bg-red-500 hover:text-white rounded px-1 py-1"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedPI(pi);
                          setShowDetailsModal(false);
                          setConfirmDelete(true);
                        }}
                      >
                        <FiTrash2 className="inline" />
                      </button>
                      <button
                        title="Copy"
                        className="text-amber-500 hover:bg-amber-500 hover:text-white rounded px-1 py-1"
                        onClick={(event) => {
                          event.stopPropagation();
                          navigate(ROUTES.ADDPI, {
                            state: { copyFrom: pi, companyId, companyName },
                          });
                        }}
                      >
                        <FiCopy className="inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden space-y-3">
            {paginatedPIs.map((pi: any) => (
              <div
                key={pi.id}
                className="bg-white rounded shadow p-3 cursor-pointer"
                onClick={() => {
                  setShowDetailsModal(true);
                  setSelectedPI(pi);
                }}
              >
                <div className="flex justify-between text-sm font-semibold">
                  <span>PI #{pi.piNumber}</span>
                  <span>{formatDate(pi.piDate)}</span>
                </div>
                <p className="mt-1 text-gray-700">{pi.title}</p>
                <div className="flex items-center justify-between gap-2">
                  <span>{pi.customerName}</span>
                  <span className="font-bold">
                    {formatCurrency(pi.totalAmount)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center items-center gap-2 mt-4">
            <button
              className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((page) => page - 1)}
            >
              Prev
            </button>
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <button
              className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((page) => page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}

      {!isDeleting && showDetailsModal && selectedPI && (
        <Modal
          title={`PI #${selectedPI.piNumber} - ${companyName}`}
          type="info"
          isOpen={showDetailsModal}
          onClose={() => {
            setSelectedPI(null);
            setConfirmDelete(false);
            setShowDetailsModal(false);
          }}
          footer={
            <div className="flex justify-between w-full flex-wrap gap-2">
              <div className="flex gap-2 flex-wrap">
                <button
                  className="px-4 py-2 rounded border border-blue-500 text-blue-600 hover:bg-blue-50"
                  onClick={() => {
                    navigate(ROUTES.EDITPI, {
                      state: { pi: selectedPI, companyId, companyName },
                    });
                    setSelectedPI(null);
                    setShowDetailsModal(false);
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

                {selectedPI?.id && (
                  <div className="flex items-center gap-4 flex-wrap">
                    {renderSinglePIPDF()}
                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <span className="text-sm font-medium text-gray-700">
                        Print GST
                      </span>
                      <input
                        type="checkbox"
                        checked={printGst}
                        onChange={() => setPrintGst((value) => !value)}
                      />
                    </label>
                  </div>
                )}
              </div>
              <button
                className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 text-gray-700"
                onClick={() => {
                  setSelectedPI(null);
                  setShowDetailsModal(false);
                  setConfirmDelete(false);
                }}
              >
                Close
              </button>
            </div>
          }
        >
          <p className="mb-2 p-1 bg-green-100 text-center">
            <span className="font-medium">Title:</span> {selectedPI.title}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <p>
              <span className="font-medium">Date:</span>{" "}
              {formatDate(selectedPI.piDate)}
            </p>
            <p>
              <span className="font-medium">Customer:</span>{" "}
              {selectedPI.customerName}
            </p>
            <p>
              <span className="font-medium">GSTIN:</span>{" "}
              {selectedPI.customerGSTIN || "-"}
            </p>
            <p>
              <span className="font-medium">Currency:</span>{" "}
              {selectedPI.currency}
            </p>
            <p className="sm:col-span-2">
              <span className="font-medium">Internal Comments:</span>{" "}
              {selectedPI.internalComments || "-"}
            </p>
            <p className="sm:col-span-2">
              <span className="font-medium">External Comments:</span>{" "}
              {selectedPI.externalComments || "-"}
            </p>

            <div className="sm:col-span-2 bg-gray-50 rounded-lg mt-2 p-3 shadow-sm">
              <h3 className="text-base font-semibold mb-2">PI Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="font-medium">Sub Total:</span>
                  <span>{formatCurrency(selectedPI.totalBeforeTax)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">Tax {getTaxType()}:</span>
                  <span>{formatCurrency(selectedPI.totalGST)}</span>
                </div>
                {selectedPI.roundUp ? (
                  <div className="flex justify-between">
                    <span className="font-medium">Round Up:</span>
                    <span>{formatCurrency(selectedPI.roundUp)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t py-2 bg-green-50 rounded text-green-800 font-semibold">
                  <span>Grand Total:</span>
                  <span>
                    {formatCurrency(selectedPI.totalAmount)} (
                    {selectedPI.currency})
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <h3 className="text-base font-semibold mb-2">Items</h3>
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
                  {selectedPI.items?.map((item: any, index: number) => (
                    <tr key={index}>
                      <td className="border px-3 py-2">
                        {item.qty && item.rate ? index + 1 : ""}
                      </td>
                      <td className="border px-3 py-2">{item.description}</td>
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

            <div className="sm:hidden space-y-2">
              {selectedPI.items
                ?.filter((item: any) => item.description)
                .map((item: any, index: number) => (
                  <details
                    key={index}
                    className="border rounded-lg p-3 shadow-sm bg-white"
                  >
                    <summary className="font-medium cursor-pointer">
                      {index + 1}. {item.description}
                    </summary>
                    <div className="mt-2 text-sm space-y-1">
                      <p>Qty: {item.qty}</p>
                      <p>Rate: {formatCurrency(item.rate)}</p>
                      <p>Total: {formatCurrency(item.qty * item.rate)}</p>
                    </div>
                  </details>
                ))}
            </div>
          </div>
        </Modal>
      )}

      {confirmDelete && (
        <DeleteSalesBillModal
          isOpen={confirmDelete}
          footerContent={getDeleteFooter()}
          selectedBill={
            selectedPI
              ? {
                  billNumber: selectedPI.piNumber,
                  billDate: selectedPI.piDate,
                  customerName: selectedPI.customerName,
                  totalAmount: selectedPI.totalAmount,
                  title: selectedPI.title,
                }
              : null
          }
          setConfirmDelete={setConfirmDelete}
        />
      )}
    </div>
  );
}
