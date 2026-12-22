"use client";

import React from "react";

type BadgeVariant =
  | "ASSIGNED"
  | "PENDING_ALLOCATION"
  | "PENDING"
  | "SENT"
  | "FAILED"
  | "SUCCEEDED"
  | "ACTIVE"
  | "INACTIVE"
  | "PROCESSED"
  | "REJECTED_INVALID_SIG"
  | "IGNORED_DUPLICATE"
  | "SERVICE_1"
  | "SERVICE_2"
  | "SERVICE_3";

const VARIANT_CLASSES: Record<string, string> = {
  ASSIGNED: "bg-[#dcebe3] text-[#1b4332] border-[#b9d9c8]",
  SENT: "bg-[#dcebe3] text-[#1b4332] border-[#b9d9c8]",
  SUCCEEDED: "bg-[#dcebe3] text-[#1b4332] border-[#b9d9c8]",
  ACTIVE: "bg-[#dcebe3] text-[#1b4332] border-[#b9d9c8]",
  PROCESSED: "bg-[#dcebe3] text-[#1b4332] border-[#b9d9c8]",

  PENDING_ALLOCATION: "bg-[#f8efd8] text-[#805a10] border-[#ebd6a1]",
  PENDING: "bg-[#f8efd8] text-[#805a10] border-[#ebd6a1]",
  IGNORED_DUPLICATE: "bg-[#eae4f7] text-[#5c498b] border-[#d3c7ec]",

  FAILED: "bg-[#fae4e4] text-[#8f2d2d] border-[#ebc2c2]",
  INACTIVE: "bg-[#efefef] text-[#5d6360] border-[#d8dcd9]",
  REJECTED_INVALID_SIG: "bg-[#fae4e4] text-[#8f2d2d] border-[#ebc2c2]",

  SERVICE_1: "bg-[#e3eee8] text-[#1b4332] border-[#c4d9ce]",
  SERVICE_2: "bg-[#eae4f7] text-[#5c498b] border-[#d3c7ec]",
  SERVICE_3: "bg-[#e7eceb] text-[#2d4c49] border-[#c8d4d1]",
};

export function StatusBadge({
  value,
  label,
}: {
  value: BadgeVariant | string;
  label?: string;
}) {
  const classes =
    VARIANT_CLASSES[value] || "bg-[#eef1ed] text-[#45504a] border-[#d8dfd8]";
  const displayText = label || value.replaceAll("_", " ");

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${classes}`}
    >
      {displayText}
    </span>
  );
}
