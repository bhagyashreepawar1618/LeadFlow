"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Send, ArrowRight } from "lucide-react";
import { extractErrorMessage, leadApi, serviceApi } from "../../services/api";
import type { ServiceItem } from "../../types";
import { StatusBadge } from "../../components/StatusBadge";

interface SubmitOutcome {
  message: string;
  status: "ASSIGNED" | "PENDING_ALLOCATION";
  assignedProviderCodes: string[];
  pendingReason: string | null;
  leadId: number;
}

export default function RequestServicePage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);

  const [customerName, setCustomerName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [city, setCity] = useState("");
  // Explicitly starts empty — user must actively choose a service
  const [serviceId, setServiceId] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);

  useEffect(() => {
    serviceApi
      .list()
      .then((res) => {
        setServices(res.data || []);
      })
      .catch((err) => {
        setError(extractErrorMessage(err));
      })
      .finally(() => {
        setLoadingServices(false);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOutcome(null);

    if (!serviceId) {
      setError("Please select a service type before submitting.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await leadApi.create({
        customerName: customerName.trim(),
        mobileNumber: mobileNumber.trim(),
        city: city.trim(),
        serviceId: Number(serviceId),
        description: description.trim(),
      });

      const data = res.data;
      setOutcome({
        message: res.message,
        status: data.allocation.status,
        assignedProviderCodes: data.allocation.assignedProviderCodes || [],
        pendingReason: data.allocation.pendingReason || null,
        leadId: data.lead.id,
      });

      // Reset form cleanly while keeping service unselected
      setCustomerName("");
      setMobileNumber("");
      setCity("");
      setServiceId("");
      setDescription("");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#eae4f7] text-[#5c498b]">
          Public Enquiry Form
        </span>
        <h1 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-[#17261e]">
          Request a Service
        </h1>
        <p className="mt-1.5 text-sm text-[#647069] leading-relaxed">
          Submit your requirement below. Prowider automatically validates your
          enquiry and distributes it to 3 eligible service providers in real time.
        </p>
      </div>

      {outcome && (
        <div
          className={`rounded-2xl border p-5 ${
            outcome.status === "ASSIGNED"
              ? "bg-[#edf6f1] border-[#b9d9c8]"
              : "bg-[#fbf4e2] border-[#ebd6a1]"
          }`}
        >
          <div className="flex items-start gap-3">
            {outcome.status === "ASSIGNED" ? (
              <CheckCircle2 className="w-5 h-5 text-[#1b4332] mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-[#805a10] mt-0.5 shrink-0" />
            )}
            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[#17261e]">
                  Lead #{outcome.leadId} saved
                </p>
                <StatusBadge value={outcome.status} />
              </div>
              <p className="text-sm text-[#3c4a42]">{outcome.message}</p>

              {outcome.assignedProviderCodes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-xs text-[#526058]">Assigned to:</span>
                  {outcome.assignedProviderCodes.map((code) => (
                    <StatusBadge key={code} value="ACTIVE" label={code} />
                  ))}
                </div>
              )}

              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b4332] hover:underline pt-1"
              >
                View live updates on dashboard
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-[#fae4e4] border border-[#ebc2c2] px-4 py-3 text-sm text-[#8f2d2d]">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#e4e8e2] rounded-2xl p-6 sm:p-8 space-y-5 shadow-[0_1px_3px_rgba(27,67,50,0.03)]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="customerName"
              className="block text-xs font-medium text-[#404d46] mb-1.5"
            >
              Customer Name
            </label>
            <input
              id="customerName"
              type="text"
              required
              minLength={2}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent"
            />
          </div>

          <div>
            <label
              htmlFor="mobileNumber"
              className="block text-xs font-medium text-[#404d46] mb-1.5"
            >
              Mobile Number (10 digits)
            </label>
            <input
              id="mobileNumber"
              type="tel"
              required
              pattern="[0-9]{10}"
              maxLength={10}
              value={mobileNumber}
              onChange={(e) =>
                setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
              }
              placeholder="e.g. 9999999999"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="city"
              className="block text-xs font-medium text-[#404d46] mb-1.5"
            >
              City
            </label>
            <input
              id="city"
              type="text"
              required
              minLength={2}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Pune"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent"
            />
          </div>

          <div>
            <label
              htmlFor="serviceId"
              className="block text-xs font-medium text-[#404d46] mb-1.5"
            >
              Service Type
            </label>
            <select
              id="serviceId"
              required
              disabled={loadingServices}
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm text-[#17261e] focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent"
            >
              <option value="">
                {loadingServices ? "Loading services..." : "Select a service"}
              </option>
              {services.map((service) => (
                <option key={service.id} value={String(service.id)}>
                  {service.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-xs font-medium text-[#404d46] mb-1.5"
          >
            Description of Requirement
          </label>
          <textarea
            id="description"
            required
            minLength={5}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what you need help with..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#dce1da] bg-[#fafbf9] text-sm focus:outline-none focus:ring-2 focus:ring-[#74a58e] focus:border-transparent resize-none"
          />
        </div>

        <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#707d75]">
            Duplicate rule: one enquiry per mobile number per service.
          </p>
          <button
            type="submit"
            disabled={submitting || loadingServices}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#234e3d] text-white text-sm font-medium transition disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? "Submitting..." : "Submit Enquiry"}
          </button>
        </div>
      </form>
    </div>
  );
}
