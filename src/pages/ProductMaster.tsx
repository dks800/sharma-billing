import { useMemo, useState } from "react";
import { BsFillPlusCircleFill } from "react-icons/bs";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
import Loader from "../components/Loader";
import Modal from "../components/common/Modal";
import { COLLECTIONS } from "../constants";
import { useFirestoreCollection } from "../hooks/useFirestoreCollection";
import { toast } from "react-toastify";
import { formatCurrency } from "../utils/commonUtils";

interface Product {
  id: string;
  name: string;
  price: number;
  specifications: string[];
  updatedAt?: Date | { toDate: () => Date };
  createdAt?: Date | { toDate: () => Date };
}

const emptyProduct = { name: "", price: "", specifications: "" };

const formatUpdatedAt = (
  value?: Product["updatedAt"] | Product["createdAt"],
) => {
  if (!value) return "Not available";
  const date = value instanceof Date ? value : value.toDate();
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
};

export default function ProductMasterPage() {
  const { data, loading, error, addItem, updateItem, deleteItem } =
    useFirestoreCollection(COLLECTIONS.PRODUCTS, { orderByField: "name" });
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyProduct);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const products = useMemo(
    () =>
      (data as Product[]).filter((product) =>
        product.name?.toLowerCase().includes(search.toLowerCase()),
      ),
    [data, search],
  );

  const openForm = (product?: Product) => {
    setEditing(product || null);
    setFormOpen(true);
    setForm(
      product
        ? {
            name: product.name,
            price: String(product.price ?? ""),
            specifications: (product.specifications || []).join("\n"),
          }
        : emptyProduct,
    );
  };

  const saveProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const product = {
      name: form.name.trim(),
      price: Number(form.price),
      specifications: form.specifications
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      updatedAt: new Date(),
    };
    try {
      if (editing) await updateItem(editing.id, product);
      else await addItem({ ...product, createdAt: new Date() });
      setEditing(null);
      setFormOpen(false);
      setForm(emptyProduct);
      toast.success(editing ? "Product updated" : "Product added");
    } catch (saveError) {
      console.error("Unable to save product", saveError);
      toast.error("Unable to save product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between gap-3">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search products..."
          className="w-full sm:max-w-sm border rounded-lg p-2"
        />
        <button
          onClick={() => openForm()}
          className="flex items-center justify-center gap-2 bg-green-600 text-white px-4 py-2 rounded"
        >
          <BsFillPlusCircleFill /> Add Product
        </button>
      </div>

      {formOpen && (
        <Modal
          isOpen
          title={editing ? "Edit Product" : "Add Product"}
          onClose={() => setFormOpen(false)}
          size="xl"
        >
          <form onSubmit={saveProduct} className="space-y-5">
            {editing && (
              <div className="rounded-lg bg-gray-50 p-3 text-sm">
                <span className="font-semibold">Last updated at: </span>
                {formatUpdatedAt(editing.updatedAt || editing.createdAt)}
              </div>
            )}
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-4">
                <label className="block space-y-1">
                  <span className="text-sm font-medium">Product name</span>
                  <input
                    required
                    autoFocus
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                    placeholder="Product name"
                    className="w-full border rounded p-2"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-medium">Price</span>
                  <input
                    required
                    min="0"
                    type="number"
                    value={form.price}
                    onChange={(event) =>
                      setForm({ ...form, price: event.target.value })
                    }
                    placeholder="Price"
                    className="w-full border rounded p-2"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-sm font-medium">Specifications</span>
                <textarea
                  rows={12}
                  value={form.specifications}
                  onChange={(event) =>
                    setForm({ ...form, specifications: event.target.value })
                  }
                  placeholder="Enter one specification per line"
                  className="w-full border rounded p-2"
                />
              </label>
            </div>
            <button
              disabled={saving}
              className="w-full rounded bg-indigo-600 p-2 text-white disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editing
                  ? "Update Product"
                  : "Save Product"}
            </button>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal
          isOpen
          title="Delete Product"
          onClose={() => setDeleting(null)}
          footer={
            <div className="flex justify-end gap-2">
              <button
                className="rounded border px-3 py-2"
                onClick={() => setDeleting(null)}
              >
                Cancel
              </button>
              <button
                className="rounded bg-red-600 px-3 py-2 text-white"
                onClick={async () => {
                  await deleteItem(deleting.id);
                  setDeleting(null);
                }}
              >
                Delete
              </button>
            </div>
          }
        >
          Delete <strong>{deleting.name}</strong> from the product master?
        </Modal>
      )}

      <div className="overflow-x-auto rounded-lg bg-white shadow">
        {loading ? (
          <Loader />
        ) : error ? (
          <p className="p-4 text-red-600">Unable to load products.</p>
        ) : products.length === 0 ? (
          <p className="p-4 text-gray-500">No products found.</p>
        ) : (
          <table className="w-full text-left">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-3">Sr No.</th>
                <th className="p-3">Product</th>
                <th className="p-3">Price</th>
                <th className="p-3">Last Updated At</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product, idx) => (
                <tr key={product.id} className="border-t align-top">
                  <td className="p-3 font-medium">{idx + 1}</td>
                  <td className="p-3 font-medium">{product.name}</td>
                  <td className="p-3">
                    {formatCurrency(Number(product.price))}
                  </td>
                  <td className="p-3">
                    {formatUpdatedAt(product.updatedAt || product.createdAt)}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <button
                      title="Edit"
                      className="mr-3 text-blue-600"
                      onClick={() => openForm(product)}
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      title="Delete"
                      className="text-red-600"
                      onClick={() => setDeleting(product)}
                    >
                      <FiTrash2 />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
