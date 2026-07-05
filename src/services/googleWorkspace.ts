import { Product, Transaction, TransactionItem } from '../types';

interface DriveFile {
  id: string;
  name: string;
  webViewLink?: string;
}

// Helper to handle API fetch requests with authorization
async function googleFetch(url: string, accessToken: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  headers.set('Content-Type', 'application/json');

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google API error (${res.status}): ${errText || res.statusText}`);
  }
  return res.json();
}

// 1. Search Google Drive for a file or folder
export async function searchDrive(
  accessToken: string,
  q: string,
  fields = 'files(id, name, webViewLink)'
): Promise<DriveFile[]> {
  const query = encodeURIComponent(q);
  const data = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=${encodeURIComponent(fields)}`,
    accessToken
  );
  return data.files || [];
}

// 2. Create a folder in Google Drive
export async function createDriveFolder(accessToken: string, name: string): Promise<string> {
  const body = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  const data = await googleFetch('https://www.googleapis.com/drive/v3/files', accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return data.id;
}

// 3. Find or Create Spreadsheet Database
export async function findOrCreateDatabaseSpreadsheet(
  accessToken: string,
  onLog?: (msg: string, type?: 'success' | 'info' | 'error') => void
): Promise<{ id: string; url: string }> {
  onLog?.('Searching for existing database spreadsheet in Google Drive...', 'info');
  const files = await searchDrive(
    accessToken,
    "name='KasirKu_Suite_Database' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
  );

  if (files.length > 0) {
    const file = files[0];
    onLog?.(`Found existing database spreadsheet! ID: ${file.id}`, 'success');
    return { id: file.id, url: file.webViewLink || `https://docs.google.com/spreadsheets/d/${file.id}` };
  }

  onLog?.('Spreadsheet not found. Creating a new spreadsheet database...', 'info');

  // Create the spreadsheet structure with initial sheet names
  const body = {
    properties: {
      title: 'KasirKu_Suite_Database',
    },
    sheets: [
      { properties: { title: 'Products' } },
      { properties: { title: 'Transactions' } },
      { properties: { title: 'Transaction_Items' } },
    ],
  };

  const sheetData = await googleFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const spreadsheetId = sheetData.spreadsheetId;
  const spreadsheetUrl = sheetData.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;

  onLog?.(`Created database spreadsheet! ID: ${spreadsheetId}`, 'success');

  // Seed the Products sheet with some initial products
  onLog?.('Seeding Products sheet with initial demo products...', 'info');
  const initialProducts = [
    ['id', 'name', 'category', 'price', 'stock', 'imageUrl', 'sku'],
    ['P001', 'Nasi Goreng Spesial', 'Food', '25000', '50', 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=300', 'FOOD-NASIGOR'],
    ['P002', 'Mie Goreng KasirKu', 'Food', '18000', '40', 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=300', 'FOOD-MIEGOR'],
    ['P003', 'Es Teh Manis', 'Drink', '5000', '100', 'https://images.unsplash.com/photo-1497534446932-c925b458314e?w=300', 'DRK-ESTEH'],
    ['P004', 'Kopi Susu Aren', 'Drink', '15000', '60', 'https://images.unsplash.com/photo-1507133750040-4a8f57021571?w=300', 'DRK-KOPIAREN'],
    ['P005', 'Kentang Goreng', 'Snack', '12000', '35', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300', 'SNC-FRIES'],
    ['P006', 'Roti Bakar Cokelat', 'Snack', '15000', '25', 'https://images.unsplash.com/photo-1584776296944-ab6fb57b0bdd?w=300', 'SNC-TOAST'],
  ];

  await writeSheetValues(accessToken, spreadsheetId, 'Products!A1', initialProducts);

  // Initialize header rows for Transactions and Transaction_Items
  onLog?.('Initializing header rows for Transactions and Items...', 'info');
  await writeSheetValues(accessToken, spreadsheetId, 'Transactions!A1', [[
    'id', 'date', 'totalAmount', 'cashReceived', 'changeAmount', 'paymentMethod', 'cashierName', 'itemsCount', 'receiptFileId'
  ]]);

  await writeSheetValues(accessToken, spreadsheetId, 'Transaction_Items!A1', [[
    'id', 'transactionId', 'productId', 'productName', 'quantity', 'price', 'subtotal'
  ]]);

  // Set nice styling for headers (bold, frozen rows, light green background)
  try {
    onLog?.('Applying visual formatting to spreadsheet headers...', 'info');
    await formatSpreadsheetHeaders(accessToken, spreadsheetId, sheetData.sheets);
  } catch (err) {
    console.warn('Formatting spreadsheet failed', err);
  }

  return { id: spreadsheetId, url: spreadsheetUrl };
}

// 4. Find or Create Receipts Folder in Google Drive
export async function findOrCreateReceiptsFolder(
  accessToken: string,
  onLog?: (msg: string, type?: 'success' | 'info' | 'error') => void
): Promise<{ id: string; url: string }> {
  onLog?.('Searching for "KasirKu_Receipts" folder in Google Drive...', 'info');
  const files = await searchDrive(
    accessToken,
    "name='KasirKu_Receipts' and mimeType='application/vnd.google-apps.folder' and trashed=false"
  );

  if (files.length > 0) {
    const folder = files[0];
    onLog?.(`Found existing receipts folder! ID: ${folder.id}`, 'success');
    return { id: folder.id, url: folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}` };
  }

  onLog?.('Receipts folder not found. Creating a new folder...', 'info');
  const folderId = await createDriveFolder(accessToken, 'KasirKu_Receipts');
  onLog?.(`Created receipts folder! ID: ${folderId}`, 'success');

  // Let's make it public/accessible or fetch webViewLink
  const fileData = await googleFetch(`https://www.googleapis.com/drive/v3/files/${folderId}?fields=webViewLink`, accessToken);

  return { id: folderId, url: fileData.webViewLink || `https://drive.google.com/drive/folders/${folderId}` };
}

// 5. Fetch Products from Spreadsheet
export async function fetchProducts(accessToken: string, spreadsheetId: string): Promise<Product[]> {
  const data = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Products!A2:G500`,
    accessToken
  );

  const rows = data.values || [];
  return rows.map((row: any) => ({
    id: row[0] || '',
    name: row[1] || '',
    category: row[2] || 'Uncategorized',
    price: Number(row[3]) || 0,
    stock: Number(row[4]) || 0,
    imageUrl: row[5] || '',
    sku: row[6] || '',
  }));
}

// 6. Save (overwrite) all products in the Product list
export async function saveAllProducts(
  accessToken: string,
  spreadsheetId: string,
  products: Product[]
): Promise<void> {
  const rows = [
    ['id', 'name', 'category', 'price', 'stock', 'imageUrl', 'sku'],
    ...products.map(p => [p.id, p.name, p.category, String(p.price), String(p.stock), p.imageUrl || '', p.sku || '']),
  ];

  // We clear Products!A1:G500 first to prevent stale rows
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Products!A1:G500:clear`,
    accessToken,
    { method: 'POST' }
  );

  await writeSheetValues(accessToken, spreadsheetId, 'Products!A1', rows);
}

// 7. Write a new product (Append or update)
export async function addOrUpdateProduct(
  accessToken: string,
  spreadsheetId: string,
  product: Product,
  isEdit: boolean
): Promise<void> {
  const products = await fetchProducts(accessToken, spreadsheetId);
  if (isEdit) {
    const index = products.findIndex(p => p.id === product.id);
    if (index !== -1) {
      products[index] = product;
    } else {
      products.push(product);
    }
  } else {
    products.push(product);
  }
  await saveAllProducts(accessToken, spreadsheetId, products);
}

// 8. Delete a product
export async function deleteProduct(
  accessToken: string,
  spreadsheetId: string,
  productId: string
): Promise<void> {
  const products = await fetchProducts(accessToken, spreadsheetId);
  const filtered = products.filter(p => p.id !== productId);
  await saveAllProducts(accessToken, spreadsheetId, filtered);
}

// 9. Record Transaction and Items to Google Sheets
export async function recordTransaction(
  accessToken: string,
  spreadsheetId: string,
  transaction: Transaction,
  items: TransactionItem[],
  receiptsFolderId: string
): Promise<string> {
  // Generate HTML Receipt content and upload to Drive
  const receiptUrl = await uploadReceiptToDrive(accessToken, transaction, items, receiptsFolderId);

  // Record Transaction row
  const transactionRow = [
    transaction.id,
    transaction.date,
    String(transaction.totalAmount),
    String(transaction.cashReceived),
    String(transaction.changeAmount),
    transaction.paymentMethod,
    transaction.cashierName,
    String(transaction.itemsCount),
    transaction.receiptFileId || '',
  ];

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A1:I1:append?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: [transactionRow] }),
    }
  );

  // Record Transaction Items rows
  const itemRows = items.map(item => [
    item.id,
    item.transactionId,
    item.productId,
    item.productName,
    String(item.quantity),
    String(item.price),
    String(item.subtotal),
  ]);

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transaction_Items!A1:G1:append?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: itemRows }),
    }
  );

  // Update Inventory Stocks for items bought
  try {
    const products = await fetchProducts(accessToken, spreadsheetId);
    let updated = false;
    items.forEach(item => {
      const p = products.find(prod => prod.id === item.productId);
      if (p) {
        p.stock = Math.max(0, p.stock - item.quantity);
        updated = true;
      }
    });
    if (updated) {
      await saveAllProducts(accessToken, spreadsheetId, products);
    }
  } catch (err) {
    console.error('Failed to update product stock:', err);
  }

  return receiptUrl;
}

// 10. Fetch Transaction History
export async function fetchTransactions(accessToken: string, spreadsheetId: string): Promise<Transaction[]> {
  const data = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A2:I1000`,
    accessToken
  );
  const rows = data.values || [];
  return rows.map((row: any) => ({
    id: row[0] || '',
    date: row[1] || '',
    totalAmount: Number(row[2]) || 0,
    cashReceived: Number(row[3]) || 0,
    changeAmount: Number(row[4]) || 0,
    paymentMethod: (row[5] as any) || 'cash',
    cashierName: row[6] || 'System',
    itemsCount: Number(row[7]) || 0,
    receiptFileId: row[8] || '',
    receiptUrl: row[8] ? `https://drive.google.com/file/d/${row[8]}/view` : undefined,
  })).reverse(); // Newest first
}

// 11. Fetch items belonging to a transaction
export async function fetchTransactionItems(accessToken: string, spreadsheetId: string, transactionId: string): Promise<TransactionItem[]> {
  const data = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transaction_Items!A2:G5000`,
    accessToken
  );
  const rows = data.values || [];
  const items = rows.map((row: any) => ({
    id: row[0] || '',
    transactionId: row[1] || '',
    productId: row[2] || '',
    productName: row[3] || '',
    quantity: Number(row[4]) || 0,
    price: Number(row[5]) || 0,
    subtotal: Number(row[6]) || 0,
  }));
  return items.filter(item => item.transactionId === transactionId);
}

// 12. Helper to write values directly to a range
async function writeSheetValues(accessToken: string, spreadsheetId: string, range: string, values: string[][]) {
  const body = { values };
  return googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify(body),
    }
  );
}

// 13. Apply nice design formatting to sheets
async function formatSpreadsheetHeaders(accessToken: string, spreadsheetId: string, sheets: any[]) {
  const requests = sheets.map(sheet => {
    const sheetId = sheet.properties.sheetId;
    return [
      {
        // Bold headers
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 0,
            endRowIndex: 1,
            startColumnIndex: 0,
          },
          cell: {
            userEnteredFormat: {
              textFormat: { bold: true, fontSize: 10, fontFamily: 'Roboto' },
              backgroundColor: { red: 0.88, green: 0.95, blue: 0.88 }, // Soft Mint
              horizontalAlignment: 'CENTER',
            },
          },
          fields: 'userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)',
        },
      },
      {
        // Freeze header row
        updateSheetProperties: {
          properties: {
            sheetId,
            gridProperties: { frozenRowCount: 1 },
          },
          fields: 'gridProperties.frozenRowCount',
        },
      },
      {
        // Auto-resize columns
        autoResizeDimensions: {
          dimensions: {
            sheetId,
            dimension: 'COLUMNS',
            startIndex: 0,
            endIndex: 10,
          },
        },
      },
    ];
  }).flat();

  await googleFetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ requests }),
  });
}

// 14. Upload generated beautiful HTML receipt to Google Drive
async function uploadReceiptToDrive(
  accessToken: string,
  transaction: Transaction,
  items: TransactionItem[],
  folderId: string
): Promise<string> {
  const receiptTitle = `Receipt-${transaction.id}.html`;

  const itemRowsHtml = items
    .map(
      item => `
    <tr>
      <td style="padding: 8px 0; border-bottom: 1px dashed #e2e8f0; font-family: sans-serif;">
        <div style="font-weight: 500;">${item.productName}</div>
        <div style="font-size: 12px; color: #718096;">${item.quantity} x Rp ${item.price.toLocaleString()}</div>
      </td>
      <td style="text-align: right; padding: 8px 0; border-bottom: 1px dashed #e2e8f0; font-weight: 500; font-family: sans-serif;">
        Rp ${item.subtotal.toLocaleString()}
      </td>
    </tr>`
    )
    .join('');

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Receipt - ${transaction.id}</title>
</head>
<body style="margin: 0; padding: 20px; font-family: 'Inter', sans-serif; background-color: #f7fafc; color: #2d3748;">
  <div style="max-width: 400px; margin: 0 auto; background: #ffffff; padding: 24px; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
    <div style="text-align: center; margin-bottom: 20px;">
      <h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #2f855a; letter-spacing: -0.5px;">KasirKu Suite</h1>
      <p style="margin: 4px 0 0; font-size: 14px; color: #718096;">Modern Digital Receipt</p>
    </div>
    
    <div style="border-top: 2px solid #e2e8f0; border-bottom: 2px solid #e2e8f0; padding: 12px 0; margin-bottom: 20px; font-size: 13px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span style="color: #718096;">Receipt ID:</span>
        <strong style="font-family: monospace;">${transaction.id}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
        <span style="color: #718096;">Date / Time:</span>
        <span>${new Date(transaction.date).toLocaleString('id-ID')}</span>
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span style="color: #718096;">Cashier:</span>
        <span>${transaction.cashierName}</span>
      </div>
    </div>

    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
      <thead>
        <tr>
          <th style="text-align: left; padding-bottom: 8px; border-bottom: 1px solid #cbd5e0; color: #4a5568; font-size: 12px; text-transform: uppercase;">Item</th>
          <th style="text-align: right; padding-bottom: 8px; border-bottom: 1px solid #cbd5e0; color: #4a5568; font-size: 12px; text-transform: uppercase;">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        ${itemRowsHtml}
      </tbody>
    </table>

    <div style="margin-top: 10px; font-size: 14px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-weight: 700; font-size: 16px; border-top: 1px solid #e2e8f0; padding-top: 10px;">
        <span>Total Amount:</span>
        <span style="color: #2f855a;">Rp ${transaction.totalAmount.toLocaleString()}</span>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #4a5568;">
        <span>Cash Paid:</span>
        <span>Rp ${transaction.cashReceived.toLocaleString()}</span>
      </div>
      <div style="display: flex; justify-content: space-between; color: #4a5568;">
        <span>Change:</span>
        <span>Rp ${transaction.changeAmount.toLocaleString()}</span>
      </div>
    </div>

    <div style="border-top: 1px dashed #cbd5e0; margin-top: 24px; padding-top: 16px; text-align: center; font-size: 12px; color: #a0aec0;">
      <p style="margin: 0;">Payment via: <strong style="text-transform: uppercase;">${transaction.paymentMethod}</strong></p>
      <p style="margin: 4px 0 0;">Thank you for shopping with us!</p>
      <p style="margin: 12px 0 0; font-family: monospace; font-size: 10px;">KasirKu POS Cloud Platform</p>
    </div>
  </div>
</body>
</html>
  `;

  // Drive API multipart upload
  const boundary = '314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--\r\n`;

  const metadata = {
    name: receiptTitle,
    mimeType: 'text/html',
    parents: [folderId],
  };

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: text/html; charset=UTF-8\r\n\r\n' +
    htmlContent +
    closeDelimiter;

  const headers = new Headers();
  headers.set('Authorization', `Bearer ${accessToken}`);
  headers.set('Content-Type', `multipart/related; boundary=${boundary}`);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers,
      body: multipartRequestBody,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Drive Upload API error (${uploadRes.status}): ${errText}`);
  }

  const uploadData = await uploadRes.json();
  transaction.receiptFileId = uploadData.id;

  // Set permissions to anyone with link can view (so user can click the receiptUrl to open it!)
  try {
    await fetch(`https://www.googleapis.com/drive/v3/files/${uploadData.id}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    });
  } catch (err) {
    console.warn('Failed to make receipt public', err);
  }

  return uploadData.webViewLink || `https://drive.google.com/file/d/${uploadData.id}/view`;
}
