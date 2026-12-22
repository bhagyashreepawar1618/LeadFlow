"use client";

import React from "react";
import type { ProviderSummary } from "../types";

export function QuotaOverviewChart({
  providers,
}: {
  providers: ProviderSummary[];
}) {
  return (
    <div className="bg-white border border-[#e4e8e2] rounded-2xl p-5 shadow-[0_1px_2px_rgba(27,67,50,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div>
          <h2 className="text-sm font-semibold text-[#17261e]">
            Provider Monthly Quota Usage
          </h2>
          <p className="text-xs text-[#707d75] mt-0.5">
            Live database count against each provider&apos;s 10-lead monthly limit
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#647069]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#74a58e]" /> Used
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#d4a24c]" /> High (7+)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#c85a5a]" /> Full (10)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-3 items-end h-36">
        {providers.map((provider) => {
          const pct = Math.min(
            100,
            Math.round(
              (provider.leadsReceivedThisMonth / provider.monthlyQuota) * 100,
            ),
          );
          let color = "bg-[#74a58e]";
          if (pct >= 100) color = "bg-[#c85a5a]";
          else if (pct >= 70) color = "bg-[#d4a24c]";
          if (!provider.isActive) color = "bg-[#c8ceca]";

          return (
            <div key={provider.id} className="flex flex-col items-center gap-1.5 h-full">
              <span className="text-[11px] font-medium text-[#4e5b54]">
                {provider.leadsReceivedThisMonth}/{provider.monthlyQuota}
              </span>
              <div className="w-full max-w-[44px] flex-1 rounded-xl bg-[#eff2ed] flex items-end overflow-hidden p-0.5">
                <div
                  className={`w-full rounded-lg transition-all duration-500 ${color}`}
                  style={{ height: `${Math.max(pct, 6)}%` }}
                />
              </div>
              <span className="text-xs font-medium text-[#2c3b33]">
                {provider.code}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
