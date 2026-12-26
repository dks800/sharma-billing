import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { BsFillPlusCircleFill } from "react-icons/bs";
import { PAYMENT_STATUSES, ROUTES, TAX_TYPES } from "../../constants";
import { formatDate } from "../../utils/commonUtils";
import { usePurchaseBill } from "../../hooks/useInvoices";
import CustomerDropdown, { Client } from "../customer/CustomerDropdown";
import { useClients } from "../../hooks/useClients";
import { handleError } from "../../utils/errorHandler";
import { FiTrash2 } from "react-icons/fi";

type BillData = {
  paymentStatus: string;
  billNumber: string;
  billDate: string;
  totalAmount: string;
  totalGST: string;
  remarks: string;
  taxType: string;
  ewayBillNo: string;
};

const createBill = (): BillData => ({
  paymentStatus: "Pending",
  billNumber: "",
  billDate: formatDate(new Date().toISOString()),
  totalAmount: "",
  totalGST: "",
  remarks: "",
  taxType: "",
  ewayBillNo: "",
});

const AddPurchaseBillForm: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const companyId = location.state?.companyId;
  const companyName = location.state?.companyName;
  const [customers, setCustomers] = useState<Client[]>([]);
  const [loading, setLoading] = useState(false);
  const [multipleBills, setMultipleBills] = useState(false);
  const [supplier, setSupplier] = useState<Client | null>(null);
  const [bills, setBills] = useState<BillData[]>([createBill()]);

  const { addItem } = usePurchaseBill(companyId);
  const { data: allClients = [] } = useClients({ orderByField: "name" });

  useEffect(() => {
    setCustomers(
      allClients.map(({ name, taxType, gstin }) => ({
        name,
        taxType,
        gstin,
      })) as Client[],
    );
  }, [allClients]);

  const updateBill = (index: number, field: keyof BillData, value: string) => {
    setBills((previous) =>
      previous.map((bill, i) =>
        i === index ? { ...bill, [field]: value } : bill,
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplier?.name) {
      toast.error("Please select a supplier!");
      return;
    }
    if (bills.some((bill) => !bill.billNumber.trim() || !bill.totalAmount)) {
      toast.error(
        "Please enter a bill number and total amount for every bill!",
      );
      return;
    }

    try {
      setLoading(true);
      await Promise.all(
        bills.map((bill) =>
          addItem({
            ...bill,
            supplier,
            supplierName: supplier.name,
            supplierGstin: supplier.gstin || "",
            companyId,
            createdAt: new Date(),
          }),
        ),
      );
      toast.success(
        bills.length > 1
          ? "Purchase bills added successfully!"
          : "Purchase bill added successfully!",
      );
      navigate(ROUTES?.PURCHASE, { state: { companyId, companyName } });
    } catch (error) {
      console.error("Error adding purchase bill:", error);
      handleError(error, "Failed to add purchase bill(s)!");
    } finally {
      setLoading(false);
    }
  };

  const renderBillFields = (bill: BillData, index: number) => {
    const inputClass = "border p-2 rounded w-full";
    const labelClass = "block mb-1 font-medium";
    return (
      <div
        key={index}
        className={!bill.billNumber.trim() ? "bg-yellow-100 rounded-lg p-2" : ""}
      >
        {multipleBills && (
          <div className="sm:col-span-2 lg:col-span-4 flex justify-between items-center">
            <h2 className="font-semibold">Bill-{index + 1}</h2>
            {bills.length > 1 && (
              <button
                type="button"
                title="Remove"
                onClick={() =>
                  setBills((previous) => previous.filter((_, i) => i !== index))
                }
                className="text-red-500 hover:underline hover:bg-red-500 hover:text-white rounded px-1 py-1 pt-0"
              >
                <FiTrash2 className="inline" />
              </button>
            )}
          </div>
        )}
        <div
          className={`grid ${multipleBills ? "grid-cols-2 gap-2" : "grid-cols-1 sm:grid-cols-2"} lg:grid-cols-6 border rounded-lg p-3 gap-3`}
        >
          <div className={multipleBills ? "min-w-0" : ""}>
            <label className={labelClass}>
              Bill Number<span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={bill.billNumber}
              onChange={(e) => updateBill(index, "billNumber", e.target.value)}
              placeholder={multipleBills ? "Bill Number" : "Enter Bill Number"}
              className={inputClass}
              required
            />
          </div>
          <div className={multipleBills ? "min-w-0" : ""}>
            <label className={labelClass}>
              Bill Date<span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={bill.billDate}
              onChange={(e) => updateBill(index, "billDate", e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div className={multipleBills ? "min-w-0" : ""}>
            <label className={labelClass}>Payment Status</label>
            <select
              value={bill.paymentStatus}
              onChange={(e) =>
                updateBill(index, "paymentStatus", e.target.value)
              }
              className={inputClass}
            >
              {PAYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className={multipleBills ? "min-w-0" : ""}>
            <label className={labelClass}>
              Total Amount (₹)<span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              value={bill.totalAmount}
              onChange={(e) => updateBill(index, "totalAmount", e.target.value)}
              placeholder={multipleBills ? "Amount" : "Enter Total Amount"}
              className={inputClass}
              required
            />
          </div>
          <div className={multipleBills ? "min-w-0" : ""}>
            <label className={labelClass}>Total GST (₹)</label>
            <input
              type="number"
              value={bill.totalGST}
              onChange={(e) => updateBill(index, "totalGST", e.target.value)}
              placeholder={multipleBills ? "GST" : "Enter Total GST"}
              className={inputClass}
            />
          </div>
          <div className={multipleBills ? "min-w-0" : ""}>
            <label className={labelClass}>Tax Type %</label>
            <select
              value={bill.taxType}
              onChange={(e) => updateBill(index, "taxType", e.target.value)}
              className={inputClass}
            >
              {TAX_TYPES.map((tax) => (
                <option key={tax} value={tax}>
                  {tax === "NA" || tax === "18" ? tax : `${tax} + ${tax}`}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div
          className={`grid ${multipleBills ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"} mt-2 lg:grid-cols-6 border rounded-lg p-3 gap-3`}
        >
          <div
            className={multipleBills ? "min-w-0 col-span-2 lg:col-span-2" : ""}
          >
            <label className={labelClass}>Eway Bill No.</label>
            <input
              type="text"
              value={bill.ewayBillNo}
              onChange={(e) => updateBill(index, "ewayBillNo", e.target.value)}
              placeholder={
                multipleBills ? "Eway Bill No." : "Enter Eway Bill No."
              }
              className={inputClass}
            />
          </div>
          <div
            className={`${multipleBills ? "col-span-2 lg:col-span-4" : "sm:col-span-2 lg:col-span-4"} w-full`}
          >
            <label className={labelClass}>Remarks</label>
            <textarea
              value={bill.remarks}
              onChange={(e) => updateBill(index, "remarks", e.target.value)}
              rows={multipleBills ? 2 : 3}
              className={inputClass}
              placeholder="Optional notes or comments..."
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 max-w-6xl mx-auto bg-white shadow-xl rounded-xl">
      <h1 className="text-2xl font-bold mb-4">{companyName}</h1>
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label className="block mb-1 font-medium">
              Supplier Name<span className="text-red-500">*</span>
            </label>
            <CustomerDropdown
              customers={customers}
              value={supplier}
              onChange={setSupplier}
            />
          </div>
          <button
            type="button"
            className="bg-blue-500 hover:bg-blue-800 text-white px-3 py-2 rounded"
            onClick={() => navigate(ROUTES?.CUSTOMERS)}
          >
            <span className="flex flex-row items-center gap-1">
              <BsFillPlusCircleFill /> Customer
            </span>
          </button>
        </div>
        <label className="sm:col-span-2 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={multipleBills}
            onChange={(e) => {
              const enabled = e.target.checked;
              setMultipleBills(enabled);
              if (!enabled) {
                setBills((previous) => [previous[0] || createBill()]);
              }
            }}
            className="h-4 w-4"
          />
          <span className="font-medium">
            Add multiple purchase bills for this supplier
          </span>
        </label>
        <div className="sm:col-span-2 space-y-4">
          {bills.map(renderBillFields)}
        </div>
        {multipleBills && (
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() =>
                setBills((previous) => [...previous, createBill()])
              }
              className="flex items-center gap-2 text-blue-700 hover:text-blue-900 font-medium"
            >
              <BsFillPlusCircleFill /> Add more bills
            </button>
          </div>
        )}
        <div className="flex justify-end gap-3 sm:col-span-2 mt-4">
          <button
            type="button"
            className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
            onClick={() => navigate(-1)}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
          >
            {loading
              ? "Saving..."
              : bills.length > 1
                ? `Save ${bills.length} Bills`
                : "Save Bill"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddPurchaseBillForm;
