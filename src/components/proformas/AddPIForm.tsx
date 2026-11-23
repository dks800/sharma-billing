import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { useProformas } from "../../hooks/useProformas";
import { useClients } from "../../hooks/useClients";
import Loader from "../Loader";
import {
  COLLECTIONS,
  ROUTES,
  TAX_TYPES,
  globalCurrencies,
} from "../../constants";
import { getFinancialYear } from "../../utils/billingHelper";
import { getNextPINumber } from "../../utils/billingHelper";
import { auth } from "../../firebase";
import { formatCurrency, numberToWords } from "../../utils/commonUtils";
import CustomerDropdown, { Client } from "../customer/CustomerDropdown";
import { BsFillPlusCircleFill } from "react-icons/bs";
import { FiTrash2 } from "react-icons/fi";
import { calculateBillTotals } from "../invoices/salesBillUtils";
import { useFirestoreCollection } from "../../hooks/useFirestoreCollection";
import ProductDescriptionInput, {
  ProductMasterItem,
} from "../invoices/ProductDescriptionInput";

interface PIItem {
  description: string;
  hsnCode: string;
  qty: number | string;
  unit: string;
  rate: number | string;
}

const createEmptyItem = (): PIItem => ({
  description: "",
  hsnCode: "8464",
  qty: 1,
  unit: "pcs",
  rate: 0,
});

export default function AddPIForm() {
  const navigate = useNavigate();
  const location = useLocation();

  const companyId = location.state?.companyId;
  const companyName = location.state?.companyName;
  const copyFrom = location.state?.copyFrom;

  const { addItem } = useProformas(companyId || "");
  const { data: clients = [] } = useClients();
  const { data: products = [] } = useFirestoreCollection(COLLECTIONS.PRODUCTS, {
    orderByField: "name",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [piNumber, setPiNumber] = useState("1");
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  const [formData, setFormData] = useState<any>({
    piDate: new Date().toISOString().split("T")[0],
    currency: "INR",
    taxType: "0",
    items: [createEmptyItem()],
  });

  useEffect(() => {
    if (!companyId || !companyName) {
      navigate(ROUTES.SELECTCOMPANYPI, { replace: true });
      return;
    }

    let cancelled = false;

    const initialize = async () => {
      try {
        const nextNumber = await getNextPINumber(companyId);

        if (cancelled) return;

        setPiNumber(nextNumber);

        if (copyFrom) {
          const copiedCustomer = clients.find(
            (client) => client.gstin === copyFrom.customerGSTIN,
          );
          setSelectedClient(copiedCustomer || null);
          setFormData({
            ...copyFrom,
            piDate: new Date().toISOString().split("T")[0],
            items: copyFrom.items?.length
              ? copyFrom.items.map((item: PIItem) => ({ ...item }))
              : [createEmptyItem()],
          });
        }
      } catch {
        toast.error("Unable to generate PI number.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [companyId, companyName, copyFrom, clients, navigate]);

  const updateField = (field: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  const updateItem = (index: number, field: keyof PIItem, value: any) => {
    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.map((item: PIItem, itemIndex: number) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const selectProduct = (index: number, product: ProductMasterItem) => {
    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.map((item: PIItem, itemIndex: number) =>
        itemIndex === index
          ? { ...item, description: product.name, rate: Number(product.price) || 0 }
          : item,
      ),
    }));
  };

  const addRow = () => {
    updateField("items", [...formData.items, createEmptyItem()]);
  };

  const removeRow = (index: number) => {
    if (formData.items.length === 1) {
      toast.warning("At least one item is required.");
      return;
    }

    updateField(
      "items",
      formData?.items?.filter(
        (_: PIItem, itemIndex: number) => itemIndex !== index,
      ),
    );
  };

  const totals = calculateBillTotals(formData.items, formData.taxType);
  const getGstPercent = () => {
    if (!formData.taxType || formData.taxType === "NA") return "(NA)";
    if (formData.taxType !== "18") {
      return `(${formData.taxType} + ${formData.taxType})%`;
    }
    return `${formData.taxType}%`;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedClient?.gstin) {
      toast.error("Please select a customer.");
      return;
    }

    if (!formData.items.some((item: PIItem) => item.description.trim())) {
      toast.error("Please add at least one item.");
      return;
    }

    if (
      formData.items.some(
        (item: PIItem) =>
          item.description.trim() &&
          (Number(item.qty) <= 0 || Number(item.rate) < 0),
      )
    ) {
      toast.error("Enter valid quantity and rate for all items.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        companyId,
        companyName,
        piNumber,
        piDate: formData.piDate,
        financialYear: getFinancialYear(),
        currency: formData.currency,
        taxType: formData.taxType,
        customerGSTIN: selectedClient.gstin,
        customerName: selectedClient.name,
        customerPhone: selectedClient.phone || "",
        customerAddress: selectedClient.address || "",
        items: formData?.items?.filter((item: PIItem) =>
          item.description.trim(),
        ),
        totalBeforeTax: totals.totalBeforeTax,
        totalGST: totals.totalGST,
        roundUp: totals.roundUp,
        totalAmount: totals.totalAmount,
        createdAt: new Date(),
        createdBy: auth.currentUser?.uid || "",
      };

      await addItem(payload);
      toast.success("Proforma invoice created successfully.");
      navigate(ROUTES.PI, { state: { companyId, companyName } });
    } catch {
      toast.error("Failed to create proforma invoice.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="p-6 max-w-6xl mx-auto bg-white shadow-xl rounded-xl">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl font-bold">
          New Proforma Invoice #{piNumber}{" "}
          <span className="text-sm">{`${companyName}`}</span>
        </h1>
        <button
          type="button"
          onClick={() =>
            navigate(ROUTES.PI, { state: { companyId, companyName } })
          }
          className="px-4 py-2 border rounded hover:bg-blue-50 bg-blue-100"
        >
          Back
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block font-medium mb-1">PI Number</label>
            <input
              value={piNumber}
              readOnly
              className="w-full border rounded p-2 bg-gray-100"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">PI Date</label>
            <input
              type="date"
              required
              value={formData.piDate}
              onChange={(event) => updateField("piDate", event.target.value)}
              className="w-full border rounded p-2"
            />
          </div>
          <div className="flex w-full gap-2">
            <div className="flex-1">
              <label className="block font-medium mb-1">Tax Type %</label>
              <select
                value={formData.taxType}
                onChange={(event) => updateField("taxType", event.target.value)}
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
                value={formData.currency}
                onChange={(event) => updateField("currency", event.target.value)}
                className="w-full border rounded p-2"
              >
                {globalCurrencies.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} - {currency.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Customer */}
        <div className="mb-4 flex flex-col sm:flex-row gap-2 items-center">
          <div className="flex-1 w-full">
            <div className="flex items-center gap-2">
              <label className="block font-medium mb-1">Customer</label>
              {selectedClient?.name ? (
                <div className="text-sm text-gray-600 mb-1">
                  <span className="font-semibold">- {selectedClient.name} - </span>
                  {selectedClient.gstin ? (
                    <span className="ml-2 text-gray-500">{selectedClient.gstin}</span>
                  ) : null}
                </div>
              ) : null}
            </div>
            <CustomerDropdown
              customers={clients}
              value={selectedClient}
              onChange={(c) => {
                setSelectedClient(c);
                setFormData((prev: any) => ({
                  ...prev,
                  taxType: c.taxType || "NA",
                }));
              }}
            />
          </div>
          <button
            type="button"
            className="bg-green-500 text-white px-3 py-2 rounded sm:mt-4"
            onClick={() => navigate(ROUTES.CUSTOMERS)}
          >
            <span className="flex flex-row items-center gap-1">
              <BsFillPlusCircleFill /> Customer
            </span>
          </button>
        </div>

        <div>
          <h2 className="font-semibold mb-3">Items</h2>

          <div className="hidden md:block">
            <table className="w-full border">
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
                {formData.items.map((item: PIItem, index: number) => (
                  <tr key={index}>
                    <td className="p-2 border">{index + 1}</td>
                    <td className="p-2 border">
                      <ProductDescriptionInput
                        placeholder="Enter description"
                        value={item.description}
                        products={products as ProductMasterItem[]}
                        onChange={(value) => updateItem(index, "description", value)}
                        onSelect={(product) => selectProduct(index, product)}
                        className="w-full border rounded p-1"
                      />
                    </td>
                    <td className="p-2 border">
                      <input
                        value={item.hsnCode}
                        onChange={(event) =>
                          updateItem(index, "hsnCode", event.target.value)
                        }
                        className="w-full border rounded p-1"
                      />
                    </td>
                    <td className="p-2 border">
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        required
                        value={item.qty}
                        onChange={(event) =>
                          updateItem(index, "qty", event.target.value)
                        }
                        className="w-full border rounded p-1"
                      />
                    </td>
                    <td className="p-2 border">
                      <input
                        value={item.unit}
                        onChange={(event) =>
                          updateItem(index, "unit", event.target.value)
                        }
                        className="w-full border rounded p-1"
                      />
                    </td>
                    <td className="p-2 border">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={item.rate}
                        onChange={(event) =>
                          updateItem(index, "rate", event.target.value)
                        }
                        className="w-full border rounded p-1"
                      />
                    </td>
                    <td className="p-2 border text-right whitespace-nowrap">
                      {formatCurrency(
                        Number(item.qty || 0) * Number(item.rate || 0),
                      )}
                    </td>
                    <td className="p-2 border">
                      {index !== 0 && (
                        <FiTrash2
                          title="Remove this item"
                          className="text-red-600 cursor-pointer"
                          onClick={() => removeRow(index)}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {formData.items.map((item: PIItem, index: number) => (
              <div key={index} className="border rounded-lg p-3 space-y-2">
                <label className="block text-sm">
                  Description
                  <ProductDescriptionInput
                    value={item.description}
                    products={products as ProductMasterItem[]}
                    placeholder="Description"
                    onChange={(value) => updateItem(index, "description", value)}
                    onSelect={(product) => selectProduct(index, product)}
                    className="w-full border rounded p-2 mt-1"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-sm">
                    HSN Code
                    <input
                      value={item.hsnCode}
                      onChange={(event) =>
                        updateItem(index, "hsnCode", event.target.value)
                      }
                      className="w-full border rounded p-2 mt-1"
                    />
                  </label>
                  <label className="block text-sm">
                    Qty
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      required
                      value={item.qty}
                      onChange={(event) =>
                        updateItem(index, "qty", event.target.value)
                      }
                      className="w-full border rounded p-2 mt-1"
                    />
                  </label>
                  <label className="block text-sm">
                    Unit
                    <input
                      value={item.unit}
                      onChange={(event) =>
                        updateItem(index, "unit", event.target.value)
                      }
                      className="w-full border rounded p-2 mt-1"
                    />
                  </label>
                  <label className="block text-sm">
                    Rate
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={item.rate}
                      onChange={(event) =>
                        updateItem(index, "rate", event.target.value)
                      }
                      className="w-full border rounded p-2 mt-1"
                    />
                  </label>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium">
                    Amount:{" "}
                    {formatCurrency(
                      Number(item.qty || 0) * Number(item.rate || 0),
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRow(index)}
                    className="text-red-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addRow}
            className="mt-3 bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded"
          >
            <div className="flex flex-row items-center gap-1">
              <BsFillPlusCircleFill /> Item
            </div>
          </button>
        </div>

        <div className="bg-gray-50 p-3 rounded mb-4 text-right flex justify-end">
          <div className="w-full sm:w-auto text-right space-y-1">
            <p>Subtotal: {formatCurrency(totals.totalBeforeTax)}</p>
            <p>
              GST {getGstPercent()}: {formatCurrency(totals.totalGST)}
            </p>
            <p>Round Up: {formatCurrency(totals.roundUp)}</p>
            <p className="font-bold">
              Total: {formatCurrency(totals.totalAmount)}
            </p>
          </div>
        </div>

        <p className="mt-4 mb-4 font-semibold text-right">
          (In words): {numberToWords(Math.round(totals.totalAmount), formData.currency)}
        </p>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(ROUTES.PI, { state: { companyId, companyName } })
            }
            className="px-4 py-2 border rounded"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save PI"}
          </button>
        </div>
      </form>
    </div>
  );
}
