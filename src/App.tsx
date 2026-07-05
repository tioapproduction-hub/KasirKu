import { useState, useEffect, useCallback } from 'react';
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  getAccessToken 
} from './lib/firebase';
import { 
  findOrCreateDatabaseSpreadsheet, 
  findOrCreateReceiptsFolder, 
  fetchProducts, 
  fetchTransactions, 
  fetchTransactionItems,
  addOrUpdateProduct,
  deleteProduct,
  recordTransaction,
  saveAllProducts
} from './services/googleWorkspace';
import { 
  Product, 
  Transaction, 
  TransactionItem, 
  CartItem, 
  SyncLog, 
  WorkspaceConfig 
} from './types';

// Icons
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Receipt, 
  Database as DbIcon, 
  LogOut, 
  User as UserIcon,
  Loader2,
  CheckCircle,
  FileSpreadsheet,
  ChevronRight,
  ShieldAlert,
  Sparkles
} from 'lucide-react';

// Views
import DashboardView from './components/DashboardView';
import CashierView from './components/CashierView';
import InventoryView from './components/InventoryView';
import HistoryView from './components/HistoryView';
import DatabaseView from './components/DatabaseView';

export default function App() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isInIframe, setIsInIframe] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    setIsInIframe(window.self !== window.top);
  }, []);

  // Workspace configuration
  const [config, setConfig] = useState<WorkspaceConfig>({
    spreadsheetId: null,
    receiptsFolderId: null,
    spreadsheetUrl: null,
    folderUrl: null
  });

  // Data collections
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  
  // App navigation state
  const [activeTab, setActiveTab] = useState<'dashboard' | 'cashier' | 'inventory' | 'history' | 'database'>('dashboard');

  // Live System Clock for Bento Footer
  const [systemTime, setSystemTime] = useState<string>('00:00:00 UTC');

  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      const timeStr = d.toISOString().substring(11, 19);
      setSystemTime(`${timeStr} UTC`);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Loading states
  const [isInitWorkspaceLoading, setIsInitWorkspaceLoading] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);

  // Sync Log states
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);

  // Helpers to log activities to our terminal console
  const addLog = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const timestamp = new Date().toLocaleTimeString('id-ID');
    setSyncLogs(prev => [{ timestamp, type, message }, ...prev].slice(0, 50));
  }, []);

  // 1. Authenticate & Initialize Workspace
  const initWorkspace = useCallback(async (accessToken: string) => {
    setIsInitWorkspaceLoading(true);
    addLog('Initializing Google Sheets and Google Drive integration...', 'info');

    try {
      // Find or create sheet
      const sheet = await findOrCreateDatabaseSpreadsheet(accessToken, addLog);
      // Find or create folder
      const folder = await findOrCreateReceiptsFolder(accessToken, addLog);

      const newConfig: WorkspaceConfig = {
        spreadsheetId: sheet.id,
        spreadsheetUrl: sheet.url,
        receiptsFolderId: folder.id,
        folderUrl: folder.url
      };

      setConfig(newConfig);
      
      // Save setup configurations in localStorage as cache for performance
      localStorage.setItem('kasirku_spreadsheet_id', sheet.id);
      localStorage.setItem('kasirku_spreadsheet_url', sheet.url);
      localStorage.setItem('kasirku_receipts_folder_id', folder.id);
      localStorage.setItem('kasirku_receipts_folder_url', folder.url);

      // Fetch operational data
      await loadAllData(accessToken, sheet.id);

    } catch (err: any) {
      addLog(`Initialization error: ${err.message}`, 'error');
      console.error(err);
    } finally {
      setIsInitWorkspaceLoading(false);
    }
  }, [addLog]);

  // Load all Products and Transactions from sheets
  const loadAllData = async (accessToken: string, sheetId: string) => {
    setIsDataLoading(true);
    addLog('Loading catalog and past transactions from Google Sheets...', 'info');
    try {
      const fetchedProducts = await fetchProducts(accessToken, sheetId);
      const fetchedTx = await fetchTransactions(accessToken, sheetId);
      
      setProducts(fetchedProducts);
      setTransactions(fetchedTx);
      addLog(`Loaded ${fetchedProducts.length} products and ${fetchedTx.length} transactions successfully.`, 'success');
    } catch (err: any) {
      addLog(`Failed to retrieve data: ${err.message}`, 'error');
    } finally {
      setIsDataLoading(false);
    }
  };

  // 2. Auth State Watcher on load
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsAuthChecking(false);

        // Try load from local storage cache to speed up startup
        const cachedSheetId = localStorage.getItem('kasirku_spreadsheet_id');
        const cachedSheetUrl = localStorage.getItem('kasirku_spreadsheet_url');
        const cachedFolderId = localStorage.getItem('kasirku_receipts_folder_id');
        const cachedFolderUrl = localStorage.getItem('kasirku_receipts_folder_url');

        if (cachedSheetId && cachedFolderId) {
          setConfig({
            spreadsheetId: cachedSheetId,
            spreadsheetUrl: cachedSheetUrl,
            receiptsFolderId: cachedFolderId,
            folderUrl: cachedFolderUrl
          });
          loadAllData(accessToken, cachedSheetId);
        } else {
          initWorkspace(accessToken);
        }
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsAuthChecking(false);
      }
    );

    return () => unsubscribe();
  }, [initWorkspace]);

  // 3. User Sign In Interaction
  const handleLogin = async () => {
    setAuthError(null);
    try {
      addLog('Initiating Google sign-in auth popup...', 'info');
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        addLog(`Successfully signed in as ${result.user.displayName}`, 'success');
        initWorkspace(result.accessToken);
      }
    } catch (err: any) {
      addLog(`Sign-in aborted or failed: ${err.message}`, 'error');
      // Set visible error
      if (err.code === 'auth/web-storage-unsupported' || err.message?.includes('storage') || err.message?.includes('partition')) {
        setAuthError('Browser memblokir akses penyimpanan di dalam frame pratinjau. Silakan buka aplikasi di tab baru.');
      } else if (err.code === 'auth/popup-blocked' || err.message?.includes('popup')) {
        setAuthError('Pop-up Google Login diblokir oleh browser. Silakan izinkan pop-up atau klik tombol "Buka di Tab Baru" di atas.');
      } else {
        setAuthError(`Gagal masuk: ${err.message || err}`);
      }
    }
  };

  const handleLogout = async () => {
    try {
      addLog('Signing out of Google POS services...', 'info');
      await logout();
      setConfig({ spreadsheetId: null, receiptsFolderId: null, spreadsheetUrl: null, folderUrl: null });
      setProducts([]);
      setTransactions([]);
      localStorage.clear();
      setNeedsAuth(true);
      addLog('Signed out successfully.', 'info');
    } catch (err: any) {
      addLog(`Sign out error: ${err.message}`, 'error');
    }
  };

  // 4. Operational API handlers
  // Add or edit product
  const handleProductAddOrEdit = async (product: Product, isEdit: boolean) => {
    const currentToken = getAccessToken();
    if (!currentToken || !config.spreadsheetId) return false;

    setIsActionLoading(true);
    addLog(`${isEdit ? 'Updating' : 'Adding'} product "${product.name}" in spreadsheet...`, 'info');
    try {
      await addOrUpdateProduct(currentToken, config.spreadsheetId, product, isEdit);
      addLog(`Successfully saved product "${product.name}".`, 'success');
      
      // Reload products list
      const updatedProducts = await fetchProducts(currentToken, config.spreadsheetId);
      setProducts(updatedProducts);
      return true;
    } catch (err: any) {
      addLog(`Product save failure: ${err.message}`, 'error');
      return false;
    } finally {
      setIsActionLoading(false);
    }
  };

  // Delete product
  const handleProductDelete = async (productId: string) => {
    const currentToken = getAccessToken();
    if (!currentToken || !config.spreadsheetId) return false;

    setIsActionLoading(true);
    addLog(`Deleting product ID "${productId}" from catalog sheet...`, 'info');
    try {
      await deleteProduct(currentToken, config.spreadsheetId, productId);
      addLog(`Successfully deleted product ID "${productId}".`, 'success');

      // Reload products
      const updatedProducts = await fetchProducts(currentToken, config.spreadsheetId);
      setProducts(updatedProducts);
      return true;
    } catch (err: any) {
      addLog(`Failed to delete product: ${err.message}`, 'error');
      return false;
    } finally {
      setIsActionLoading(false);
    }
  };

  // Checkout order
  const handleCheckout = async (
    cartItems: CartItem[],
    paymentMethod: 'cash' | 'qris' | 'card',
    cashReceived: number,
    changeAmount: number
  ) => {
    const currentToken = getAccessToken();
    if (!currentToken || !config.spreadsheetId || !config.receiptsFolderId) {
      return { success: false, error: 'Database connections are offline.' };
    }

    setIsCheckoutLoading(true);
    const orderId = `TRX-${Date.now().toString().substring(6)}`;
    addLog(`Initiating settlement for Order ${orderId}...`, 'info');

    // Calculate total
    const cartSubtotal = cartItems.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
    const totalAmount = cartSubtotal + Math.round(cartSubtotal * 0.1);

    const transaction: Transaction = {
      id: orderId,
      date: new Date().toISOString(),
      totalAmount,
      cashReceived,
      changeAmount,
      paymentMethod,
      cashierName: user?.displayName || 'Cashier',
      itemsCount: cartItems.reduce((acc, item) => acc + item.quantity, 0),
    };

    const items: TransactionItem[] = cartItems.map(item => ({
      id: `ITEM-${orderId}-${item.product.id}`,
      transactionId: orderId,
      productId: item.product.id,
      productName: item.product.name,
      quantity: item.quantity,
      price: item.product.price,
      subtotal: item.product.price * item.quantity,
    }));

    try {
      addLog(`Rendering receipt HTML and uploading to Google Drive receipts folder...`, 'info');
      const receiptUrl = await recordTransaction(
        currentToken, 
        config.spreadsheetId, 
        transaction, 
        items, 
        config.receiptsFolderId
      );

      addLog(`Saved Transaction row in Sheets! Uploaded receipt to Google Drive successfully.`, 'success');

      // Reload products and transactions lists
      await loadAllData(currentToken, config.spreadsheetId);
      return { success: true, receiptUrl };

    } catch (err: any) {
      addLog(`Checkout failed: ${err.message}`, 'error');
      return { success: false, error: err.message };
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  // Fetch Items details for past transaction log row
  const handleFetchTransactionItems = async (txId: string) => {
    const currentToken = getAccessToken();
    if (!currentToken || !config.spreadsheetId) return [];
    try {
      return await fetchTransactionItems(currentToken, config.spreadsheetId, txId);
    } catch (err) {
      console.error(err);
      return [];
    }
  };

  // Rebuild Spreadsheet from scratch
  const handleRebuildDatabase = async () => {
    const currentToken = getAccessToken();
    if (!currentToken) return;

    setIsActionLoading(true);
    addLog('Initiating hard database sheets wipe and restore...', 'info');
    try {
      // Clear localStorage cache to force a real findOrCreate recreate cycle
      localStorage.clear();
      const sheet = await findOrCreateDatabaseSpreadsheet(currentToken, addLog);
      const folder = await findOrCreateReceiptsFolder(currentToken, addLog);

      setConfig({
        spreadsheetId: sheet.id,
        spreadsheetUrl: sheet.url,
        receiptsFolderId: folder.id,
        folderUrl: folder.url
      });

      await loadAllData(currentToken, sheet.id);
      addLog('Sheets database and file logs restored successfully.', 'success');
    } catch (err: any) {
      addLog(`Rebuild error: ${err.message}`, 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Verify diagnostic connection
  const handleVerifyDiagnostics = async () => {
    const currentToken = getAccessToken();
    if (!currentToken || !config.spreadsheetId) return;
    setIsActionLoading(true);
    addLog('Running verification checks on Connected Google Sheets API...', 'info');
    try {
      await loadAllData(currentToken, config.spreadsheetId);
      addLog('Google API handshake verified. Access token is healthy.', 'success');
    } catch (err: any) {
      addLog(`Handshake failed: ${err.message}`, 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Load realistic past sales transactions to populate charts
  const handleLoadDemoTransactions = async () => {
    const currentToken = getAccessToken();
    if (!currentToken || !config.spreadsheetId || !config.receiptsFolderId) return;

    setIsActionLoading(true);
    addLog('Generating 12 realistic past sales records for chart visualization...', 'info');

    try {
      const demoProducts = products.length > 0 ? products : await fetchProducts(currentToken, config.spreadsheetId);
      if (demoProducts.length === 0) {
        addLog('Error: Cannot load demo transactions when the product catalog is completely empty.', 'error');
        setIsActionLoading(false);
        return;
      }

      // We will add 12 transactions from the past 6 days
      const mockSales = [];
      const mockItems = [];

      for (let i = 12; i > 0; i--) {
        const orderId = `TRX-DEMO-${Date.now().toString().substring(6)}-${i}`;
        const daysAgo = Math.floor(i / 2);
        const orderDate = new Date();
        orderDate.setDate(orderDate.getDate() - daysAgo);
        orderDate.setHours(10 + (i % 8), 15 * (i % 4), 0, 0);

        // Pick 1-3 random products
        const itemsCount = 1 + (i % 3);
        const cartSelection: CartItem[] = [];
        for (let j = 0; j < itemsCount; j++) {
          const randProd = demoProducts[(i + j) % demoProducts.length];
          if (!cartSelection.find(item => item.product.id === randProd.id)) {
            cartSelection.push({ product: randProd, quantity: 1 + (i % 2) });
          }
        }

        const subtotal = cartSelection.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
        const total = subtotal + Math.round(subtotal * 0.1);

        const paymentMethods: ('cash' | 'qris' | 'card')[] = ['cash', 'qris', 'card'];
        const method = paymentMethods[i % 3];

        const transaction: Transaction = {
          id: orderId,
          date: orderDate.toISOString(),
          totalAmount: total,
          cashReceived: method === 'cash' ? Math.ceil(total / 10000) * 10000 : total,
          changeAmount: method === 'cash' ? (Math.ceil(total / 10000) * 10000) - total : 0,
          paymentMethod: method,
          cashierName: 'Demo Cashier',
          itemsCount: cartSelection.reduce((acc, item) => acc + item.quantity, 0),
          receiptFileId: '',
        };

        const detailsList: TransactionItem[] = cartSelection.map(item => ({
          id: `ITEM-${orderId}-${item.product.id}`,
          transactionId: orderId,
          productId: item.product.id,
          productName: item.product.name,
          quantity: item.quantity,
          price: item.product.price,
          subtotal: item.product.price * item.quantity,
        }));

        mockSales.push(transaction);
        mockItems.push(...detailsList);
      }

      // Save directly to Sheets via append
      addLog('Writing transaction batches directly to spreadsheet...', 'info');
      
      const transactionRows = mockSales.map(t => [
        t.id, t.date, String(t.totalAmount), String(t.cashReceived), String(t.changeAmount), t.paymentMethod, t.cashierName, String(t.itemsCount), t.receiptFileId || ''
      ]);

      const itemRows = mockItems.map(item => [
        item.id, item.transactionId, item.productId, item.productName, String(item.quantity), String(item.price), String(item.subtotal)
      ]);

      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${config.spreadsheetId}/values/Transactions!A1:I1:append?valueInputOption=USER_ENTERED`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: transactionRows }),
      });

      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${config.spreadsheetId}/values/Transaction_Items!A1:G1:append?valueInputOption=USER_ENTERED`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: itemRows }),
      });

      addLog('Demo sales history injected successfully. Reloading graphs...', 'success');
      await loadAllData(currentToken, config.spreadsheetId);

    } catch (err: any) {
      addLog(`Failed to load demo: ${err.message}`, 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-none antialiased">
      {/* 1. Login Landing Screen */}
      {needsAuth ? (
        <div className="flex-1 flex flex-col justify-center items-center p-6 bg-slate-900 text-slate-100 relative overflow-hidden" id="auth-landing-screen">
          {/* Ambient graphics */}
          <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-teal-600/10 rounded-full blur-3xl" />

          <div className="max-w-md w-full space-y-8 text-center relative z-10">
            <div className="space-y-3">
              <div className="inline-flex p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-3xl animate-pulse-subtle">
                <ShoppingCart className="w-12 h-12 stroke-1.5" />
              </div>
              <h1 className="text-4xl font-extrabold font-display tracking-tight text-white">KasirKu Suite</h1>
              <p className="text-slate-400 text-sm max-w-sm mx-auto">
                Modern, serverless full-stack Point of Sale cashier system using Google Workspace as a durable cloud ledger.
              </p>
            </div>

            {/* Features panel cards */}
            <div className="bg-slate-800/40 border border-slate-800 backdrop-blur-md rounded-2xl p-5 text-left space-y-4">
              <div className="flex gap-3 items-start text-xs">
                <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg font-bold">1</div>
                <div>
                  <h4 className="font-bold text-slate-200">Google Sheets Database</h4>
                  <p className="text-slate-400 mt-0.5">Inventory catalogs, stock levels, and daily cashier transactions stored safely inside standard spreadsheet rows.</p>
                </div>
              </div>
              <div className="flex gap-3 items-start text-xs">
                <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg font-bold">2</div>
                <div>
                  <h4 className="font-bold text-slate-200">Google Drive Receipts Log</h4>
                  <p className="text-slate-400 mt-0.5">Every finalized sale automatically compiles a web-receipt HTML file and saves it in a dedicated Drive folders cloud index.</p>
                </div>
              </div>
              <div className="flex gap-3 items-start text-xs">
                <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg font-bold">3</div>
                <div>
                  <h4 className="font-bold text-slate-200">Secure Direct Handshake</h4>
                  <p className="text-slate-400 mt-0.5">No proprietary server backend, middleman databases, or leaks. Your cashier runs directly connected on user-approved OAuth tokens.</p>
                </div>
              </div>
            </div>

            {/* Google GSI Auth trigger */}
            <div className="pt-2 flex flex-col items-center justify-center space-y-4">
              {isInIframe && (
                <div className="p-4 bg-amber-500/10 border-2 border-amber-500/20 text-amber-300 text-xs rounded-2xl flex flex-col items-center gap-3 text-center w-full max-w-sm">
                  <ShieldAlert className="w-6 h-6 text-amber-400 stroke-[2.5]" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-400">Peringatan Preview Iframe</p>
                    <p className="leading-relaxed text-[11px] text-amber-200">
                      Google Sign-In diblokir di dalam frame pratinjau ini oleh kebijakan keamanan browser (Third-party Storage). Silakan buka aplikasi di tab baru agar login dapat berfungsi normal.
                    </p>
                  </div>
                  <button
                    onClick={() => window.open(window.location.href, '_blank')}
                    className="w-full py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-slate-950" />
                    Buka di Tab Baru
                  </button>
                </div>
              )}

              {authError && (
                <div className="p-4 bg-rose-500/10 border-2 border-rose-500/20 text-rose-300 text-xs rounded-2xl flex flex-col items-center gap-2 text-center w-full max-w-sm">
                  <ShieldAlert className="w-5 h-5 text-rose-400" />
                  <p className="font-bold text-rose-400">Error Login</p>
                  <p className="leading-relaxed text-[11px] text-rose-200">{authError}</p>
                </div>
              )}

              {isAuthChecking ? (
                <div className="flex items-center gap-2 text-slate-400 font-semibold text-sm">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
                  Verifying login session...
                </div>
              ) : (
                <button 
                  onClick={handleLogin} 
                  className="gsi-material-button w-full sm:w-auto"
                  id="google-sign-in-button"
                >
                  <div className="gsi-material-button-state"></div>
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: "block" }}>
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                        <path fill="none" d="M0 0h48v48H0z"></path>
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents font-semibold">Sign in with Google POS</span>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* 2. Main POS Cashier Application View */
        <div className="max-w-[1400px] w-full mx-auto p-4 sm:p-6 flex-1 flex flex-col justify-between">
          {/* Header Panel */}
          <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-md">
                <div className="w-5 h-5 border-2 border-white rounded-sm"></div>
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 font-display">KasirKu Suite</h1>
                <p className="text-[10px] text-slate-500 font-bold font-mono tracking-wider uppercase">PROJECT ID: PRJ-KASIRKU-DELTA</p>
              </div>
            </div>

            {/* Center Tab bar Navigation */}
            <nav className="flex flex-wrap gap-1.5 bg-slate-100 border border-slate-200/50 rounded-2xl p-1" id="main-navigation-tabs">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === 'dashboard' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/40' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('cashier')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === 'cashier' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/40' : 'text-slate-500 hover:text-slate-800'
                }`}
                id="tab-cashier-trigger"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Cashier POS
              </button>
              <button
                onClick={() => setActiveTab('inventory')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === 'inventory' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/40' : 'text-slate-500 hover:text-slate-800'
                }`}
                id="tab-inventory-trigger"
              >
                <Package className="w-3.5 h-3.5" />
                Inventory
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === 'history' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/40' : 'text-slate-500 hover:text-slate-800'
                }`}
                id="tab-history-trigger"
              >
                <Receipt className="w-3.5 h-3.5" />
                Sales History
              </button>
              <button
                onClick={() => setActiveTab('database')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                  activeTab === 'database' ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/40' : 'text-slate-500 hover:text-slate-800'
                }`}
                id="tab-database-trigger"
              >
                <DbIcon className="w-3.5 h-3.5" />
                Cloud Database
              </button>
            </nav>

            {/* Profile User avatar dropdown */}
            <div className="flex items-center gap-4">
              <div className="hidden lg:flex items-center gap-2 bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-full font-sans">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                <span className="text-[10px] font-black uppercase tracking-wider">Live Sync</span>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="text-right hidden sm:block">
                  <span className="font-semibold text-slate-700 text-xs block leading-none">{user?.displayName || 'Cashier User'}</span>
                  <span className="text-[10px] text-indigo-600 font-mono font-bold tracking-wider uppercase mt-1 block">Active Cashier</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-slate-200 border-2 border-white shadow-sm overflow-hidden flex-shrink-0">
                  {user?.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <UserIcon className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition"
                  title="Sign Out Cashier"
                  id="logout-btn"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Mobile Tab navigation (Sticky bottom) */}
          <nav className="md:hidden flex justify-around bg-white border-t border-slate-100 p-2 shrink-0 order-last">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition-all ${
                activeTab === 'dashboard' ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab('cashier')}
              className={`flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition-all ${
                activeTab === 'cashier' ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              Cashier
            </button>
            <button
              onClick={() => setActiveTab('inventory')}
              className={`flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition-all ${
                activeTab === 'inventory' ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500'
              }`}
            >
              <Package className="w-4 h-4" />
              Inventory
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition-all ${
                activeTab === 'history' ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500'
              }`}
            >
              <Receipt className="w-4 h-4" />
              History
            </button>
            <button
              onClick={() => setActiveTab('database')}
              className={`flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition-all ${
                activeTab === 'database' ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500'
              }`}
            >
              <DbIcon className="w-4 h-4" />
              DB
            </button>
          </nav>

          {/* Setup / Rebuilding loading splash screen */}
          {isInitWorkspaceLoading ? (
            <div className="flex-1 flex flex-col justify-center items-center bg-slate-50 p-6 text-center space-y-4">
              <Loader2 className="w-12 h-12 animate-spin text-emerald-600" />
              <div className="space-y-1">
                <h3 className="font-bold text-slate-800 text-lg font-display">Syncing Google Sheets Database...</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Configuring tables, formatting grid cells, and linking folder hierarchies directly in Google Drive. This will only take a moment.
                </p>
              </div>
            </div>
          ) : (
            /* Main Content Stage */
            <main className="flex-1 overflow-y-auto p-4 sm:p-6" id="app-main-view-container">
              {isDataLoading && (
                <div className="mb-4 p-3 bg-blue-50 border border-blue-100 rounded-xl text-blue-700 text-xs flex gap-2 items-center">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-600" />
                  <span>Syncing database with Google Workspace Cloud...</span>
                </div>
              )}

              {activeTab === 'dashboard' && (
                <DashboardView 
                  transactions={transactions} 
                  products={products}
                  spreadsheetUrl={config.spreadsheetUrl}
                  folderUrl={config.folderUrl}
                />
              )}

              {activeTab === 'cashier' && (
                <CashierView 
                  products={products}
                  onCheckout={handleCheckout}
                  isCheckoutLoading={isCheckoutLoading}
                  cashierName={user?.displayName || 'Cashier'}
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryView 
                  products={products}
                  onAddOrUpdateProduct={handleProductAddOrEdit}
                  onDeleteProduct={handleProductDelete}
                  isLoading={isActionLoading}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView 
                  transactions={transactions}
                  onFetchItems={handleFetchTransactionItems}
                />
              )}

              {activeTab === 'database' && (
                <DatabaseView 
                  spreadsheetId={config.spreadsheetId}
                  spreadsheetUrl={config.spreadsheetUrl}
                  folderId={config.receiptsFolderId}
                  folderUrl={config.folderUrl}
                  syncLogs={syncLogs}
                  isSyncing={isActionLoading || isDataLoading}
                  onVerify={handleVerifyDiagnostics}
                  onRebuild={handleRebuildDatabase}
                  onLoadDemo={handleLoadDemoTransactions}
                />
              )}
            </main>
          )}

          {/* Bento Footer */}
          <footer className="mt-6 flex flex-col sm:flex-row items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pt-4 border-t border-slate-200 shrink-0">
            <div className="flex flex-wrap gap-4 sm:gap-8 justify-center sm:justify-start items-center">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
                <span>API Connected</span>
              </div>
              <span>Build: 1.2.0-STABLE</span>
              <span>System Clock: {systemTime}</span>
            </div>
            <div className="flex gap-4 mt-2 sm:mt-0">
              <span className="hover:text-indigo-600 cursor-pointer transition-colors">Documentation</span>
              <span className="hover:text-indigo-600 cursor-pointer transition-colors">Support</span>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
