"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Zap,
  ShieldAlert,
  CreditCard,
  RefreshCw,
  MailWarning,
  Power,
} from "lucide-react";
import {
  extractErrorMessage,
  leadApi,
  notificationApi,
  paymentApi,
  providerApi,
  serviceApi,
  testApi,
} from "../../services/api";
import { subscribeToLiveEvents } from "../../services/sse";
import { useAuth } from "../../context/AuthContext";
import type {
  NotificationLogItem,
  PaymentItem,
  PendingLeadItem,
  ProviderSummary,
  ServiceItem,
  WebhookEventItem,
} from "../../types";
import { AdminLoginCard } from "../../components/AdminLoginCard";
import { StatusBadge } from "../../components/StatusBadge";
import { QuotaBar } from "../../components/QuotaBar";

export default function TestToolsPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();

  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [pendingLeads, setPendingLeads] = useState<PendingLeadItem[]>([]);
  const [failedNotifications, setFailedNotifications] = useState<
    NotificationLogItem[]
  >([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [webhookEvents, setWebhookEvents] = useState<WebhookEventItem[]>([]);

  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [selectedProviderId, setSelectedProviderId] = useState<string>("");
  const [simulateEmailFail, setSimulateEmailFail] = useState(false);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [resultBanner, setResultBanner] = useState<{
    tone: "ok" | "error";
    title: string;
    detail: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [provRes, svcRes, pendingRes, notifRes, payRes] = await Promise.all([
        providerApi.getAll(),
        serviceApi.list(),
        leadApi.getPending(),
        notificationApi.list({ status: "FAILED", limit: 30 }),
        paymentApi.getHistory(),
      ]);

      const loadedProviders: ProviderSummary[] = provRes.data?.providers || [];
      setProviders(loadedProviders);
      setServices(svcRes.data || []);
      setPendingLeads(pendingRes.data || []);
      setFailedNotifications(notifRes.data || []);
      setPayments(payRes.data?.payments || []);
      setWebhookEvents(payRes.data?.webhookEvents || []);

      if (!selectedProviderId && loadedProviders[0]) {
        setSelectedProviderId(String(loadedProviders[0].id));
      }
    } catch (err) {
      setResultBanner({
        tone: "error",
        title: "Failed to load testing panel data",
        detail: extractErrorMessage(err),
      });
    }
  }, [isAuthenticated, selectedProviderId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const unsubscribe = subscribeToLiveEvents({
      onEvent: (name) => {
        if (name !== "connected") loadData();
      },
    });
    return () => unsubscribe();
  }, [isAuthenticated, loadData]);

  if (authLoading) {
    return (
      <div className="py-16 text-center text-sm text-[#647069]">
        Checking admin session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLoginCard />;
  }

  const runAction = async (
    key: string,
    title: string,
    fn: () => Promise<string>,
  ) => {
    setBusyAction(key);
    try {
      const detail = await fn();
      setResultBanner({ tone: "ok", title, detail });
      await loadData();
    } catch (err) {
      setResultBanner({
        tone: "error",
        title: `${title} failed`,
        detail: extractErrorMessage(err),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateLeads = (count: number) =>
    runAction(`leads-${count}`, `Generate ${count} lead(s)`, async () => {
      const res = await testApi.generateLeads({
        count,
        serviceId: selectedServiceId ? Number(selectedServiceId) : undefined,
        simulateEmailFailure: simulateEmailFail,
      });
      return res.message;
    });

  const handleWebhookScenario = (
    scenario: "success" | "failed" | "duplicate" | "invalid_signature",
  ) =>
    runAction(`wh-${scenario}`, `Webhook: ${scenario}`, async () => {
      const res = await testApi.simulateWebhook({
        scenario,
        providerId: selectedProviderId ? Number(selectedProviderId) : undefined,
      });
      const d = res.data;
      if (scenario === "duplicate") {
        return `1st call: ${d.firstAttempt.message} | 2nd call: ${d.secondAttempt.message}`;
      }
      if (scenario === "invalid_signature") {
        return `Rejected safely with HTTP ${d.statusCode}: ${d.message}`;
      }
      return d.outcome?.message || res.message;
    });

  const handleCreatePendingPayment = () =>
    runAction("subscribe", "Create pending payment", async () => {
      const res = await paymentApi.subscribe(Number(selectedProviderId), 999);
      return `Created order ${res.data.orderId} with status PENDING (quota unchanged until verified webhook).`;
    });

  const handleToggleProvider = (provider: ProviderSummary) =>
    runAction(
      `toggle-${provider.id}`,
      `Toggle ${provider.name}`,
      async () => {
        const res = await providerApi.updateStatus(
          provider.id,
          !provider.isActive,
        );
        return res.message;
      },
    );

  const handleRetryAllocation = (leadId: number) =>
    runAction(`alloc-${leadId}`, `Retry lead #${leadId}`, async () => {
      const res = await leadApi.retryAllocation(leadId);
      return res.message;
    });

  const handleRetryNotification = (notificationId: number) =>
    runAction(
      `notif-${notificationId}`,
      `Retry notification #${notificationId}`,
      async () => {
        const res = await notificationApi.retry(notificationId);
        return res.message;
      },
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#eae4f7] text-[#5c498b]">
            Admin Protected
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#17261e]">
            Test Tools & Simulation Panel
          </h1>
          <p className="text-sm text-[#647069] mt-1">
            Test concurrency, mandatory rules, webhook signatures, duplicate
            protection, and notification retries without Postman.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadData()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#dce1da] bg-white hover:bg-[#fafbf9] text-sm font-medium text-[#2d3b34] cursor-pointer self-start"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Latest Action Output */}
      {resultBanner && (
        <div
          className={`rounded-2xl border px-4 py-3.5 text-sm ${
            resultBanner.tone === "ok"
              ? "bg-[#edf6f1] border-[#b9d9c8] text-[#1b4332]"
              : "bg-[#fae4e4] border-[#ebc2c2] text-[#8f2d2d]"
          }`}
        >
          <p className="font-semibold">{resultBanner.title}</p>
          <p className="mt-0.5 text-xs leading-relaxed opacity-90">
            {resultBanner.detail}
          </p>
        </div>
      )}

      {/* Top Grid: Bulk Lead Generator + Webhook Simulator */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Bulk Leads */}
        <section className="bg-white border border-[#e4e8e2] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#dcebe3] text-[#1b4332] flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#17261e]">
                Concurrent Lead Generator
              </h2>
              <p className="text-xs text-[#707d75]">
                Fires parallel requests through real DB transactions & locks
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm"
            >
              <option value="">Rotate across all services</option>
              {services.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name} only
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-xs text-[#404d46] cursor-pointer">
              <input
                type="checkbox"
                checked={simulateEmailFail}
                onChange={(e) => setSimulateEmailFail(e.target.checked)}
                className="rounded border-[#cbd3cc] accent-[#1b4332]"
              />
              Simulate email failure (for retry test)
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {[1, 10, 20].map((count) => (
              <button
                key={count}
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleGenerateLeads(count)}
                className="py-2.5 px-3 rounded-xl bg-[#1b4332] hover:bg-[#234e3d] text-white text-xs sm:text-sm font-medium transition disabled:opacity-50 cursor-pointer"
              >
                {busyAction === `leads-${count}`
                  ? "Running..."
                  : `${count} Lead${count > 1 ? "s" : ""}`}
              </button>
            ))}
          </div>
        </section>

        {/* Webhook Simulator */}
        <section className="bg-white border border-[#e4e8e2] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eae4f7] text-[#5c498b] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#17261e]">
                Subscription & Webhook Simulator
              </h2>
              <p className="text-xs text-[#707d75]">
                Tests HMAC-SHA256 verification, idempotency & quota reset to 0 used
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm flex-1 min-w-[180px]"
            >
              {providers.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name} ({p.leadsReceivedThisMonth}/{p.monthlyQuota} used)
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={busyAction !== null || !selectedProviderId}
              onClick={handleCreatePendingPayment}
              className="px-3.5 py-2 rounded-xl border border-[#dce1da] bg-[#fafbf9] hover:bg-[#f1f4ef] text-xs font-medium text-[#17261e] cursor-pointer disabled:opacity-50"
            >
              Create Pending Order
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleWebhookScenario("success")}
              className="py-2 px-3 rounded-xl bg-[#dcebe3] hover:bg-[#cce1d5] text-[#1b4332] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Simulate Success Webhook
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleWebhookScenario("failed")}
              className="py-2 px-3 rounded-xl bg-[#f8efd8] hover:bg-[#f2e4c2] text-[#805a10] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Simulate Failed Payment
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleWebhookScenario("duplicate")}
              className="py-2 px-3 rounded-xl bg-[#eae4f7] hover:bg-[#dfd5f3] text-[#5c498b] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Trigger Duplicate Webhook
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleWebhookScenario("invalid_signature")}
              className="py-2 px-3 rounded-xl bg-[#fae4e4] hover:bg-[#f5d3d3] text-[#8f2d2d] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Test Invalid Signature
            </button>
          </div>
        </section>
      </div>

      {/* Provider Quotas & Active Toggle */}
      <section className="bg-white border border-[#e4e8e2] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#17261e]">
              Provider Quotas & Active Status
            </h2>
            <p className="text-xs text-[#707d75]">
              Toggle any mandatory provider inactive to test pending allocation
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-[#e4e8e2] bg-[#fcfcfa] p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#17261e]">
                  {p.name}
                </span>
                <StatusBadge value={p.isActive ? "ACTIVE" : "INACTIVE"} />
              </div>
              <QuotaBar
                used={p.leadsReceivedThisMonth}
                total={p.monthlyQuota}
              />
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleToggleProvider(p)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[#dce1da] bg-white hover:bg-[#f2f4ef] text-xs font-medium text-[#2d3b34] cursor-pointer disabled:opacity-50"
              >
                <Power className="w-3.5 h-3.5" />
                {p.isActive ? "Set Inactive" : "Set Active"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Pending Allocations & Failed Notifications */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="bg-white border border-[#e4e8e2] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#805a10]" />
            <h2 className="text-sm font-semibold text-[#17261e]">
              Pending Lead Allocations ({pendingLeads.length})
            </h2>
          </div>

          {pendingLeads.length === 0 ? (
            <p className="text-xs text-[#707d75] py-4">
              No pending leads right now.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {pendingLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-xl border border-[#ecefe9] bg-[#fafbf9] p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#17261e] truncate">
                      #{lead.id} {lead.customerName} ({lead.service.name})
                    </p>
                    <p className="text-[11px] text-[#805a10] mt-0.5">
                      {lead.pendingReason}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleRetryAllocation(lead.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1b4332] text-white text-[11px] font-medium shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Retry
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#e4e8e2] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <MailWarning className="w-4 h-4 text-[#8f2d2d]" />
            <h2 className="text-sm font-semibold text-[#17261e]">
              Failed Email Notifications ({failedNotifications.length})
            </h2>
          </div>

          {failedNotifications.length === 0 ? (
            <p className="text-xs text-[#707d75] py-4">
              No failed notifications. Check &ldquo;Simulate email failure&rdquo;
              above to test recovery.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {failedNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className="rounded-xl border border-[#ecefe9] bg-[#fafbf9] p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#17261e] truncate">
                      {notif.provider.name} · Lead #{notif.leadId} (
                      {notif.lead.customerName})
                    </p>
                    <p className="text-[11px] text-[#8f2d2d] mt-0.5 truncate">
                      {notif.lastError || "Email failed"} · Attempts:{" "}
                      {notif.attempts}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleRetryNotification(notif.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1b4332] text-white text-[11px] font-medium shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    Retry Email
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Payment & Webhook Audit History */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="bg-white border border-[#e4e8e2] rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#17261e]">
            Subscription Payments
          </h2>
          {payments.length === 0 ? (
            <p className="text-xs text-[#707d75] py-3">
              No subscription payment records yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[#647069] border-b border-[#ecefe9]">
                  <tr>
                    <th className="py-2 pr-3">Order ID</th>
                    <th className="py-2 pr-3">Provider</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f4ef]">
                  {payments.slice(0, 10).map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-[#17261e]">
                        {pay.orderId}
                      </td>
                      <td className="py-2 pr-3">{pay.provider.code}</td>
                      <td className="py-2 pr-3">
                        <StatusBadge value={pay.status} />
                      </td>
                      <td className="py-2 text-[#707d75] whitespace-nowrap">
                        {new Date(pay.createdAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-[#e4e8e2] rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#17261e]">
            Webhook Event Audit Log
          </h2>
          {webhookEvents.length === 0 ? (
            <p className="text-xs text-[#707d75] py-3">
              No webhook events logged yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[#647069] border-b border-[#ecefe9]">
                  <tr>
                    <th className="py-2 pr-3">Event ID</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Sig</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f4ef]">
                  {webhookEvents.slice(0, 10).map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2 pr-3 font-mono text-[11px] max-w-[140px] truncate">
                        {ev.eventId}
                      </td>
                      <td className="py-2 pr-3">{ev.eventType}</td>
                      <td className="py-2 pr-3">
                        {ev.signatureValid ? "Valid" : "Invalid"}
                      </td>
                      <td className="py-2">
                        <StatusBadge value={ev.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
