import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatINR, uid } from '../lib/utils';
import type { InventoryCategory, InventoryItem } from '../types';

interface InventoryViewProps {
  inventory: InventoryItem[];
  onAdjustStock: (id: string, delta: number) => void;
  onSaveItem: (item: InventoryItem, isNew: boolean) => void;
  onDeleteItem: (id: string) => void;
}

type FilterOption = 'All' | 'Low Stock' | InventoryCategory;

const FILTER_OPTIONS: FilterOption[] = [
  'All',
  'Low Stock',
  'Staples',
  'Oils & Dairy',
  'Snacks & Drinks',
  'Household',
];

const CATEGORIES: InventoryCategory[] = [
  'Staples',
  'Oils & Dairy',
  'Snacks & Drinks',
  'Household',
];

interface ItemFormState {
  id: string;
  name: string;
  hindiAlias: string;
  category: InventoryCategory;
  unit: string;
  price: number;
  stock: number;
  lowStockThreshold: number;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  onAdjustStock,
  onSaveItem,
  onDeleteItem,
}) => {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterOption>('All');
  const [editingItem, setEditingItem] = useState<ItemFormState | null>(null);
  const [isNewItem, setIsNewItem] = useState(false);

  const stats = useMemo(() => {
    const lowStock = inventory.filter((i) => i.stock <= i.lowStockThreshold).length;
    const stockValue = inventory.reduce((sum, i) => sum + i.stock * i.price, 0);
    return { totalSkus: inventory.length, lowStock, stockValue };
  }, [inventory]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (activeFilter === 'Low Stock' && item.stock > item.lowStockThreshold) {
        return false;
      }
      if (
        activeFilter !== 'All' &&
        activeFilter !== 'Low Stock' &&
        item.category !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.hindiAlias || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [inventory, search, activeFilter]);

  const openAddModal = () => {
    setIsNewItem(true);
    setEditingItem({
      id: uid('inv'),
      name: '',
      hindiAlias: '',
      category: 'Staples',
      unit: 'pkt',
      price: 0,
      stock: 0,
      lowStockThreshold: 10,
    });
  };

  const openEditModal = (item: InventoryItem) => {
    setIsNewItem(false);
    setEditingItem({
      id: item.id,
      name: item.name,
      hindiAlias: item.hindiAlias || '',
      category: item.category,
      unit: item.unit,
      price: item.price,
      stock: item.stock,
      lowStockThreshold: item.lowStockThreshold,
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.name.trim()) return;
    onSaveItem(
      {
        ...editingItem,
        name: editingItem.name.trim(),
        hindiAlias: editingItem.hindiAlias.trim() || undefined,
        unit: editingItem.unit.trim() || 'pkt',
        price: Math.max(0, Number(editingItem.price) || 0),
        stock: Math.max(0, Number(editingItem.stock) || 0),
        lowStockThreshold: Math.max(0, Number(editingItem.lowStockThreshold) || 0),
        updatedAt: Date.now(),
      },
      isNewItem
    );
    setEditingItem(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Store Inventory
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Search in English or Hinglish (namak, atta, tel, cheeni)
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-full bg-light-primary hover:bg-light-primary-container text-light-on-primary font-label text-label-md whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Item</span>
        </button>
      </div>

      {/* Compact KPI Row */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3 sm:p-4">
          <p className="font-body text-label-sm text-light-on-surface-variant">
            Total SKUs
          </p>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
            {stats.totalSkus}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setActiveFilter((prev) => (prev === 'Low Stock' ? 'All' : 'Low Stock'))
          }
          className={`text-left rounded-lg border p-3 sm:p-4 transition-colors ${
            activeFilter === 'Low Stock'
              ? 'bg-light-error-container/50 border-light-error/40'
              : 'bg-light-surface-container-lowest border-light-outline-variant hover:bg-light-surface-container-low'
          }`}
        >
          <p className="font-body text-label-sm text-light-on-surface-variant">
            Low Stock
          </p>
          <p className="font-headline text-headline-md text-light-error tabular-nums mt-0.5">
            {stats.lowStock}
          </p>
        </button>
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3 sm:p-4">
          <p className="font-body text-label-sm text-light-on-surface-variant">
            Stock Value
          </p>
          <p className="font-headline text-title-lg sm:text-headline-md text-light-primary tabular-nums mt-0.5 truncate">
            {formatINR(stats.stockValue)}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-light-outline absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items, brands, or Hindi names…"
            className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-2 focus:outline-light-primary"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTER_OPTIONS.map((opt) => {
            const active = activeFilter === opt;
            const label =
              opt === 'Low Stock' ? `Low Stock (${stats.lowStock})` : opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setActiveFilter(opt)}
                className={`min-h-[36px] px-3.5 rounded-full font-label text-label-md whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container-low'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inventory Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center flex flex-col items-center gap-2">
          <Package className="w-7 h-7 text-light-outline" />
          <p className="font-title text-title-md text-light-on-surface">
            No matching items found
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Try clearing the search filter or add a new item to your catalog.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
          {filteredItems.map((item) => {
            const isLow = item.stock <= item.lowStockThreshold;
            return (
              <article
                key={item.id}
                className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-title text-title-md text-light-on-surface truncate">
                      {item.name}
                    </h3>
                    <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                      {formatINR(item.price)} / {item.unit} · {item.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    aria-label={`Edit ${item.name}`}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container shrink-0"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/60">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                        isLow
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-light-success-container text-light-on-success-container'
                      }`}
                    >
                      {isLow ? 'Low Stock' : 'In Stock'}
                    </span>
                    <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums truncate">
                      Min {item.lowStockThreshold}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-full bg-light-surface-container-low border border-light-outline-variant p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAdjustStock(item.id, -1)}
                      disabled={item.stock <= 0}
                      aria-label={`Decrease stock for ${item.name}`}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface hover:bg-light-surface-container-lowest disabled:opacity-40"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="min-w-[44px] text-center font-headline text-label-lg text-light-on-surface tabular-nums px-1">
                      {item.stock} {item.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAdjustStock(item.id, 1)}
                      aria-label={`Increase stock for ${item.name}`}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-light-primary hover:bg-light-surface-container-lowest"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingItem(null)}
        >
          <form
            onSubmit={handleFormSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-headline-md text-light-on-surface">
                {isNewItem ? 'Add Stock Item' : 'Edit Stock Item'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Close item form"
                className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Item Name
              </span>
              <input
                type="text"
                required
                value={editingItem.name}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, name: e.target.value })
                }
                placeholder="e.g., Fortune Mustard Oil 1 L"
                className="min-h-[42px] rounded-lg border border-light-outline-variant px-3 text-body-md"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Hindi / Hinglish Keywords
              </span>
              <input
                type="text"
                value={editingItem.hindiAlias}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, hindiAlias: e.target.value })
                }
                placeholder="e.g., sarso tel, oil"
                className="min-h-[42px] rounded-lg border border-light-outline-variant px-3 text-body-md"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Category
                </span>
                <select
                  value={editingItem.category}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      category: e.target.value as InventoryCategory,
                    })
                  }
                  className="min-h-[42px] rounded-lg border border-light-outline-variant px-3 text-body-md bg-light-surface-container-lowest"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Unit
                </span>
                <input
                  type="text"
                  required
                  value={editingItem.unit}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, unit: e.target.value })
                  }
                  placeholder="pkt, kg, btl, bag"
                  className="min-h-[42px] rounded-lg border border-light-outline-variant px-3 text-body-md"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Rate (₹)
                </span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingItem.price}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      price: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="min-h-[42px] rounded-lg border border-light-outline-variant px-2.5 text-body-md tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Stock Qty
                </span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingItem.stock}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      stock: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="min-h-[42px] rounded-lg border border-light-outline-variant px-2.5 text-body-md tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Min Alert
                </span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingItem.lowStockThreshold}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      lowStockThreshold: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="min-h-[42px] rounded-lg border border-light-outline-variant px-2.5 text-body-md tabular-nums"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between gap-2">
              {!isNewItem ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteItem(editingItem.id);
                    setEditingItem(null);
                  }}
                  className="inline-flex items-center gap-1 min-h-[42px] px-3 rounded-full text-light-error hover:bg-light-error-container/50 font-label text-label-md"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="min-h-[42px] px-4 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-full bg-light-primary hover:bg-light-primary-container font-label text-label-md text-light-on-primary"
                >
                  Save Item
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
