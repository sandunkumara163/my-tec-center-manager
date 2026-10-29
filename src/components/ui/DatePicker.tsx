"use client";

import React, { useRef } from "react";
import { Calendar as CalendarIcon, RotateCcw } from "lucide-react";

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (date: string) => void;
  label?: string;
  required?: boolean;
  min?: string;
  max?: string;
  className?: string;
  id?: string;
  showTodayShortcut?: boolean;
}

export function DatePicker({
  value,
  onChange,
  label,
  required,
  min,
  max,
  className = "",
  id,
  showTodayShortcut = true,
}: DatePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleContainerClick = () => {
    if (inputRef.current) {
      try {
        inputRef.current.showPicker();
      } catch {
        inputRef.current.focus();
      }
    }
  };

  const setToday = (e: React.MouseEvent) => {
    e.stopPropagation();
    const today = new Date().toISOString().split("T")[0];
    onChange(today);
  };

  return (
    <div className={`relative ${className}`}>
      {label && (
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
          {showTodayShortcut && (
            <button
              type="button"
              onClick={setToday}
              className="text-[10px] text-indigo-600 hover:text-indigo-800 font-semibold hover:underline"
            >
              Today
            </button>
          )}
        </div>
      )}

      <div
        onClick={handleContainerClick}
        className="w-full px-3 py-2 text-xs bg-slate-50 hover:bg-slate-100/70 border border-slate-200 rounded-lg cursor-pointer flex items-center justify-between transition-colors focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500"
      >
        <div className="flex items-center gap-2 text-slate-800 font-semibold w-full">
          <CalendarIcon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <input
            ref={inputRef}
            id={id}
            type="date"
            required={required}
            min={min}
            max={max}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-transparent text-xs text-slate-800 font-medium focus:outline-none cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
