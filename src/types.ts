export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  imageUrl?: string;
  sku?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Transaction {
  id: string;
  date: string;
  totalAmount: number;
  cashReceived: number;
  changeAmount: number;
  paymentMethod: 'cash' | 'qris' | 'card';
  cashierName: string;
  itemsCount: number;
  receiptFileId?: string;
  receiptUrl?: string;
}

export interface TransactionItem {
  id: string;
  transactionId: string;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface SyncLog {
  timestamp: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface WorkspaceConfig {
  spreadsheetId: string | null;
  receiptsFolderId: string | null;
  spreadsheetUrl: string | null;
  folderUrl: string | null;
}
