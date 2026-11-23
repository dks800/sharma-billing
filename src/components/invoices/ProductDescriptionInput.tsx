import { useMemo, useState } from "react";
import { formatCurrency } from "../../utils/commonUtils";

export interface ProductMasterItem {
  id: string;
  name: string;
  price: number;
  specifications?: string[];
}

interface Props {
  value: string;
  products: ProductMasterItem[];
  placeholder: string;
  className: string;
  maxLength?: number;
  onChange: (value: string) => void;
  onSelect: (product: ProductMasterItem) => void;
}

export default function ProductDescriptionInput({
  value,
  products,
  placeholder,
  className,
  maxLength,
  onChange,
  onSelect,
}: Props) {
  const [focused, setFocused] = useState(false);
  const matches = useMemo(() => {
    const term = value.trim().toLowerCase();
    if (!term) return [];
    return products
      .filter((product) => product.name?.toLowerCase().includes(term))
      .slice(0, 8);
  }, [products, value]);

  return (
    <div className="relative">
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 120)}
        className={className}
        maxLength={maxLength}
        autoComplete="off"
      />
      {focused && matches.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded border bg-white shadow-lg">
          {matches.map((product) => (
            <button
              type="button"
              key={product.id}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onSelect(product);
                setFocused(false);
              }}
              className="flex w-full items-center justify-between gap-3 border-b px-3 py-2 text-left last:border-b-0 hover:bg-indigo-50"
            >
              <span className="min-w-0 truncate">{product.name}</span>
              <span className="shrink-0 font-medium">{formatCurrency(Number(product.price))}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
