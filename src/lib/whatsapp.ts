/**
 * KamGhar WhatsApp Instant Booking & Direct Messaging Utility
 * Normalizes Nepali phone numbers to international +977 standard
 * and generates pre-filled conversational booking messages.
 */

export function sanitizeNepaliPhone(rawPhone?: string | null): string {
  if (!rawPhone) return "";
  let cleaned = rawPhone.replace(/[^0-9]/g, "");
  if (!cleaned) return "";

  // Strip international exit prefix 00
  if (cleaned.startsWith("00")) {
    cleaned = cleaned.slice(2);
  }

  // Strip trunk 0 after country code (e.g. +977-098... or +977-01...)
  if (cleaned.startsWith("9770")) {
    cleaned = `977${cleaned.slice(4)}`;
  }

  // Strip single domestic trunk 0 (e.g. 098xxxxxxxx -> 98xxxxxxxx, 014412345 -> 14412345)
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.slice(1);
  }

  // 10-digit Nepali mobile (96/97/98xxxxxxxx) or 8-digit Nepali landline (1xxxxxxx..9xxxxxxx)
  if (
    (cleaned.length === 10 && cleaned.startsWith("9")) ||
    (cleaned.length === 8 && /^[1-9]/.test(cleaned))
  ) {
    cleaned = `977${cleaned}`;
  }

  // Must be a valid 977 Nepali number (11-13 digits) or international >= 10 digits
  if (cleaned.startsWith("977") && cleaned.length >= 11 && cleaned.length <= 13) {
    return cleaned;
  }

  return cleaned.length >= 10 && cleaned.length <= 15 ? cleaned : "";
}

export function getWorkerWhatsAppUrl(params: {
  phone?: string | null;
  workerName: string;
  skill?: string | null;
  clientName?: string | null;
}): string {
  const sanitized = sanitizeNepaliPhone(params.phone);
  if (!sanitized) return "";

  const text = `नमस्ते ${params.workerName} जी, म कामघर (KamGhar) बाट तपाईंको ${
    params.skill || "सेवा"
  } सम्बन्धी कुरा गर्न चाहन्छु। के तपाईं यो कामको लागि उपलब्ध हुनुहुन्छ?`;

  return `https://wa.me/${sanitized}?text=${encodeURIComponent(text)}`;
}

export function getJobWhatsAppUrl(params: {
  phone?: string | null;
  recruiterName?: string | null;
  jobTitle: string;
  budget?: number | null;
}): string {
  const sanitized = sanitizeNepaliPhone(params.phone);
  if (!sanitized) return "";

  const budgetText = params.budget ? ` (बजेट: रू ${params.budget.toLocaleString()})` : "";
  const text = `नमस्ते ${params.recruiterName || "सर/म्याडम"}, मैले कामघर (KamGhar) मा तपाईंले पोस्ट गर्नुभएको काम '${
    params.jobTitle
  }'${budgetText} देखें। म यो काम गर्न इच्छुक छु। के थप जानकारी पाउन सकिन्छ?`;

  return `https://wa.me/${sanitized}?text=${encodeURIComponent(text)}`;
}

export function getRecruiterWhatsAppUrl(params: {
  phone?: string | null;
  recruiterName: string;
  businessName?: string | null;
}): string {
  const sanitized = sanitizeNepaliPhone(params.phone);
  if (!sanitized) return "";

  const title = params.businessName ? ` (${params.businessName})` : "";
  const text = `नमस्ते ${params.recruiterName}${title} जी, मैले कामघर (KamGhar) मा तपाईंको प्रोफाइल देखें। म काम तथा अवसर सम्बन्धी कुरा गर्न चाहन्छु।`;

  return `https://wa.me/${sanitized}?text=${encodeURIComponent(text)}`;
}
