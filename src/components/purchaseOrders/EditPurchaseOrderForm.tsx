
import React, { ReactNode, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePurchaseOrders } from "../../hooks/usePurchaseOrders";
import { useClients } from "../../hooks/useClients";
import CustomerDropdown, { Client } from "../customer/CustomerDropdown";
import { formatCurrency, numberToWords } from "../../utils/commonUtils";
import { globalCurrencies, ROUTES, TAX_TYPES } from "../../constants";
import { FiTrash2 } from "react-icons/fi";
import { BsFillPlusCircleFill } from "react-icons/bs";
import Modal from "../common/Modal";
import { auth } from "../../firebase";
import { toast } from "react-toastify";
import Loader from "../Loader";
import { RxReset } from "react-icons/rx";

const InputWrap: React.FC<{ children: ReactNode }> = ({ children }) => (
  <div className="relative w-full group">{children}</div>
);

function getPurchaseOrderChanges(original: any, current: any) {
  if (!original || !current) return [];

  const changes: { field: string; before: string; after: string }[] = [];
  const ignored = ["id", "createdAt", "updatedAt", "updatedBy"];

  const compare = (label: string, before: any, after: any) => {
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      changes.push({
        field: label,
        before: String(before ?? ""),
        after: String(after ?? ""),
      });
    }
  };

  Object.keys({ ...original, ...current }).forEach((key) => {
    if (ignored.includes(key) || key === "items") return;
    compare(key, original[key], current[key]);
  });

  const originalItems = original.items || [];
  const currentItems = current.items || [];

  if (originalItems.length !== currentItems.length) {
    changes.push({
      field: "Items count",
      before: String(originalItems.length),
      after: String(currentItems.length),
    });
  }

  currentItems.forEach((item: any, index: number) => {
    const previous = originalItems[index];

    if (!previous) {
      changes.push({
        field: `Item ${index + 1}`,
        before: "Not present",
        after: JSON.stringify(item),
      });
      return;
    }

    Object.keys({ ...previous, ...item }).forEach((key) => {
      if (key === "id") return;
      compare(
        `Item ${index + 1} - ${key}`,
        previous[key],
        item[key],
      );
    });
  });

  return changes;
}

export default function EditPurchaseOrderForm() {
  const location = useLocation();
  const navigate = useNavigate();

  const pi = location.state?.pi;
  const companyId = pi?.companyId;
  const companyName = pi?.companyName;

  const { data: allClients = [] } = useClients();
  const { updateItem } = usePurchaseOrders(companyId);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [modalAttr, setModalAttr] = useState<any>({});
  const [originalData, setOriginalData] = useState<any>(null);
  const [formData, setFormData] = useState<any>(null);
  const [customers, setCustomers] = useState<Client[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Client>(
    {} as Client,
  );

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(setUser);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!pi) {
      toast.error("Purchase Order not found");
      navigate(ROUTES.PURCHASEORDERS, { replace: true });
      return;
    }

    const normalized = {
      ...pi,
      items: (pi.items || []).map((item: any, index: number) => ({
        ...item,
        id: index,
      })),
    };

    setFormData(normalized);
    setOriginalData(JSON.parse(JSON.stringify(normalized)));

    setSelectedCustomer({
      id: pi.customerId,
      name: pi.customerName,
      gstin: pi.customerGSTIN,
      taxType: pi.taxType,
    });
  }, [pi, navigate]);

  useEffect(() => {
    setCustomers(
      allClients.map(({ id, name, gstin, taxType }: any) => ({
        id,
        name,
        gstin,
        taxType,
      })) as Client[],
    );
  }, [allClients]);

  const handleInputChange = (name: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.map((item: any, itemIndex: number) =>
        itemIndex === index
          ? {
              ...item,
              [field]:
                field === "qty" || field === "rate"
                  ? Number(value)
                  : value,
            }
          : item,
      ),
    }));
  };

  const handleAddItem = () => {
    setFormData((prev: any) => ({
      ...prev,
      items: [
        ...prev.items,
        { description: "", hsnCode: "", qty: 1, unit: "pcs", rate: 0 },
      ],
    }));
  };

  const handleRemoveItem = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.filter((_: any, itemIndex: number) => itemIndex !== index),
    }));
  };

  const totals = useMemo(() => {
    if (!formData) {
      return { totalBeforeTax: 0, totalGST: 0, roundUp: 0, totalAmount: 0 };
    }

    const totalBeforeTax = (formData.items || []).reduce(
      (sum: number, item: any) =>
        sum + Number(item.qty || 0) * Number(item.rate || 0),
      0,
    );

    let gstRate = 0;
    if (String(formData.taxType) === "2.5") gstRate = 0.05;
    else if (
      String(formData.taxType) === "9" ||
      String(formData.taxType) === "18"
    ) {
      gstRate = 0.18;
    }

    const totalGST = totalBeforeTax * gstRate;
    const totalAmount = Math.ceil(totalBeforeTax + totalGST);

    return {
      totalBeforeTax,
      totalGST,
      roundUp: totalAmount - (totalBeforeTax + totalGST),
      totalAmount,
    };
  }, [formData]);

  const isEdited = useMemo(
    () => JSON.stringify(formData) !== JSON.stringify(originalData),
    [formData, originalData],
  );

  const isInputChanged = (name: string) =>
    formData?.[name] !== originalData?.[name];

  const isItemFieldChanged = (index: number, field: string) =>
    formData?.items?.[index]?.[field] !==
    originalData?.items?.[index]?.[field];

  const resetOriginalValue = (name: string) =>
    handleInputChange(name, originalData[name]);

  const resetItemField = (index: number, field: string) => {
    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.map((item: any, itemIndex: number) =>
        itemIndex === index
          ? { ...item, [field]: originalData.items[index][field] }
          : item,
      ),
    }));
  };

  const renderResetInputButton = (name: string) => (
    <button
      type="button"
      onClick={() => {
        resetOriginalValue(name);

        if (name === "customerGSTIN") {
          setSelectedCustomer({
            id: originalData.customerId,
            name: originalData.customerName,
            gstin: originalData.customerGSTIN,
            taxType: originalData.taxType,
          });
          handleInputChange("taxType", originalData.taxType);
          handleInputChange("customerName", originalData.customerName);
          handleInputChange("customerId", originalData.customerId);
        }
      }}
      className="absolute right-2 top-1/2 -translate-y-1/2 mr-5 bg-red-300 p-2 rounded text-red-500 hover:text-white hover:bg-red-400 transition"
      title="Reset to original"
    >
      <RxReset size={16} />
    </button>
  );

  const getFieldClass = (name: string) =>
    isInputChanged(name) ? "bg-red-100 border-red-400" : "bg-white";

  const getItemFieldClass = (index: number, field: string) =>
    isItemFieldChanged(index, field)
      ? "bg-red-100 border-red-400"
      : "bg-white";

  const renderItemResetButton = (index: number, field: string) => (
    <button
      type="button"
      onClick={() => resetItemField(index, field)}
      className="absolute right-1 top-1/2 -translate-y-1/2 mr-2 bg-red-300 hover:bg-red-400 p-1 rounded-full text-red-600 hover:text-white"
      title="Reset"
    >
      <RxReset size={12} />
    </button>
  );

  const handlePreview = () => {
    const changes = getPurchaseOrderChanges(originalData, formData);

    if (!changes.length) {
      toast.info("No changes detected");
      return;
    }

    setModalAttr({
      title: "Review Changes",
      type: "info",
      content: (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {changes.map((change, index) => (
            <div key={index} className="p-3 border rounded">
              <p className="font-medium">{change.field}</p>
              <div className="flex gap-1 flex-col sm:flex-row">
                <p className="text-sm bg-red-100 p-1 rounded mt-1 sm:w-1/2">
                  <strong>Before: </strong>{change.before}
                </p>
                <p className="text-sm bg-green-100 p-1 rounded mt-1 sm:w-1/2">
                  <strong>After: </strong>{change.after}
                </p>
              </div>
            </div>
          ))}
        </div>
      ),
      footer: (
        <div className="flex gap-3 justify-end">
          <button
            className="px-4 py-2 border rounded"
            onClick={() => setShowConfirm(false)}
          >
            Cancel
          </button>
          <button
            className={`px-4 py-2 bg-green-600 text-white rounded ${
              loading ? "opacity-50 cursor-not-allowed" : ""
            }`}
            onClick={saveChanges}
            disabled={loading}
          >
            {loading ? "Updating..." : "Confirm Update"}
          </button>
        </div>
      ),
    });

    setShowConfirm(true);
  };

  async function saveChanges() {
    if (!pi?.id || !updateItem || loading) return;

    setLoading(true);

    try {
      await updateItem(pi.id, {
        ...formData,
        totalBeforeTax: totals.totalBeforeTax,
        totalGST: totals.totalGST,
        roundUp: totals.roundUp,
        totalAmount: totals.totalAmount,
        customerId: selectedCustomer.id || "",
        customerName: selectedCustomer.name || "",
        customerGSTIN: selectedCustomer.gstin || "",
        taxType: formData.taxType,
        updatedAt: new Date(),
        updatedBy: user?.email || "unknown",
      });

      toast.success("Purchase Order updated successfully");
      navigate(ROUTES.PURCHASEORDERS, { state: { companyId, companyName } });
    } catch (error) {
      toast.error("Failed to update Purchase Order");
    } finally {
      setLoading(false);
    }
  }

  const handleModalClose = () => {
    setShowConfirm(false);
    setModalAttr({});
  };

  const renderActionButtons = () => (
    <>
      <button
        onClick={() => navigate(-1)}
        className="px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
      >
        Cancel
      </button>
      <button
        disabled={!isEdited || loading}
        onClick={handlePreview}
        className={`px-4 py-2 rounded text-white ${
          !isEdited || loading
            ? "bg-gray-300 cursor-not-allowed"
            : "bg-green-600 hover:bg-green-700"
        }`}
      >
        Update
      </button>
    </>
  );

  if (!formData || !originalData) return <Loader />;

  return (
    <div className="p-6 max-w-6xl mx-auto bg-white shadow-xl rounded-xl">
      <div className="flex gap-2 justify-between mb-4 items-start">
        <h1 className="text-2xl font-bold">Edit Purchase Order - {companyName}</h1>
        <div className="hidden md:flex gap-2">{renderActionButtons()}</div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
        <div>
          <label className="block font-medium mb-1">Purchase Order Number</label>
          <InputWrap>
            <input
              type="number"
              value={formData.purchaseOrderNumber ?? ""}
              onChange={(event) => handleInputChange("purchaseOrderNumber", event.target.value)}
              className={`w-full border rounded p-2 ${getFieldClass("purchaseOrderNumber")}`}
            />
            {isInputChanged("purchaseOrderNumber") && renderResetInputButton("purchaseOrderNumber")}
          </InputWrap>
        </div>

        <div>
          <label className="block font-medium mb-1">Purchase Order Date</label>
          <InputWrap>
            <input
              type="date"
              value={formData.purchaseOrderDate ?? ""}
              onChange={(event) => handleInputChange("purchaseOrderDate", event.target.value)}
              className={`w-full border rounded p-2 ${getFieldClass("purchaseOrderDate")}`}
            />
            {isInputChanged("purchaseOrderDate") && renderResetInputButton("purchaseOrderDate")}
          </InputWrap>
        </div>

        <div>
          <label className="block font-medium mb-1">Tax Type %</label>
          <InputWrap>
            <select
              value={formData.taxType ?? "NA"}
              onChange={(event) => handleInputChange("taxType", event.target.value)}
              className={`w-full border rounded p-2 ${getFieldClass("taxType")}`}
            >
              {TAX_TYPES.map((tax: any) => (
                <option key={tax} value={tax}>{tax}</option>
              ))}
            </select>
            {isInputChanged("taxType") && renderResetInputButton("taxType")}
          </InputWrap>
        </div>

        <div>
          <label className="block font-medium mb-1">Currency</label>
          <InputWrap>
            <select
              value={formData.currency ?? ""}
              onChange={(event) => handleInputChange("currency", event.target.value)}
              className={`w-full border rounded p-2 ${getFieldClass("currency")}`}
            >
              {globalCurrencies.map((currency: any, index: number) => (
                <option key={`${currency.code}-${index}`} value={currency.code}>
                  {currency.code} - {currency.name}
                </option>
              ))}
            </select>
            {isInputChanged("currency") && renderResetInputButton("currency")}
          </InputWrap>
        </div>

        {[
          ["title", "Purchase Order Title", "Enter purchase order title"],
          ["subTitle", "Purchase Order Subtitle", "Enter purchase order subtitle"],
          ["delivery", "Delivery Terms", "Delivery terms"],
          ["paymentTerms", "Payment Terms", "Payment terms"],
          ["freight", "Freight", "Freight details"],
          ["validity", "Validity", "Validity period"],
        ].map(([name, label, placeholder]) => (
          <div key={name}>
            <label className="block font-medium mb-1">{label}</label>
            <InputWrap>
              <input
                type="text"
                name={name}
                value={formData[name] ?? ""}
                placeholder={placeholder}
                onChange={(event) => handleInputChange(name, event.target.value)}
                className={`w-full border rounded p-2 ${getFieldClass(name)}`}
              />
              {isInputChanged(name) && renderResetInputButton(name)}
            </InputWrap>
          </div>
        ))}
      </div>

      <div className="mb-4">
        <div className="flex items-center gap-2 mb-1">
          <label className="font-medium">Customer</label>
          {selectedCustomer.name && (
            <span className="text-sm text-gray-600">
              - {selectedCustomer.name} {selectedCustomer.gstin ? `(${selectedCustomer.gstin})` : ""}
            </span>
          )}
        </div>
        <InputWrap>
          <CustomerDropdown
            customers={customers}
            value={selectedCustomer}
            onChange={(customer: Client) => {
              setSelectedCustomer(customer);
              handleInputChange("customerId", customer.id || "");
              handleInputChange("customerName", customer.name || "");
              handleInputChange("customerGSTIN", customer.gstin || "");
              handleInputChange("taxType", customer.taxType || "NA");
            }}
            className={`w-full border rounded p-2 ${getFieldClass("customerGSTIN")}`}
          />
          {isInputChanged("customerGSTIN") && renderResetInputButton("customerGSTIN")}
        </InputWrap>
      </div>

      <div className="hidden sm:block overflow-x-auto">
        <table className="min-w-full border">
          <thead className="bg-gray-100">
            <tr>
              {["Sr", "Description", "HSN Code", "Qty", "Unit", "Rate", "Amount", ""].map((heading, index) => (
                <th key={index} className="px-2 py-1 border">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {formData.items.map((item: any, index: number) => (
              <tr key={index} className="border-t">
                <td className="px-2 py-1 border text-center">{index + 1}</td>
                {(["description", "hsnCode", "qty", "unit", "rate"] as const).map((field) => (
                  <td key={field} className="px-2 py-1 border">
                    <InputWrap>
                      <input
                        type={field === "qty" || field === "rate" ? "number" : "text"}
                        value={item[field] ?? ""}
                        onChange={(event) => handleItemChange(index, field, event.target.value)}
                        className={`w-full border rounded p-1 ${getItemFieldClass(index, field)}`}
                      />
                      {isItemFieldChanged(index, field) && renderItemResetButton(index, field)}
                    </InputWrap>
                  </td>
                ))}
                <td className="px-2 py-1 border text-right">
                  {formatCurrency(Number(item.qty || 0) * Number(item.rate || 0))}
                </td>
                <td className="px-2 py-1 border text-center">
                  {index > 0 && (
                    <button type="button" onClick={() => handleRemoveItem(index)} className="text-red-600">
                      <FiTrash2 />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sm:hidden flex flex-col gap-4">
        {formData.items.map((item: any, index: number) => (
          <div key={index} className="border rounded p-3 shadow-sm">
            <div className="flex justify-between mb-2">
              <p className="font-medium">Item {index + 1} â€” {formatCurrency(Number(item.qty || 0) * Number(item.rate || 0))}</p>
              {index > 0 && (
                <button type="button" onClick={() => handleRemoveItem(index)} className="text-red-600">
                  <FiTrash2 />
                </button>
              )}
            </div>

            {(["description", "hsnCode", "qty", "unit", "rate"] as const).map((field) => (
              <InputWrap key={field}>
                <input
                  type={field === "qty" || field === "rate" ? "number" : "text"}
                  placeholder={field === "hsnCode" ? "HSN Code" : field.charAt(0).toUpperCase() + field.slice(1)}
                  value={item[field] ?? ""}
                  onChange={(event) => handleItemChange(index, field, event.target.value)}
                  className={`w-full border rounded p-2 mb-2 ${getItemFieldClass(index, field)}`}
                />
                {isItemFieldChanged(index, field) && renderItemResetButton(index, field)}
              </InputWrap>
            ))}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={handleAddItem}
        className="mt-3 bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded flex items-center gap-1"
      >
        <BsFillPlusCircleFill /> Item
      </button>

      <div className="text-right mt-4">
        <p>Subtotal: {formatCurrency(totals.totalBeforeTax)}</p>
        <p>GST: {formatCurrency(totals.totalGST)}</p>
        <p>Round Up: {formatCurrency(totals.roundUp)}</p>
        <p className="font-bold">Total: {formatCurrency(totals.totalAmount)}</p>
      </div>

      <p className="text-right mt-2">
        (In words): {numberToWords(totals.totalAmount, formData.currency)}
      </p>

      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t px-4 py-3 flex justify-around sm:justify-end gap-3 md:static md:mt-6 md:border-0 md:bg-transparent">
        {renderActionButtons()}
      </div>

      {showConfirm && (
        <Modal
          title={modalAttr.title}
          type={modalAttr.type}
          onClose={handleModalClose}
          footer={modalAttr.footer}
          isOpen={showConfirm}
        >
          {modalAttr.content}
        </Modal>
      )}
    </div>
  );
}
