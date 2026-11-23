import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { BsFillPlusCircleFill } from "react-icons/bs";
import { FiTrash2 } from "react-icons/fi";
import {
  COLLECTIONS,
  ROUTES,
  TAX_TYPES,
  globalCurrencies,
} from "../../constants";
import { useClients } from "../../hooks/useClients";
import { useChallans } from "../../hooks/useInvoices";
import {
  getFinancialYear,
  getNextChallanNumber,
} from "../../utils/billingHelper";
import { formatCurrency, numberToWords } from "../../utils/commonUtils";
import CustomerDropdown, { Client } from "../customer/CustomerDropdown";
import { calculateBillTotals } from "../invoices/salesBillUtils";
import { useFirestoreCollection } from "../../hooks/useFirestoreCollection";
import ProductDescriptionInput, {
  ProductMasterItem,
} from "../invoices/ProductDescriptionInput";

type Item = {
  description: string;
  hsnCode: string;
  qty: number;
  unit: string;
  rate: number;
};
const emptyItem = (): Item => ({
  description: "",
  hsnCode: "8464",
  qty: 1,
  unit: "pcs",
  rate: 0,
});

export default function ChallanForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const companyId = location.state?.companyId || "";
  const companyName = location.state?.companyName || "";
  const challan = location.state?.challan;
  const isEdit = Boolean(challan?.id);
  const {
    addItem,
    updateItem,
    data: existingChallans = [],
  } = useChallans(companyId);
  const { data: clients = [] } = useClients({ orderByField: "name" });
  const { data: products = [] } = useFirestoreCollection(COLLECTIONS.PRODUCTS, {
    orderByField: "name",
  });
  const [saving, setSaving] = useState(false);
  const [numberLoading, setNumberLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Client | null>(null);
  const [form, setForm] = useState({
    challanNumber: "",
    challanDate: new Date().toISOString().substring(0, 10),
    poNumber: "",
    poDate: "",
    currency: "INR",
    taxType: "0",
    dispatchBy: "",
    locationFrom: "Vijapur, Gujarat",
    locationTo: "",
    ewayBillNo: "",
    ewayBillDateTime: "",
    internalComments: "",
    externalComments: "",
    items: [emptyItem()],
  });

  useEffect(() => {
    if (!companyId || !companyName) {
      navigate(ROUTES.SELECTCOMPANYCHALLANS, { replace: true });
      return;
    }
    if (isEdit) {
      setForm({
        ...form,
        ...challan,
        challanDate: challan.challanDate?.substring(0, 10),
        items: challan.items?.length ? challan.items : [emptyItem()],
      });
      setSelectedCustomer(
        clients.find(
          (client: Client) => client.gstin === challan.customerGSTIN,
        ) || null,
      );
      return;
    }
    setNumberLoading(true);
    getNextChallanNumber(companyId)
      .then((number) => setForm((prev) => ({ ...prev, challanNumber: number })))
      .catch(() => toast.error("Unable to generate challan number."))
      .finally(() => setNumberLoading(false));
  }, [challan, clients, companyId, companyName, isEdit, navigate]);

  const setField = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));
  const setItem = (index: number, field: keyof Item, value: string) =>
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]:
                field === "qty" || field === "rate" ? Number(value) : value,
            }
          : item,
      ),
    }));
  const selectProduct = (index: number, product: ProductMasterItem) =>
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              description: product.name,
              rate: Number(product.price) || 0,
            }
          : item,
      ),
    }));
  const totals = calculateBillTotals(form.items, form.taxType);
  const gstLabel =
    form.taxType === "NA"
      ? "(NA)"
      : form.taxType === "18"
        ? "18%"
        : `(${form.taxType} + ${form.taxType})%`;

  const save = async () => {
    if (!selectedCustomer?.gstin)
      return toast.error("Please select a customer.");
    if (!form.challanNumber) return toast.error("Challan number is required.");
    if (!form.items.some((item) => item.description.trim()))
      return toast.error("Add at least one item.");
    if (
      form.items.some(
        (item) => item.description.trim() && (item.qty <= 0 || item.rate < 0),
      )
    )
      return toast.error("Enter valid quantity and rate.");
    if (
      !isEdit &&
      existingChallans.some(
        (item: any) =>
          item.challanNumber === form.challanNumber &&
          item.financialYear === getFinancialYear(new Date(form.challanDate)),
      )
    )
      return toast.error(
        "Challan number already exists for this financial year.",
      );
    setSaving(true);
    const payload = {
      ...form,
      companyId,
      companyName,
      financialYear: getFinancialYear(new Date(form.challanDate)),
      customerGSTIN: selectedCustomer.gstin,
      customerName: selectedCustomer.name,
      items: form.items.filter((item) => item.description.trim()),
      totalBeforeTax: totals.totalBeforeTax,
      totalGST: totals.totalGST,
      roundUp: totals.roundUp,
      totalAmount: totals.totalAmount,
      updatedAt: new Date(),
      ...(isEdit ? {} : { createdAt: new Date() }),
    };
    try {
      if (isEdit) await updateItem(challan.id, payload);
      else await addItem(payload);
      toast.success(
        isEdit ? "Delivery challan updated." : "Delivery challan created.",
      );
      navigate(ROUTES.CHALLANS, { state: { companyId, companyName } });
    } catch {
      toast.error("Unable to save delivery challan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto bg-white shadow-xl rounded-xl">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold">
          {isEdit ? "Edit" : "New"} Delivery Challan #
          {form.challanNumber || "..."}
        </h1>
        <button
          className="text-blue-600 underline"
          onClick={() =>
            navigate(ROUTES.CHALLANS, { state: { companyId, companyName } })
          }
        >
          Back to Challans
        </button>
      </div>
            <div className="mb-4 flex flex-col sm:flex-row gap-2 items-center">
        <div className="flex-1 w-full">
          <div className="flex items-center gap-2">
            <label className="block font-medium mb-1">Customer</label>
            {selectedCustomer?.name ? (
              <span className="text-sm text-gray-600">
                - {selectedCustomer.name} - {selectedCustomer.gstin}
              </span>
            ) : null}
          </div>
          <CustomerDropdown
            customers={clients}
            value={selectedCustomer}
            onChange={(customer) => {
              setSelectedCustomer(customer);
              setForm((prev) => ({
                ...prev,
                taxType: customer.taxType || "NA",
                locationTo: customer.city || prev.locationTo,
              }));
            }}
          />
        </div>
        <button
          className="bg-green-500 text-white px-3 py-2 rounded sm:mt-4"
          onClick={() => navigate(ROUTES.CUSTOMERS)}
        >
          <span className="flex items-center gap-1">
            <BsFillPlusCircleFill /> Customer
          </span>
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
        <div>
          <label className="block font-medium mb-1">Challan Number</label>
          <input
            value={form.challanNumber}
            onChange={(event) => setField("challanNumber", event.target.value)}
            placeholder={numberLoading ? "Loading..." : "Challan number"}
            className="w-full border rounded p-2"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Challan Date</label>
          <input
            type="date"
            value={form.challanDate}
            onChange={(event) => setField("challanDate", event.target.value)}
            className="w-full border rounded p-2"
          />
        </div>
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="block font-medium mb-1">Tax Type %</label>
            <select
              value={form.taxType}
              onChange={(event) => setField("taxType", event.target.value)}
              className="w-full border rounded p-2"
            >
              {TAX_TYPES.map((tax) => (
                <option key={tax} value={tax}>
                  {tax === "NA" || tax === "18" ? tax : `${tax} + ${tax}`}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="block font-medium mb-1">Currency</label>
            <select
              value={form.currency}
              onChange={(event) => setField("currency", event.target.value)}
              className="w-full border rounded p-2"
            >
              {globalCurrencies.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block font-medium mb-1">PO Number</label>
          <input
            value={form.poNumber}
            onChange={(event) => setField("poNumber", event.target.value)}
            className="w-full border rounded p-2"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">PO Date</label>
          <input
            type="date"
            value={form.poDate}
            onChange={(event) => setField("poDate", event.target.value)}
            className="w-full border rounded p-2"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Dispatch By</label>
          <input
            value={form.dispatchBy}
            onChange={(event) => setField("dispatchBy", event.target.value)}
            className="w-full border rounded p-2"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">From Location</label>
          <input
            value={form.locationFrom}
            onChange={(event) => setField("locationFrom", event.target.value)}
            className="w-full border rounded p-2"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">To Location</label>
          <input
            value={form.locationTo}
            onChange={(event) => setField("locationTo", event.target.value)}
            className="w-full border rounded p-2"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Eway Bill No.</label>
          <input
            value={form.ewayBillNo}
            onChange={(event) => setField("ewayBillNo", event.target.value)}
            className="w-full border rounded p-2"
          />
        </div>
      </div>
      <div className="mb-4">
        <div className="hidden sm:block">
          <table className="min-w-full border">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-2 py-1 border w-[70px]">Sr No</th>
                <th className="px-2 py-1 border">Description</th>
                <th className="px-2 py-1 border w-[110px]">HSN Code</th>
                <th className="px-2 py-1 border w-[80px]">Qty</th>
                <th className="px-2 py-1 border w-[80px]">Unit</th>
                <th className="px-2 py-1 border w-[150px]">Rate</th>
                <th className="px-2 py-1 border w-[150px]">Amount</th>
                <th className="px-2 py-1 border w-[50px]"></th>
              </tr>
            </thead>
            <tbody>
              {form.items.map((item, index) => (
                <tr key={index}>
                  <td className="px-2 py-1 border text-center">{index + 1}</td>
                  <td className="px-2 py-1 border">
                    <ProductDescriptionInput
                      value={item.description}
                      products={products as ProductMasterItem[]}
                      placeholder="Enter description"
                      onChange={(value) => setItem(index, "description", value)}
                      onSelect={(product) => selectProduct(index, product)}
                      className="w-full border rounded p-1"
                    />
                  </td>
                  <td className="px-2 py-1 border">
                    <input
                      value={item.hsnCode}
                      onChange={(event) =>
                        setItem(index, "hsnCode", event.target.value)
                      }
                      className="w-full border rounded p-1"
                    />
                  </td>
                  <td className="px-2 py-1 border">
                    <input
                      type="number"
                      value={item.qty}
                      onChange={(event) =>
                        setItem(index, "qty", event.target.value)
                      }
                      className="w-full border rounded p-1"
                    />
                  </td>
                  <td className="px-2 py-1 border">
                    <input
                      value={item.unit}
                      onChange={(event) =>
                        setItem(index, "unit", event.target.value)
                      }
                      className="w-full border rounded p-1"
                    />
                  </td>
                  <td className="px-2 py-1 border">
                    <input
                      type="number"
                      value={item.rate}
                      onChange={(event) =>
                        setItem(index, "rate", event.target.value)
                      }
                      className="w-full border rounded p-1"
                    />
                  </td>
                  <td className="px-2 py-1 border text-right">
                    {formatCurrency(item.qty * item.rate)}
                  </td>
                  <td className="px-2 py-1 border text-center">
                    {index > 0 ? (
                      <button
                        type="button"
                        className="text-red-600"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            items: prev.items.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          }))
                        }
                      >
                        <FiTrash2 />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="sm:hidden space-y-3">
          {form.items.map((item, index) => (
            <div key={index} className="border rounded p-3 space-y-2">
              <div className="flex justify-between">
                <b>Item {index + 1}</b>
                {index > 0 ? (
                  <button
                    type="button"
                    className="text-red-600"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        items: prev.items.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      }))
                    }
                  >
                    <FiTrash2 />
                  </button>
                ) : null}
              </div>
              <ProductDescriptionInput
                placeholder="Description"
                value={item.description}
                products={products as ProductMasterItem[]}
                onChange={(value) => setItem(index, "description", value)}
                onSelect={(product) => selectProduct(index, product)}
                className="w-full border rounded p-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="HSN Code"
                  value={item.hsnCode}
                  onChange={(event) =>
                    setItem(index, "hsnCode", event.target.value)
                  }
                  className="border rounded p-2"
                />
                <input
                  type="number"
                  placeholder="Qty"
                  value={item.qty}
                  onChange={(event) =>
                    setItem(index, "qty", event.target.value)
                  }
                  className="border rounded p-2"
                />
                <input
                  placeholder="Unit"
                  value={item.unit}
                  onChange={(event) =>
                    setItem(index, "unit", event.target.value)
                  }
                  className="border rounded p-2"
                />
                <input
                  type="number"
                  placeholder="Rate"
                  value={item.rate}
                  onChange={(event) =>
                    setItem(index, "rate", event.target.value)
                  }
                  className="border rounded p-2"
                />
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setForm((prev) => ({
              ...prev,
              items: [...prev.items, emptyItem()],
            }))
          }
          className="mt-3 bg-blue-500 text-white px-3 py-1 rounded"
        >
          <span className="flex items-center gap-1">
            <BsFillPlusCircleFill /> Item
          </span>
        </button>
      </div>
      <div className="bg-gray-50 p-3 rounded mb-4 text-right flex flex-col sm:flex-row gap-3 justify-between">
        <div className="w-full sm:w-1/2 flex gap-2">
          <textarea
            value={form.internalComments}
            onChange={(event) =>
              setField("internalComments", event.target.value)
            }
            placeholder="Internal Comments (optional)"
            rows={4}
            className="w-full border rounded p-2"
          />
          <textarea
            value={form.externalComments}
            onChange={(event) =>
              setField("externalComments", event.target.value)
            }
            placeholder="External Comments (optional)"
            rows={4}
            className="w-full border rounded p-2"
          />
        </div>
        <div>
          <p>Subtotal: {formatCurrency(totals.totalBeforeTax)}</p>
          <p>
            GST {gstLabel}: {formatCurrency(totals.totalGST)}
          </p>
          <p>Round Up: {formatCurrency(totals.roundUp)}</p>
          <p className="font-bold">
            Total: {formatCurrency(totals.totalAmount)}
          </p>
        </div>
      </div>
      <p className="mb-4 font-semibold text-right">
        (In words):{" "}
        {numberToWords(Math.round(totals.totalAmount), form.currency)}
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-end">
        <button
          className="bg-gray-400 text-white px-4 py-2 rounded"
          onClick={() =>
            navigate(ROUTES.CHALLANS, { state: { companyId, companyName } })
          }
        >
          Cancel
        </button>
        <button
          disabled={saving}
          className="bg-green-600 text-white px-4 py-2 rounded"
          onClick={save}
        >
          {saving ? "Saving..." : isEdit ? "Update Challan" : "Save Challan"}
        </button>
      </div>
    </div>
  );
}
