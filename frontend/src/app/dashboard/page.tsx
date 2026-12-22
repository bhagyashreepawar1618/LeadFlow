"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  Clock,
  Inbox,
  RefreshCw,
  FilePlus2,
  Wifi,
} from "lucide-react";
import {
  extractErrorMessage,
  leadApi,
  providerApi,
  serviceApi,
} from "../../services/api";
import { subscribeToLiveEvents } from "../../services/sse";
import type {
  DashboardOverview,
  PendingLeadItem,
  ProviderSummary,
  ServiceItem,
} from "../../types";
import { StatCard } from "../../components/StatCard";
import { QuotaOverviewChart } from "../../components/QuotaOverviewChart";
import { ProviderCard } from "../../components/ProviderCard";
import { StatusBadge } from "../../components/StatusBadge";

const INITIAL_OVERVIEW: DashboardOverview = {
  totalLeads: 0,
  assignedLeads: 0,
  pendingLeads: 0,
  failedNotifications: 0,
  activeProviders: 0,
  totalProviders: 8,
  totalRemainingQuota: 0,
};

export default function DashboardPage() {
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [overview, setOverview] = useState<DashboardOverview>(INITIAL_OVERVIEW);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [pendingLeads, setPendingLeads] = useState<PendingLeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<"connected" | "reconnecting">(
    "reconnecting",
  );
  const [refreshSignal, setRefreshSignal] = useState(0);

  const loadDashboard = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);

    try {
      const [provRes, svcRes, pendingRes] = await Promise.all([
        providerApi.getAll(),
        serviceApi.list(),
        leadApi.getPending(),
      ]);

      setProviders(provRes.data?.providers || []);
      setOverview(provRes.data?.overview || INITIAL_OVERVIEW);
      setServices(svcRes.data || []);
      setPendingLeads(pendingRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(true);
  }, [loadDashboard]);

  // Subscribe to Server-Sent Events so open tabs update automatically with zero refresh
  useEffect(() => {
    const unsubscribe = subscribeToLiveEvents({
      onStatusChange: (status) => setLiveStatus(status),
      onEvent: (eventName) => {
        if (eventName === "connected") return;
        loadDashboard(false);
        setRefreshSignal((prev) => prev + 1);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                liveStatus === "connected"
                  ? "bg-[#dcebe3] text-[#1b4332] border-[#b9d9c8]"
                  : "bg-[#f8efd8] text-[#805a10] border-[#ebd6a1]"
              }`}
            >
              <Wifi className="w-3 h-3" />
              {liveStatus === "connected" ? "Live Updates On" : "Reconnecting..."}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#17261e]">
            Provider Dashboard
          </h1>
          <p className="text-sm text-[#647069] mt-1">
            Common view for all 8 service providers with live lead counts,
            monthly quotas, and search/filter controls.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              loadDashboard(false);
              setRefreshSignal((prev) => prev + 1);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#dce1da] bg-white hover:bg-[#fafbf9] text-sm font-medium text-[#2d3b34] transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <Link
            href="/request-service"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1b4332] hover:bg-[#234e3d] text-white text-sm font-medium transition"
          >
            <FilePlus2 className="w-4 h-4" />
            Submit Lead
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-[#fae4e4] border border-[#ebc2c2] px-4 py-3 text-sm text-[#8f2d2d]">
          {error}
        </div>
      )}

      {/* KPI Cards (real PostgreSQL data only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Leads"
          value={overview.totalLeads}
          subtitle="Saved in PostgreSQL"
          tone="green"
          icon={<Inbox className="w-5 h-5" />}
        />
        <StatCard
          title="Assigned Leads"
          value={overview.assignedLeads}
          subtitle="Delivered to 3 providers each"
          tone="sage"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />
        <StatCard
          title="Pending Allocation"
          value={overview.pendingLeads}
          subtitle={
            overview.failedNotifications > 0
              ? `${overview.failedNotifications} failed email(s)`
              : "Blocked by quota or inactive rule"
          }
          tone="amber"
          icon={<Clock className="w-5 h-5" />}
        />
        <StatCard
          title="Active Providers"
          value={`${overview.activeProviders} / ${overview.totalProviders}`}
          subtitle={`${overview.totalRemainingQuota} total quota slots left`}
          tone="lavender"
          icon={<Users className="w-5 h-5" />}
        />
      </div>

      {/* Quota Bar Chart */}
      {!loading && providers.length > 0 && (
        <QuotaOverviewChart providers={providers} />
      )}

      {/* Pending Leads Alert Section */}
      {pendingLeads.length > 0 && (
        <section className="bg-[#fbf4e2] border border-[#ebd6a1] rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#6b4b0c]">
                Pending Lead Allocations ({pendingLeads.length})
              </h2>
              <p className="text-xs text-[#805a10]">
                Allocation rules were not violated. Resolve quota or active
                status, then retry from Test Tools.
              </p>
            </div>
            <Link
              href="/test-tools"
              className="text-xs font-semibold text-[#1b4332] hover:underline"
            >
              Manage in Test Tools
            </Link>
          </div>
          <div className="space-y-2">
            {pendingLeads.slice(0, 5).map((lead) => (
              <div
                key={lead.id}
                className="bg-white/90 border border-[#ebd6a1] rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-[#17261e]">
                    #{lead.id} {lead.customerName}
                  </span>
                  <StatusBadge
                    value={lead.service.code}
                    label={lead.service.name}
                  />
                  <span className="text-xs text-[#647069]">
                    {lead.mobileNumber} · {lead.city}
                  </span>
                </div>
                <p className="text-xs text-[#805a10]">
                  {lead.pendingReason || "Waiting for eligible providers"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* All 8 Providers */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#17261e]">
            Service Providers (8)
          </h2>
          <p className="text-xs text-[#707d75]">
            Click any provider card to expand or collapse received leads
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl bg-white border border-[#e4e8e2] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {providers.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                services={services}
                refreshSignal={refreshSignal}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
