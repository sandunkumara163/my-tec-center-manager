"use client";

import React, { useState, useRef, useEffect } from "react";
import { Clock, Check, ChevronDown } from "lucide-react";

interface TimePickerProps {
  value: string; // e.g. "08:30 AM"
  onChange: (time: string) => void;
  label?: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
}

// Common class schedule presets for computer training centers
const QUICK_TIMES = [
  { label: "Morning", times: ["08:00 AM", "08:30 AM", "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM"] },
  { label: "Afternoon", times: ["12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM"] },
  { label: "Evening", times: ["04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM", "07:00 PM"] },
];

export function TimePicker({
  value,
  onChange,
  label,
  required,
  placeholder = "08:30 AM",
  className = "",
  id,
}: TimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const nativeTimeInputRef = useRef<HTMLInputElement>(null);

  // Parse current value into hour, minute, period
  const parseTime = (val: string) => {
    const match = val.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (match) {
      const h = match[1].padStart(2, "0");
      const m = match[2];
      const p = (match[3] || "AM").toUpperCase();
      return { hour: h, minute: m, period: p };
    }
    return { hour: "08", minute: "30", period: "AM" };
  };

  const { hour, minute, period } = parseTime(value || "08:30 AM");

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Convert 12-hour "hh:mm A" to 24-hour "HH:mm" for native picker
  const to24Hour = (h: string, m: string, p: string) => {
    let numH = parseInt(h, 10);
    if (p === "PM" && numH < 12) numH += 12;
    if (p === "AM" && numH === 12) numH = 0;
    return `${numH.toString().padStart(2, "0")}:${m}`;
  };

  // Convert 24-hour "HH:mm" to 12-hour "hh:mm AM/PM"
  const from24Hour = (val24: string) => {
    if (!val24) return value;
    const [hStr, mStr] = val24.split(":");
    let numH = parseInt(hStr, 10);
    const p = numH >= 12 ? "PM" : "AM";
    if (numH === 0) numH = 12;
    else if (numH > 12) numH -= 12;
    return `${numH.toString().padStart(2, "0")}:${mStr} ${p}`;
  };

  const handleSelect = (timeStr: string) => {
    onChange(timeStr);
    setIsOpen(false);
  };

  const handleCustomChange = (newH: string, newM: string, newP: string) => {
    onChange(`${newH}:${newM} ${newP}`);
  };

  const handleNativeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = from24Hour(e.target.value);
    onChange(formatted);
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700 mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Main Visible Time Input */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 text-xs bg-slate-50 hover:bg-slate-100/70 border border-slate-200 rounded-lg cursor-pointer flex items-center justify-between transition-colors focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500"
      >
        <div className="flex items-center gap-2 text-slate-800 font-semibold">
          <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span className={value ? "text-slate-800" : "text-slate-400 font-normal"}>
            {value || placeholder}
          </span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isOpen ? "rotate-180 text-indigo-600" : ""}`} />
      </div>

      {/* Hidden Native Time Input for triggering native OS time clock if wanted */}
      <input
        ref={nativeTimeInputRef}
        type="time"
        value={to24Hour(hour, minute, period)}
        onChange={handleNativeChange}
        className="sr-only"
        tabIndex={-1}
      />

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1 z-50 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-3.5 text-xs animate-in fade-in zoom-in-95 duration-100">
          {/* Custom Time Selector Controls */}
          <div className="mb-3 pb-3 border-b border-slate-100">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              Select Custom Time
            </div>
            <div className="flex items-center gap-1.5">
              {/* Hour Dropdown */}
              <select
                value={hour}
                onChange={(e) => handleCustomChange(e.target.value, minute, period)}
                className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md font-semibold text-slate-700 text-xs focus:outline-none focus:border-indigo-500"
              >
                {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, "0")).map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>

              <span className="font-bold text-slate-400">:</span>

              {/* Minute Dropdown */}
              <select
                value={minute}
                onChange={(e) => handleCustomChange(hour, e.target.value, period)}
                className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-md font-semibold text-slate-700 text-xs focus:outline-none focus:border-indigo-500"
              >
                {["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              {/* AM / PM Toggle Buttons */}
              <div className="flex bg-slate-100 p-0.5 rounded-md border border-slate-200 ml-auto">
                <button
                  type="button"
                  onClick={() => handleCustomChange(hour, minute, "AM")}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded ${
                    period === "AM"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => handleCustomChange(hour, minute, "PM")}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded ${
                    period === "PM"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  PM
                </button>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  try {
                    nativeTimeInputRef.current?.showPicker();
                  } catch {
                    nativeTimeInputRef.current?.focus();
                  }
                }}
                className="text-[11px] text-indigo-600 hover:text-indigo-700 font-medium hover:underline flex items-center gap-1"
              >
                <Clock className="w-3 h-3" />
                Open Clock Wheel
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded text-[11px] font-semibold"
              >
                Done
              </button>
            </div>
          </div>

          {/* Quick Schedule Presets */}
          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Quick Class Slots
            </div>
            {QUICK_TIMES.map((group) => (
              <div key={group.label} className="space-y-1">
                <div className="text-[10px] font-semibold text-slate-400 pl-0.5">{group.label}</div>
                <div className="grid grid-cols-4 gap-1">
                  {group.times.map((t) => {
                    const isSelected = value.trim().toUpperCase() === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleSelect(t)}
                        className={`px-1.5 py-1 text-[11px] font-medium rounded-md text-center transition-all ${
                          isSelected
                            ? "bg-indigo-600 text-white font-bold shadow-xs"
                            : "bg-slate-50 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 border border-slate-100"
                        }`}
                      >
                        {t.replace(" ", "")}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
