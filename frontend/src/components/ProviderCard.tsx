"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Search,
  ChevronLeft,
  ChevronRight,
  Mail,
} from "lucide-react";
import { providerApi, extractErrorMessage } from "../services/api";
import type {
  PaginationInfo,
  ProviderLeadItem,
  ProviderSummary,
  ServiceItem,
} from "../types";
import { QuotaBar } from "./QuotaBar";
import { StatusBadge } from "./StatusBadge";

export function ProviderCard({
  provider,
  services,
  refreshSignal,
}: {
  provider: ProviderSummary;
  services: ServiceItem[];
  refreshSignal: number;
}) {
  const [expanded, setExpanded] = useState(provider.code === "P1");
  const [leads, setLeads] = useState<ProviderLeadItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 5,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLeads = useCallback(
    async (page = pagination.page) => {
      setLoading(true);
      setError(null);
      try {
        const res = await providerApi.getLeads(provider.id, {
          page,
          limit: 5,
          search: search.trim() || undefined,
          serviceId: serviceFilter,
        });
        setLeads(res.data?.leads || []);
        if (res.pagination) {
          setPagination(res.pagination);
        }
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [provider.id, pagination.page, search, serviceFilter],
  );

  // Fetch when expanded or whenever live SSE signal increments
  useEffect(() => {
    if (!expanded) return;
    loadLeads(pagination.page);
  }, [expanded, refreshSignal, serviceFilter, pagination.page]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset to page 1 when search changes with a tiny debounce
  useEffect(() => {
    if (!expanded) return;
    const timer = setTimeout(() => {
      setPagination((prev) => ({ ...prev, page: 1 }));
      loadLeads(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="bg-white border border-[#e4e8e2] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(27,67,50,0.03)]">
      {/* Header row */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full p-5 text-left hover:bg-[#fafbf9] transition cursor-pointer"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#1b4332] text-white text-xs font-semibold">
                {provider.code}
              </span>
              <h3 className="text-base font-semibold text-[#17261e]">
                {provider.name}
              </h3>
              <StatusBadge
                value={provider.isActive ? "ACTIVE" : "INACTIVE"}
              />
              <span className="text-xs text-[#707d75] inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                {provider.email}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {provider.services.map((s) => (
                <StatusBadge
                  key={s.id}
                  value={s.code}
                  label={s.isMandatory ? `${s.name} (Mandatory)` : s.name}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-5 lg:w-[430px] shrink-0">
            <div className="flex-1 min-w-[160px]">
              <QuotaBar
                used={provider.leadsReceivedThisMonth}
                total={provider.monthlyQuota}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-center shrink-0">
              <div className="px-3 py-1.5 rounded-xl bg-[#f5f6f2]">
                <p className="text-[11px] text-[#707d75]">Received</p>
                <p className="text-sm font-semibold text-[#17261e]">
                  {provider.totalLeadsReceived}
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-[#dcebe3]/60">
                <p className="text-[11px] text-[#2d5843]">Remaining</p>
                <p className="text-sm font-semibold text-[#1b4332]">
                  {provider.remainingQuota}
                </p>
              </div>
            </div>

            <div className="text-[#647069]">
              {expanded ? (
                <ChevronUp className="w-5 h-5" />
              ) : (
                <ChevronDown className="w-5 h-5" />
              )}
            </div>
          </div>
        </div>
      </button>

      {/* Expandable lead table */}
      {expanded && (
        <div className="border-t border-[#ecefe9] bg-[#fcfcfa] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#7c8881] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer, mobile, city..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#dce1da] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent"
              />
            </div>

            <select
              value={serviceFilter}
              onChange={(e) => {
                setServiceFilter(e.target.value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
              className="px-3 py-2 rounded-xl border border-[#dce1da] bg-white text-sm text-[#2d3b34] focus:outline-none focus:ring-2 focus:ring-[#74a58e]"
            >
              <option value="ALL">All services</option>
              {services.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="rounded-xl bg-[#fae4e4] border border-[#ebc2c2] px-3.5 py-2.5 text-sm text-[#8f2d2d]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-sm text-[#707d75]">
              Loading leads...
            </div>
          ) : leads.length === 0 ? (
            <div className="py-8 rounded-xl border border-dashed border-[#dce1da] bg-white text-center">
              <p className="text-sm font-medium text-[#4e5b54]">
                No leads received yet
              </p>
              <p className="text-xs text-[#7c8881] mt-1">
                New matching enquiries will appear here automatically in real time.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#e4e8e2] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#f5f6f2] text-xs font-medium text-[#5d6862]">
                  <tr>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Mobile</th>
                    <th className="px-4 py-2.5">City</th>
                    <th className="px-4 py-2.5">Service</th>
                    <th className="px-4 py-2.5">Requirement</th>
                    <th className="px-4 py-2.5">Email</th>
                    <th className="px-4 py-2.5 whitespace-nowrap">Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ec]">
                  {leads.map((lead) => (
                    <tr key={lead.assignmentId} className="hover:bg-[#fafbf9]">
                      <td className="px-4 py-3 font-medium text-[#17261e] whitespace-nowrap">
                        {lead.customerName}
                      </td>
                      <td className="px-4 py-3 text-[#404d46] whitespace-nowrap">
                        {lead.mobileNumber}
                      </td>
                      <td className="px-4 py-3 text-[#404d46] whitespace-nowrap">
                        {lead.city}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          value={lead.service.code}
                          label={lead.service.name}
                        />
                      </td>
                      <td className="px-4 py-3 text-[#526058] max-w-xs truncate">
                        {lead.description}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          value={lead.notification?.status || "PENDING"}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6e7b74] whitespace-nowrap">
                        {new Date(lead.assignedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-[#647069]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
                leads)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() =>
                    setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#dce1da] bg-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#dce1da] bg-white disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
