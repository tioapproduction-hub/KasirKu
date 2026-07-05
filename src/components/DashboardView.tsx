import { useMemo } from 'react';
import { Product, Transaction } from '../types';
import { 
  TrendingUp, 
  DollarSign, 
  ShoppingBag, 
  Package, 
  FileSpreadsheet,
  FolderClosed
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';

interface DashboardViewProps {
  transactions: Transaction[];
  products: Product[];
  spreadsheetUrl: string | null;
  folderUrl: string | null;
}

const COLORS = ['#4f46e5', '#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6'];

export default function DashboardView({ transactions, products, spreadsheetUrl, folderUrl }: DashboardViewProps) {
  // 1. Calculate general stats
  const stats = useMemo(() => {
    const totalSales = transactions.reduce((acc, t) => acc + t.totalAmount, 0);
    const transactionCount = transactions.length;
    const avgOrderValue = transactionCount > 0 ? totalSales / transactionCount : 0;
    
    // Low stock count (stock <= 5)
    const lowStockCount = products.filter(p => p.stock <= 5).length;

    return {
      totalSales,
      transactionCount,
      avgOrderValue,
      lowStockCount
    };
  }, [transactions, products]);

  // 2. Sales trend data (last 7 days or group by date)
  const salesChartData = useMemo(() => {
    const dailySalesMap: Record<string, { date: string; amount: number; count: number }> = {};
    
    // Initialize last 7 days with 0
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const key = d.toISOString().split('T')[0];
      dailySalesMap[key] = { date: dateStr, amount: 0, count: 0 };
    }

    // Accumulate transaction totals
    transactions.forEach(t => {
      const key = t.date.split('T')[0];
      if (dailySalesMap[key]) {
        dailySalesMap[key].amount += t.totalAmount;
        dailySalesMap[key].count += 1;
      } else {
        // For older or other transactions, add if within date range (safeguard)
        const dateObj = new Date(t.date);
        const dateStr = dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
        // Only keep if within some range, or just append
        const diffDays = Math.ceil((new Date().getTime() - dateObj.getTime()) / (1000 * 3600 * 24));
        if (diffDays <= 14) {
          dailySalesMap[key] = { date: dateStr, amount: t.totalAmount, count: 1 };
        }
      }
    });

    return Object.keys(dailySalesMap)
      .sort()
      .map(key => dailySalesMap[key]);
  }, [transactions]);

  // 3. Category distribution (Products by Category)
  const categoryData = useMemo(() => {
    const categories: Record<string, number> = {};
    products.forEach(p => {
      categories[p.category] = (categories[p.category] || 0) + 1;
    });

    return Object.entries(categories).map(([name, value]) => ({
      name,
      value
    }));
  }, [products]);

  // 4. Stock Level status
  const stockLevelData = useMemo(() => {
    return products
      .slice(0, 8)
      .map(p => ({
        name: p.name.length > 15 ? p.name.substring(0, 15) + '...' : p.name,
        stock: p.stock
      }))
      .sort((a, b) => a.stock - b.stock);
  }, [products]);

  return (
    <div className="space-y-6 font-sans" id="dashboard-view">
      {/* Welcome Card & Google Workspace Quicklinks */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 border-2 border-slate-900 rounded-3xl p-6 text-white shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 rounded-full text-[10px] font-bold uppercase tracking-wider mb-2">
            <span>Enterprise Ledger Mode</span>
          </div>
          <h2 className="text-2xl font-bold font-display tracking-tight">Workspace Analytics</h2>
          <p className="text-slate-300 mt-1 max-w-xl text-sm leading-relaxed">
            Real-time shop performance analytics. All ledger inputs are safely stored and synchronized in your Google Workspace.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {spreadsheetUrl && (
            <a 
              href={spreadsheetUrl} 
              target="_blank" 
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 active:bg-white/30 backdrop-blur-sm border border-white/20 rounded-2xl transition font-semibold text-xs uppercase tracking-wider"
              id="link-google-sheets"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Open Database
            </a>
          )}
          {folderUrl && (
            <a 
              href={folderUrl} 
              target="_blank" 
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 active:bg-white/30 backdrop-blur-sm border border-white/20 rounded-2xl transition font-semibold text-xs uppercase tracking-wider"
              id="link-google-drive"
            >
              <FolderClosed className="w-4 h-4" />
              Receipts Folder
            </a>
          )}
        </div>
      </div>

      {/* Stats Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 border-2 border-slate-200 rounded-3xl shadow-sm hover:border-indigo-200 transition-all flex items-center justify-between" id="stat-sales">
          <div className="space-y-1">
            <span className="text-slate-400 text-[10px] font-black uppercase tracking-widest block mb-1">Total Revenue</span>
            <h3 className="text-xl font-bold text-slate-900 font-mono">
              Rp {stats.totalSales.toLocaleString('id-ID')}
            </h3>
            <span className="text-[10px] text-indigo-600 font-black flex items-center gap-1 uppercase tracking-wider">
              <TrendingUp className="w-3 h-3" />
              100% Cloud Synced
            </span>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
            <DollarSign className="w-6 h-6 stroke-[1.5]" />
          </div>
        </div>

        <div className="bg-white p-6 border-2 border-slate-200 rounded-3xl shadow-sm hover:border-indigo-200 transition-all flex items-center justify-between" id="stat-transactions">
          <div className="space-y-1">
            <span className="text-slate-400 text-[10px] font-black uppercase tracking-widest block mb-1">Total Transactions</span>
            <h3 className="text-xl font-bold text-slate-900 font-mono">{stats.transactionCount}</h3>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Workspace Logged</span>
          </div>
          <div className="p-3 bg-slate-100 text-slate-700 rounded-2xl">
            <ShoppingBag className="w-6 h-6 stroke-[1.5]" />
          </div>
        </div>

        <div className="bg-white p-6 border-2 border-slate-200 rounded-3xl shadow-sm hover:border-indigo-200 transition-all flex items-center justify-between" id="stat-avg-order">
          <div className="space-y-1">
            <span className="text-slate-400 text-[10px] font-black uppercase tracking-widest block mb-1">Average Ticket</span>
            <h3 className="text-xl font-bold text-slate-900 font-mono">
              Rp {Math.round(stats.avgOrderValue).toLocaleString('id-ID')}
            </h3>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Per checkout event</span>
          </div>
          <div className="p-3 bg-slate-100 text-slate-700 rounded-2xl">
            <TrendingUp className="w-6 h-6 stroke-[1.5]" />
          </div>
        </div>

        <div className="bg-white p-6 border-2 border-slate-200 rounded-3xl shadow-sm hover:border-rose-200 transition-all flex items-center justify-between" id="stat-low-stock">
          <div className="space-y-1">
            <span className="text-slate-400 text-[10px] font-black uppercase tracking-widest block mb-1">Low Stock Warnings</span>
            <h3 className={`text-xl font-bold font-mono ${stats.lowStockCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {stats.lowStockCount}
            </h3>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Required Restock</span>
          </div>
          <div className={`p-3 rounded-2xl ${stats.lowStockCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-400'}`}>
            <Package className="w-6 h-6 stroke-[1.5]" />
          </div>
        </div>
      </div>

      {/* Visual Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Trend Line Chart */}
        <div className="bg-white p-6 border-2 border-slate-200 rounded-3xl shadow-sm hover:border-indigo-100 transition-all lg:col-span-2 space-y-4" id="chart-sales-trend">
          <div className="flex justify-between items-center">
            <div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Performance trend</span>
              <h4 className="font-bold text-slate-900 font-display text-lg">Sales Revenue History</h4>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">Last 7 Days</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={11} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => `Rp ${val >= 1000 ? (val / 1000) + 'k' : val}`}
                />
                <Tooltip 
                  formatter={(value: any) => [`Rp ${Number(value).toLocaleString('id-ID')}`, 'Revenue']}
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '2px solid #e2e8f0', fontFamily: 'Inter' }}
                />
                <Area type="monotone" dataKey="amount" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Categories Distribution */}
        <div className="bg-white p-6 border-2 border-slate-200 rounded-3xl shadow-sm hover:border-indigo-100 transition-all space-y-4" id="chart-product-categories">
          <div className="flex justify-between items-center">
            <div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Inventory break</span>
              <h4 className="font-bold text-slate-900 font-display text-lg">Product Categories</h4>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">Diversity</span>
          </div>
          <div className="h-72 w-full flex flex-col justify-between">
            {categoryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                No product data available
              </div>
            ) : (
              <>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryData} layout="vertical" margin={{ left: -10, right: 10, top: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis dataKey="name" type="category" stroke="#475569" fontSize={11} tickLine={false} />
                      <Tooltip 
                        formatter={(value: any) => [value, 'Products']}
                        contentStyle={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '2px solid #e2e8f0' }}
                      />
                      <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                        {categoryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {/* Custom Legends list */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs font-medium">
                  {categoryData.map((entry, idx) => (
                    <div key={entry.name} className="flex items-center gap-1.5 text-slate-600">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span className="truncate">{entry.name} ({entry.value})</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Stock Levels Indicator */}
      <div className="bg-white p-6 border-2 border-slate-200 rounded-3xl shadow-sm hover:border-indigo-100 transition-all space-y-4" id="inventory-stock-overview">
        <div>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Real-time status</span>
          <h4 className="font-bold text-slate-900 font-display text-lg">Product Stock Levels</h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {products.slice(0, 8).map(p => {
            const isLow = p.stock <= 5;
            const percentage = Math.min(100, (p.stock / 100) * 100);
            return (
              <div key={p.id} className="p-4 border-2 border-slate-150 rounded-2xl bg-white hover:border-indigo-200 hover:shadow-sm transition-all space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <span className="text-slate-800 font-bold text-sm truncate">{p.name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${isLow ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'}`}>
                    {p.stock} units
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${isLow ? 'bg-rose-500' : 'bg-indigo-500'}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-mono font-semibold">
                  <span>SKU: {p.sku || 'N/A'}</span>
                  <span>{p.category}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
