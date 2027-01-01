import { useState } from 'react';
import { Coins, ShoppingBag, X } from 'lucide-react';
import { SHOP_ITEMS, getItemById } from '../game/constants';

interface ShopModalProps {
  gold: number;
  items: string[];
  inBase: boolean;
  onBuy: (itemId: string) => void;
  onClose: () => void;
}

type Filter = 'all' | 'attack' | 'magic' | 'defense' | 'utility';

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'attack', label: 'โจมตี' },
  { id: 'magic', label: 'เวทย์' },
  { id: 'defense', label: 'ป้องกัน' },
  { id: 'utility', label: 'ความเร็ว' },
];

export function ShopModal({ gold, items, inBase, onBuy, onClose }: ShopModalProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const filtered = filter === 'all' ? SHOP_ITEMS : SHOP_ITEMS.filter((i) => i.category === filter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75">
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-white">ร้านค้าไอเทม</h2>
              <p className="text-xs text-slate-400">
                {inBase ? 'คุณอยู่ในพื้นที่ฐาน สามารถซื้อไอเทมได้ทันที' : 'ต้องอยู่ในพื้นที่ฐานเพื่อซื้อไอเทม (กด B เพื่อวาร์ป)'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-amber-300 font-display font-bold tabular-nums">
              <Coins className="w-4 h-4" />
              <span>{gold} ทอง</span>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="ปิดร้านค้า"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category tabs + owned count */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-slate-950/50 border-b border-slate-800">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  filter === f.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            ช่องไอเทม: <span className="text-white font-semibold">{items.length} / 6</span>
          </div>
        </div>

        {/* Item grid */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((item) => {
            const canAfford = gold >= item.cost;
            const slotsFull = items.length >= 6;
            const disabled = !canAfford || slotsFull || !inBase;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-950/70 border border-slate-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center font-display font-bold text-slate-950 text-sm"
                    style={{ backgroundColor: item.color }}
                  >
                    {item.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-white truncate">{item.name}</div>
                    <div className="text-xs text-slate-400">{item.description}</div>
                  </div>
                </div>
                <button
                  onClick={() => onBuy(item.id)}
                  disabled={disabled}
                  className={`px-3 py-2 rounded-lg text-xs font-display font-bold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                    disabled
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                  }`}
                >
                  {item.cost} G
                </button>
              </div>
            );
          })}
        </div>

        {/* Owned bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 mr-1">ไอเทมที่มี:</span>
            {Array.from({ length: 6 }).map((_, idx) => {
              const id = items[idx];
              const it = id ? getItemById(id) : undefined;
              return (
                <div
                  key={idx}
                  title={it?.name ?? 'ช่องว่าง'}
                  className="w-8 h-8 rounded-md border border-slate-700 flex items-center justify-center text-xs font-bold text-slate-950"
                  style={{ backgroundColor: it ? it.color : 'rgba(15,23,42,0.8)' }}
                >
                  {it ? it.name.slice(0, 1) : ''}
                </div>
              );
            })}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
          >
            ปิด (P / Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
