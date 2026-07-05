import { 
  Database, 
  FileSpreadsheet, 
  FolderClosed, 
  RefreshCw, 
  Trash2, 
  PlusCircle, 
  Terminal, 
  CheckCircle,
  AlertCircle,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { SyncLog } from '../types';

interface DatabaseViewProps {
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  folderId: string | null;
  folderUrl: string | null;
  syncLogs: SyncLog[];
  isSyncing: boolean;
  onVerify: () => Promise<void>;
  onRebuild: () => Promise<void>;
  onLoadDemo: () => Promise<void>;
}

export default function DatabaseView({
  spreadsheetId,
  spreadsheetUrl,
  folderId,
  folderUrl,
  syncLogs,
  isSyncing,
  onVerify,
  onRebuild,
  onLoadDemo,
}: DatabaseViewProps) {

  const handleRebuildClick = () => {
    const confirmed = window.confirm(
      'WARNING: This will completely CLEAR all rows in your current "Products", "Transactions", and "Transaction_Items" Google sheets, and seed the products with default demo items. Are you absolutely sure you want to rebuild?'
    );
    if (confirmed) {
      onRebuild();
    }
  };

  const handleLoadDemoClick = () => {
    const confirmed = window.confirm(
      'Would you like to seed 12 realistic past sales transactions in the Google Sheets database to populate the dashboard analytics charts?'
    );
    if (confirmed) {
      onLoadDemo();
    }
  };

  return (
    <div className="space-y-6 font-sans" id="database-diagnostics-view">
      {/* Diagnostics Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Connection status card */}
        <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm space-y-4 md:col-span-2">
          <div className="flex justify-between items-center pb-3 border-b-2 border-slate-100">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-600 stroke-[2.5]" />
              <h3 className="font-black text-slate-900 font-display">Cloud Sync Configuration</h3>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle className="w-3.5 h-3.5" />
              Connected
            </span>
          </div>

          <div className="space-y-3">
            {/* Google Sheets Line */}
            <div className="p-3.5 bg-slate-50 border-2 border-slate-150 rounded-2xl flex flex-col sm:flex-row justify-between sm:items-center gap-2">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-[10px] text-slate-400 uppercase tracking-widest">Sheets Database File</h4>
                  <p className="font-mono text-xs text-slate-800 font-bold truncate max-w-[200px] sm:max-w-xs">{spreadsheetId || 'Loading...'}</p>
                </div>
              </div>
              {spreadsheetUrl && (
                <a
                  href={spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-indigo-700 hover:text-indigo-800 font-bold bg-indigo-50/50 hover:bg-indigo-50 px-3.5 py-2 rounded-xl border-2 border-indigo-150 transition"
                >
                  Open Sheets
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Google Drive Line */}
            <div className="p-3.5 bg-slate-50 border-2 border-slate-150 rounded-2xl flex flex-col sm:flex-row justify-between sm:items-center gap-2">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 text-blue-750 rounded-xl border border-blue-200">
                  <FolderClosed className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-[10px] text-slate-400 uppercase tracking-widest">Drive Receipts Folder</h4>
                  <p className="font-mono text-xs text-slate-800 font-bold truncate max-w-[200px] sm:max-w-xs">{folderId || 'Loading...'}</p>
                </div>
              </div>
              {folderUrl && (
                <a
                  href={folderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-800 font-bold bg-blue-50/50 hover:bg-blue-50 px-3.5 py-2 rounded-xl border-2 border-blue-150 transition"
                >
                  Open Folder
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Database Quick Actions */}
        <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm space-y-4">
          <h3 className="font-black text-slate-900 font-display pb-3 border-b-2 border-slate-100">Database Tools</h3>
          <div className="flex flex-col gap-2.5">
            <button
              onClick={onVerify}
              disabled={isSyncing}
              className="w-full py-2.5 px-4 text-left hover:bg-slate-50 border-2 border-slate-200 active:bg-slate-100 rounded-xl font-bold text-xs text-slate-700 flex justify-between items-center transition"
            >
              <span className="flex items-center gap-2">
                <RefreshCw className={`w-4 h-4 text-slate-500 ${isSyncing ? 'animate-spin' : ''}`} />
                Verify Connection Status
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>

            <button
              onClick={handleLoadDemoClick}
              disabled={isSyncing}
              className="w-full py-2.5 px-4 text-left hover:bg-indigo-50 border-2 border-indigo-150 rounded-xl font-bold text-xs text-indigo-700 flex justify-between items-center transition"
            >
              <span className="flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-indigo-600" />
                Seed Demo Sales Transactions
              </span>
              <ChevronRight className="w-4 h-4 text-indigo-400" />
            </button>

            <button
              onClick={handleRebuildClick}
              disabled={isSyncing}
              className="w-full py-2.5 px-4 text-left hover:bg-rose-50 border-2 border-rose-150 rounded-xl font-bold text-xs text-rose-800 flex justify-between items-center transition"
            >
              <span className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600" />
                Rebuild Sheets Database
              </span>
              <ChevronRight className="w-4 h-4 text-rose-400" />
            </button>
          </div>
        </div>
      </div>

      {/* Terminal Activity Log */}
      <div className="bg-slate-900 text-slate-200 rounded-3xl shadow-md overflow-hidden flex flex-col border-2 border-slate-950" id="terminal-sync-logs">
        <div className="bg-slate-950 p-4 border-b border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Terminal className="w-4.5 h-4.5 text-indigo-400" />
            <h4 className="font-bold font-mono text-[10px] uppercase tracking-widest text-slate-400">Activity Sync Log Console</h4>
          </div>
          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
        </div>

        <div className="p-4 h-64 overflow-y-auto font-mono text-[11px] leading-relaxed space-y-2 select-text selection:bg-indigo-700 selection:text-white">
          {syncLogs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500 text-xs">
              Waiting for activities to begin...
            </div>
          ) : (
            syncLogs.map((log, index) => (
              <div key={index} className="flex gap-2 items-start">
                <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                {log.type === 'success' && (
                  <span className="text-emerald-400 shrink-0">[SUCCESS]</span>
                )}
                {log.type === 'error' && (
                  <span className="text-rose-400 shrink-0">[ERROR]</span>
                )}
                {log.type === 'info' && (
                  <span className="text-blue-400 shrink-0">[INFO]</span>
                )}
                <span className={`${
                  log.type === 'success' ? 'text-emerald-100' :
                  log.type === 'error' ? 'text-rose-100 font-semibold' :
                  'text-slate-300'
                }`}>{log.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
