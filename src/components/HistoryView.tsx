import { useState } from 'react';
import { Transaction, TransactionItem } from '../types';
import { 
  Receipt, 
  Search, 
  Calendar, 
  Coins, 
  QrCode, 
  CreditCard, 
  ExternalLink, 
  Loader2,
  Package,
  Clock,
  ArrowRight
} from 'lucide-react';

interface HistoryViewProps {
  transactions: Transaction[];
  onFetchItems: (transactionId: string) => Promise<TransactionItem[]>;
}

export default function HistoryView({ transactions, onFetchItems }: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [txItems, setTxItems] = useState<TransactionItem[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Filtered transactions
  const filteredTx = transactions.filter(t => {
    return t.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
           t.cashierName.toLowerCase().includes(searchQuery.toLowerCase()) ||
           t.paymentMethod.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleOpenDetails = async (tx: Transaction) => {
    setSelectedTx(tx);
    setIsLoadingItems(true);
    setIsDetailModalOpen(true);
    setTxItems([]);

    try {
      const items = await onFetchItems(tx.id);
      setTxItems(items);
    } catch (err) {
      console.error('Failed to load transaction items', err);
    } finally {
      setIsLoadingItems(false);
    }
  };

  const getMethodIcon = (method: 'cash' | 'qris' | 'card') => {
    switch (method) {
      case 'cash': return <Coins className="w-3.5 h-3.5 text-amber-500" />;
      case 'qris': return <QrCode className="w-3.5 h-3.5 text-blue-500" />;
      case 'card': return <CreditCard className="w-3.5 h-3.5 text-purple-500" />;
    }
  };

  return (
    <div className="space-y-6 font-sans" id="history-view">
      {/* Header and Search */}
      <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-black font-display text-slate-900">Transaction Logs</h2>
          <p className="text-slate-400 text-xs font-bold">History of shop receipts, orders, and settlements.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search by ID, cashier, or method..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 text-sm transition font-medium"
            id="search-transactions-input"
          />
        </div>
      </div>

      {/* Transaction Table / List */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" id="history-table">
            <thead>
              <tr className="border-b-2 border-slate-100 bg-slate-50/50 text-[10px] text-slate-400 font-black uppercase tracking-widest">
                <th className="py-3.5 px-5">Receipt ID</th>
                <th className="py-3.5 px-5">Date / Time</th>
                <th className="py-3.5 px-5">Cashier</th>
                <th className="py-3.5 px-5 text-center">Items Count</th>
                <th className="py-3.5 px-5 text-center">Payment Method</th>
                <th className="py-3.5 px-5 text-right">Total (IDR)</th>
                <th className="py-3.5 px-5 text-center">Receipt</th>
                <th className="py-3.5 px-5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 text-sm">
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Receipt className="w-10 h-10 text-slate-200 stroke-1" />
                      <p className="font-bold text-slate-800 text-sm">No transactions logged</p>
                      <p className="text-xs">Sales transactions will appear here after checkout</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTx.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50/50 transition">
                    <td className="py-3.5 px-5 font-mono text-xs font-black text-slate-900">
                      {t.id}
                    </td>
                    <td className="py-3.5 px-5 text-slate-500 text-xs font-bold">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(t.date).toLocaleString('id-ID')}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-slate-800 font-bold">
                      {t.cashierName}
                    </td>
                    <td className="py-3.5 px-5 text-center font-mono font-bold text-slate-600">
                      {t.itemsCount} pcs
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 uppercase tracking-wider">
                          {getMethodIcon(t.paymentMethod)}
                          {t.paymentMethod}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-black text-indigo-600">
                      Rp {t.totalAmount.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex justify-center">
                        {t.receiptUrl ? (
                          <a
                            href={t.receiptUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg transition inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider border border-indigo-150"
                            title="Open Google Drive HTML receipt"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Drive
                          </a>
                        ) : (
                          <span className="text-xs text-slate-300">-</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <button
                        onClick={() => handleOpenDetails(t)}
                        className="px-3 py-1 bg-slate-100 hover:bg-slate-250 text-slate-700 font-bold text-xs rounded-lg border border-slate-200 transition"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction Detail Modal */}
      {isDetailModalOpen && selectedTx && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl border-2 border-slate-300 shadow-2xl max-w-md w-full overflow-hidden flex flex-col">
            
            {/* Header */}
            <div className="p-5 border-b-2 border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900 text-base font-display">Order Settlement Details</h3>
                <span className="text-[10px] text-slate-400 font-mono font-bold">ID: {selectedTx.id}</span>
              </div>
              <button 
                onClick={() => setIsDetailModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 text-sm font-bold hover:underline"
              >
                Close
              </button>
            </div>

            {/* Content */}
            <div className="p-5 space-y-4 max-h-[450px] overflow-y-auto">
              {/* Date & Cashier info */}
              <div className="grid grid-cols-2 gap-4 text-xs p-3 bg-slate-50 border-2 border-slate-150 rounded-2xl">
                <div>
                  <span className="text-slate-400 block uppercase tracking-widest font-black text-[9px]">Date Checked Out</span>
                  <span className="font-bold text-slate-700">{new Date(selectedTx.date).toLocaleString('id-ID')}</span>
                </div>
                <div>
                  <span className="text-slate-400 block uppercase tracking-widest font-black text-[9px]">Settled By Cashier</span>
                  <span className="font-bold text-slate-700">{selectedTx.cashierName}</span>
                </div>
              </div>

              {/* Items Bought */}
              <div className="space-y-2">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Purchased Products</span>
                {isLoadingItems ? (
                  <div className="py-6 flex justify-center items-center gap-2 text-xs text-slate-500 font-bold">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    Fetching items from Google Sheets...
                  </div>
                ) : (
                  <div className="divide-y divide-slate-150 border-2 border-slate-250 rounded-2xl p-4 bg-white space-y-2.5">
                    {txItems.map(item => (
                      <div key={item.id} className="flex justify-between items-center pt-2.5 first:pt-0">
                        <div className="space-y-0.5">
                          <span className="font-bold text-slate-800 text-xs block">{item.productName}</span>
                          <span className="text-[10px] font-mono font-bold text-slate-400">{item.quantity} x Rp {item.price.toLocaleString('id-ID')}</span>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-700 font-bold">Rp {item.subtotal.toLocaleString('id-ID')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Financial Breakdowns */}
              <div className="pt-2 space-y-1.5 text-xs border-t-2 border-slate-100">
                <div className="flex justify-between font-medium">
                  <span className="text-slate-500">Subtotal amount</span>
                  <span className="font-mono font-bold text-slate-700">
                    Rp {Math.round(selectedTx.totalAmount / 1.1).toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-slate-500">PB1 VAT (10%)</span>
                  <span className="font-mono font-bold text-slate-700">
                    Rp {Math.round(selectedTx.totalAmount - (selectedTx.totalAmount / 1.1)).toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between font-black text-sm text-slate-900 border-t border-dashed border-slate-200 pt-2.5">
                  <span>Grand Total</span>
                  <span className="font-mono text-indigo-600">Rp {selectedTx.totalAmount.toLocaleString('id-ID')}</span>
                </div>
              </div>

              <div className="pt-2 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-500 font-medium">
                  <span>Payment Method</span>
                  <span className="font-black text-slate-700 uppercase tracking-wider">{selectedTx.paymentMethod}</span>
                </div>
                {selectedTx.paymentMethod === 'cash' && (
                  <>
                    <div className="flex justify-between text-slate-500 font-medium">
                      <span>Cash Tendered</span>
                      <span className="font-mono font-black text-slate-700">Rp {selectedTx.cashReceived.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 font-medium">
                      <span>Change Given</span>
                      <span className="font-mono font-black text-amber-600">Rp {selectedTx.changeAmount.toLocaleString('id-ID')}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Footer Buttons */}
            {selectedTx.receiptUrl && (
              <div className="p-4 bg-slate-50 border-t-2 border-slate-100">
                <a
                  href={selectedTx.receiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 bg-indigo-600 text-white font-bold text-xs uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 hover:bg-indigo-700 transition"
                >
                  <ExternalLink className="w-4 h-4 stroke-[2.5]" />
                  Open Live Drive Receipt HTML
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
