"use client";

import { useState, useEffect } from "react";
import AdminGuard from "@/components/auth/AdminGuard";
import ConfirmDeleteModal from "@/components/ui/ConfirmDeleteModal";
import {
  Database,
  Download,
  HardDrive,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FileJson,
  Trash2,
  ShieldCheck,
  FolderArchive,
  ArrowDownToLine,
  Layers,
  Sparkles,
  FolderOpen,
} from "lucide-react";

interface BackupItem {
  filename: string;
  name: string;
  createdAt: string;
  scope: "full" | "daily" | "weekly" | "monthly";
  totalCollections: number;
  totalDocuments: number;
  sizeBytes: number;
  formattedSize: string;
  timeCategory: "daily" | "weekly" | "monthly" | "older";
  isFolder?: boolean;
}

export default function BackupPage() {
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [directDownloading, setDirectDownloading] = useState(false);
  const [selectedScope, setSelectedScope] = useState<"full" | "daily" | "weekly" | "monthly">("full");
  const [activeTab, setActiveTab] = useState<"all" | "daily" | "weekly" | "monthly">("all");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [backupDir, setBackupDir] = useState<string>("Documents \\ My TEC Backups");

  // Delete modal state
  const [itemToDelete, setItemToDelete] = useState<BackupItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchBackups = async (filter = activeTab) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/backup?filter=${filter}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setBackups(data.backups || []);
        if (data.backupDirectory) {
          setBackupDir(data.backupDirectory);
        }
      }
    } catch (err: any) {
      console.error("Failed to load backups:", err);
      setFeedback({ type: "error", text: "Could not load local backup records." });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenFolder = async () => {
    try {
      await fetch("/api/backup/open-folder", { method: "POST" });
    } catch (e) {
      console.error("Failed to open backup folder:", e);
    }
  };

  useEffect(() => {
    fetchBackups(activeTab);
  }, [activeTab]);

  // Create a new backup and store it locally
  const handleCreateBackup = async () => {
    try {
      setCreating(true);
      setFeedback(null);

      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: selectedScope }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate database backup");

      setFeedback({
        type: "success",
        text: `Backup created successfully! File: ${data.backup?.filename} (${data.backup?.totalDocuments} records saved).`,
      });

      // Automatically trigger download of the newly created file to the computer
      if (data.backup?.filename) {
        window.location.href = `/api/backup/download?file=${encodeURIComponent(data.backup.filename)}`;
      }

      fetchBackups(activeTab);
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Failed to create database backup" });
    } finally {
      setCreating(false);
    }
  };

  // Instant direct live download
  const handleInstantLiveDownload = async () => {
    try {
      setDirectDownloading(true);
      setFeedback(null);
      window.location.href = "/api/backup/download";
      setFeedback({
        type: "success",
        text: "Database live snapshot generated and download started to your computer!",
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: "Failed to download backup." });
    } finally {
      setTimeout(() => setDirectDownloading(false), 2000);
    }
  };

  // Delete backup
  const handleDeleteBackup = async () => {
    if (!itemToDelete) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/backup/${encodeURIComponent(itemToDelete.filename)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete backup");

      setFeedback({ type: "success", text: `Backup "${itemToDelete.name}" deleted successfully.` });
      setItemToDelete(null);
      fetchBackups(activeTab);
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message || "Failed to delete backup" });
    } finally {
      setIsDeleting(false);
    }
  };

  const lastBackup = backups.length > 0 ? backups[0] : null;

  return (
    <AdminGuard pageTitle="Database Backup & Data Protection">
      <div className="space-y-6 pb-12">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Admin Data Security
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                MongoDB Atlas Active
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Database Backup & Recovery</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Download complete offline database copies to your local PC. Filter snapshots by Day, Week, or Month.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleOpenFolder}
              className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-all border border-slate-200 shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Open Backups Folder in Windows Explorer"
            >
              <FolderOpen className="w-4 h-4 text-slate-500" />
              <span className="hidden sm:inline">Open Folder</span>
            </button>

            <button
              onClick={handleInstantLiveDownload}
              disabled={directDownloading}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
            >
              <ArrowDownToLine className="w-4 h-4" />
              <span>{directDownloading ? "Preparing Download..." : "Instant Live Download"}</span>
            </button>

            <button
              onClick={() => fetchBackups(activeTab)}
              disabled={loading}
              className="p-2.5 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 rounded-xl border border-slate-200 shadow-xs transition-all"
              title="Refresh Backups List"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-indigo-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-4 rounded-xl border flex items-start justify-between text-xs transition-all ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="font-medium leading-relaxed">{feedback.text}</span>
            </div>
            <button
              onClick={() => setFeedback(null)}
              className="text-slate-400 hover:text-slate-600 font-bold ml-4"
            >
              ✕
            </button>
          </div>
        )}

        {/* 3 Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Last Backup Taken
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {lastBackup ? new Date(lastBackup.createdAt).toLocaleDateString() : "Never"}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {lastBackup ? new Date(lastBackup.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "No backups yet"}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Available Backups
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {backups.length} Saved {backups.length === 1 ? "Snapshot" : "Snapshots"}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[220px]" title={backupDir}>
                Location: {backupDir}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <FolderArchive className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Database Protection
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">17 Collections</p>
              <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Students, Payments, Attendance & More</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Create Backup Action Panel */}
        <div className="bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-indigo-700/40">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-300" />
              <span className="text-xs font-semibold text-indigo-200 uppercase tracking-wider">
                Create & Download New Backup
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-white mt-1">
              Save an Offline Backup to this Computer
            </h2>
            <p className="text-xs text-indigo-100/80 mt-1 leading-relaxed">
              Generate a secure, formatted JSON snapshot of all center databases. The backup will be saved locally on this machine and downloaded to your Downloads folder.
            </p>

            {/* Scope Selection */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: "full", label: "Full Backup", desc: "All 17 Collections" },
                { id: "daily", label: "Daily Snapshot", desc: "Today's Ledger Copy" },
                { id: "weekly", label: "Weekly Archive", desc: "Weekly Data Point" },
                { id: "monthly", label: "Monthly Snapshot", desc: "Monthly State Copy" },
              ].map((scope) => (
                <button
                  key={scope.id}
                  type="button"
                  onClick={() => setSelectedScope(scope.id as any)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedScope === scope.id
                      ? "bg-white text-slate-900 border-white shadow-md font-semibold"
                      : "bg-indigo-950/40 text-indigo-100 border-indigo-700/60 hover:bg-indigo-950/70"
                  }`}
                >
                  <div className="text-xs font-bold">{scope.label}</div>
                  <div className={`text-[10px] mt-0.5 ${selectedScope === scope.id ? "text-slate-500" : "text-indigo-300"}`}>
                    {scope.desc}
                  </div>
                </button>
              ))}
            </div>

            {/* Action Trigger */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={handleCreateBackup}
                disabled={creating}
                className="px-5 py-3 bg-white hover:bg-indigo-50 text-indigo-900 disabled:opacity-60 rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                {creating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-indigo-700" />
                    <span>Extracting Database Records...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-indigo-700" />
                    <span>Download {selectedScope.toUpperCase()} Backup (.json)</span>
                  </>
                )}
              </button>

              <span className="text-xs text-indigo-200/70">
                Auto-saves to `backups/` and triggers browser download
              </span>
            </div>
          </div>
        </div>

        {/* Backups List Section */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          {/* Tabs Filter Bar */}
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-xl border border-slate-200/60 self-start">
              {[
                { id: "all", label: "All Backups" },
                { id: "daily", label: "Daily (Today)" },
                { id: "weekly", label: "Weekly (Last 7d)" },
                { id: "monthly", label: "Monthly (Last 30d)" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-white text-slate-900 shadow-xs border border-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="text-xs text-slate-400 font-medium">
              Showing {backups.length} local {backups.length === 1 ? "backup" : "backups"}
            </span>
          </div>

          {/* List Content */}
          {loading ? (
            <div className="py-16 text-center text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
              <p className="text-xs font-medium">Scanning local backups directory...</p>
            </div>
          ) : backups.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <Database className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">No backups found in this category</p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Click "Download Backup" above to generate your first offline snapshot.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {backups.map((item) => (
                <div
                  key={item.filename}
                  className="p-4 hover:bg-slate-50/70 transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 border border-slate-200/60 group-hover:bg-indigo-50 group-hover:text-indigo-600 group-hover:border-indigo-200 transition-colors">
                      {item.isFolder ? <FolderArchive className="w-5 h-5" /> : <FileJson className="w-5 h-5" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{item.name}</h4>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                            item.scope === "daily"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : item.scope === "weekly"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : item.scope === "monthly"
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {item.scope}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-400">
                        <span className="flex items-center gap-1 text-slate-500">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span>•</span>
                        <span>{item.formattedSize}</span>
                        <span>•</span>
                        <span>{item.totalCollections} Collections</span>
                        <span>•</span>
                        <span>{item.totalDocuments} Records</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {!item.isFolder && (
                      <a
                        href={`/api/backup/download?file=${encodeURIComponent(item.filename)}`}
                        download={item.filename}
                        className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition-all border border-indigo-200 flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                    )}

                    <button
                      onClick={() => setItemToDelete(item)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                      title="Delete Backup File"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Security & Disaster Recovery Guide */}
        <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 text-xs text-slate-600 space-y-2">
          <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
            <HardDrive className="w-4 h-4 text-slate-500" />
            <span>Best Practices for Data Backups (දත්ත සුරැකීමේ උපදෙස්):</span>
          </h4>
          <ul className="list-disc list-inside space-y-1 text-slate-500 pl-1">
            <li>
              <strong>USB Flash Drive:</strong> බාගත කරගත් `.json` backup ගොනුව බාහිර Pen drive එකක හෝ වෙනත් Hard Drive එකක සුරැක තබාගැනීම නිර්දේශ කෙරේ.
            </li>
            <li>
              <strong>Cloud Sync:</strong> ඔබගේ සියලු දත්ත MongoDB Atlas Cloud Database එකෙහිද සුරැකිව ඇති අතර, මෙම Backup මගින් පරිගණකය තුළ Offline පිටපතක් තබාගත හැක.
            </li>
            <li>
              <strong>Disaster Recovery:</strong> පරිගණකය අලුත්වැඩියා කළ විට හෝ අලුත් පරිගණකයකට පද්ධතිය මාරු කළ විට, මෙම Backup එක මගින් සියලුම සිසුන් සහ ගෙවීම් යථා තත්ත්වයට පත් කරගත හැක.
            </li>
          </ul>
        </div>

        {/* Confirm Delete Modal */}
        <ConfirmDeleteModal
          isOpen={!!itemToDelete}
          onClose={() => setItemToDelete(null)}
          onConfirm={handleDeleteBackup}
          title="Delete Local Backup"
          itemName={itemToDelete?.name || ""}
          itemType="Backup file"
          description={`Are you sure you want to permanently delete backup "${itemToDelete?.name}" from this computer's storage?`}
          isDeleting={isDeleting}
        />
      </div>
    </AdminGuard>
  );
}
