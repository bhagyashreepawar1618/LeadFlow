"use client";

import React from "react";

export function QuotaBar({
  used,
  total,
}: {
  used: number;
  total: number;
}) {
  const percent = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;

  let barColor = "bg-[#74a58e]";
  if (percent >= 100) {
    barColor = "bg-[#c85a5a]";
  } else if (percent >= 70) {
    barColor = "bg-[#d4a24c]";
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-[#5d6862]">Monthly quota used</span>
        <span className="font-semibold text-[#1b2a22]">
          {used} / {total}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-[#edf0eb] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
