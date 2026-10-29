"use client";

import { useState } from "react";
import { useRole } from "@/components/layout/AppShell";
import {
  Settings,
  ShieldCheck,
  Users,
  Clock,
  Database,
  CheckCircle2,
  Lock,
  DollarSign,
  Save,
  ShieldAlert,
} from "lucide-react";

export default function SettingsPage() {
  const { role } = useRole();
  const [targetCohortSize, setTargetCohortSize] = useState(20);
  const [defaultSessionCapacity, setDefaultSessionCapacity] = useState(5);
  const [bundleCertFee, setBundleCertFee] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  if (role === "teacher") {
    return (
      <div className="max-w-xl mx-auto mt-16 p-8 bg-white rounded-2xl border border-rose-200 text-center shadow-xs">
        <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-500 mt-1">
          System settings and staff account credentials are only manageable by Administrators.
        </p>
      </div>
    );
  }

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">System Settings & Center Rules</h1>
          <p className="text-sm text-slate-500">
            Configure default capacities, fee calculation options, and staff user access control.
          </p>
        </div>
      </div>

      {isSaved && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Settings successfully updated. Rules applied across the system.
        </div>
      )}

      {/* Settings Form */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Card 1: Batch & Capacity Rules */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Clock className="w-4 h-4 text-indigo-600" />
            <h2 className="font-bold text-slate-900 text-sm">Schedule & Capacity Assumptions</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Intake per Cohort
              </label>
              <input
                type="number"
                value={targetCohortSize}
                onChange={(e) => setTargetCohortSize(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Assumed target: 20 students per cohort.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Session Seat Capacity
              </label>
              <input
                type="number"
                value={defaultSessionCapacity}
                onChange={(e) => setDefaultSessionCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Default: 5 students per session. (Fully configurable per session).
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: Fee Accounting Options */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <DollarSign className="w-4 h-4 text-emerald-600" />
            <h2 className="font-bold text-slate-900 text-sm">Fee & Certification Accounting Setting</h2>
          </div>

          <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
            <input
              type="checkbox"
              id="bundleCert"
              checked={bundleCertFee}
              onChange={(e) => setBundleCertFee(e.target.checked)}
              className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="bundleCert" className="text-xs text-slate-700 select-none">
              <strong className="block text-slate-900">
                Include Certification Fee in Course Balance Calculation
              </strong>
              When unchecked (Recommended Default), Certification Fee is kept as a separate line item with its own Paid/Unpaid status, ensuring certification charges are not accidentally deducted from tuition balance.
            </label>
          </div>
        </div>

        {/* Card 3: Staff & User Accounts */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-600" />
              <h2 className="font-bold text-slate-900 text-sm">Authorized Staff Accounts</h2>
            </div>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800">Admin User (Administrator)</p>
                <p className="text-slate-400">admin@mytec.lk • Full permissions</p>
              </div>
              <span className="font-semibold uppercase tracking-wider text-[10px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                Admin
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800">Mr. Nuwan Perera (Instructor)</p>
                <p className="text-slate-400">nuwan@mytec.lk • Scoped attendance & payments</p>
              </div>
              <span className="font-semibold uppercase tracking-wider text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                Teacher
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-800">Ms. Sanduni Silva (Instructor)</p>
                <p className="text-slate-400">sanduni@mytec.lk • Scoped attendance & payments</p>
              </div>
              <span className="font-semibold uppercase tracking-wider text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                Teacher
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Backup & Recovery Strategy */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Database className="w-4 h-4 text-blue-600" />
            <h2 className="font-bold text-slate-900 text-sm">Cloud Database & Disaster Recovery</h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Database records reside in MongoDB Atlas with daily automated snapshots. In Phase 2, MongoDB Atlas connection strings will be configured through encrypted environment variables (`MONGODB_URI`).
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all shadow-xs flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Save Configuration
          </button>
        </div>
      </form>
    </div>
  );
}
