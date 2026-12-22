"use client";

import React from "react";

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  tone = "green",
}: {
  title: string;
  value: number | string;
  subtitle: string;
  icon: React.ReactNode;
  tone?: "green" | "sage" | "lavender" | "amber";
}) {
  const iconTone: Record<string, string> = {
    green: "bg-[#dcebe3] text-[#1b4332]",
    sage: "bg-[#e7efe9] text-[#3a6b55]",
    lavender: "bg-[#eae4f7] text-[#5c498b]",
    amber: "bg-[#f8efd8] text-[#805a10]",
  };

  return (
    <div className="bg-white border border-[#e4e8e2] rounded-2xl p-5 shadow-[0_1px_2px_rgba(27,67,50,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#647069]">{title}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#17261e]">
            {value}
          </p>
          <p className="mt-1.5 text-xs text-[#707d75]">{subtitle}</p>
        </div>
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone[tone]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
