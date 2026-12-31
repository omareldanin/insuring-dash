import { isAxiosError } from "axios";
import { api, baseURL } from "../api/api";
import type { InsuranceType } from "./plans";

/** The issued policy PDF: name and upload time (the file itself opens through a signed link). */
export interface PolicyFileInfo {
  policyFileName?: string | null;
  policyFileAt?: string | null;
}

export interface Document extends PolicyFileInfo {
  id: number;
  insuranceType: InsuranceType;
  startDate?: Date;
  endDate?: Date;
  confirmed: boolean;
  paid: boolean;
  approvedAmountCents?: number | null;
  currency?: string;
  paidAt?: string | null;
  paidKey?: string;
  /** Receipt image uploaded by the customer (evidence only, not proof of payment). */
  paidImage?: string | null;
  documentNumber?: string;
  createdAt: Date;
  user: {
    id: number;
    name: string;
    phone: string;
  };
  company: {
    id: number;
    name: string;
    email: string;
    logo?: string;
    link?: string;
  };
  plan: {
    id: number;
    name: string;
    arName: string;
  };
  carInfo: {
    persitage: number;
    price: number;
    finalPrice: number;
    // New cars have no car licence and may skip the driving licence; they
    // send the invoice and/or chassis number instead.
    idImage: string | null;
    carLicence: string | null;
    driveLicence: string | null;
    carType?: "new" | "used" | null;
    purchaseInvoice?: string | null;
    chassisNumber?: string | null;
    carYear: {
      year: number;
      model: {
        name: string;
        make: {
          name: string;
        };
      };
    };
  };
  lifeInfo: {
    persitage: number;
    price: number;
    finalPrice: number;
    idImage: string;
  };
  healthInfo: {
    type: string;
    totalPrice: number;
    groupName: string;
    companyTaxRegister: string;
    companyCommercialRegister: string;
    members: {
      id: number;
      age: number;
      gender: "male" | "female";
      price: number;
      image: string;
      idImage: string;
    }[];
  };
}

export interface DocumentRenew extends PolicyFileInfo {
  id: number;
  confirmed: boolean;
  paid: boolean;
  approvedAmountCents?: number | null;
  currency?: string;
  /** Proposed coverage of the renewal; applied to the document once paid. */
  approvedStartDate?: string | null;
  approvedEndDate?: string | null;
  paidAt?: string | null;
  /** Receipt reference/image uploaded by the customer (evidence only). */
  paidKey?: string | null;
  paidImage?: string | null;
  createdAt: Date;
  /** Null for renewals whose document link is missing. */
  insuranceDocument: Document | null;
}

export type RenewalStatus = "awaiting_approval" | "awaiting_payment" | "paid";
export interface GetRenewalsParams {
  page?: number;
  size?: number;
  userId?: number;
  documentId?: number;
  confirmed?: boolean;
  paid?: boolean;
  /** Customer name, phone, document number or renewal #id. */
  search?: string;
  status?: RenewalStatus;
}

export interface PaginationMeta {
  total: number;
  page: number;
  size: number;
  pages: number;
}

export type DocumentStatus =
  | "awaiting_approval"
  | "awaiting_payment"
  | "active"
  | "expiring"
  | "expired";

export interface DocumentsResponse {
  data: {
    data: Document[];
    total: number;
    page: number;
    size: number;
    totalPages: number;
    /** Per-status counts for the current filters (ignores the status filter). */
    counts?: Record<DocumentStatus, number>;
  };
}

export interface RenewDocumentsResponse {
  data: {
    data: DocumentRenew[];
    total: number;
    page: number;
    size: number;
    totalPages: number;
    counts?: Record<RenewalStatus, number>;
  };
}
export interface GetDocumentParams {
  page?: number;
  size?: number;
  companyId?: number;
  planId?: number;
  userId?: number;
  confirmed?: boolean;
  insuranceType?: InsuranceType;
  partnerId?: string;
  /** Customer name, phone, document number or #id. */
  search?: string;
  status?: DocumentStatus;
}

export const getDocuments = (
  params: GetDocumentParams,
): Promise<DocumentsResponse> => {
  return api.get("/document/getAll", { params });
};

export const getDocumentsRenews = (
  params: GetRenewalsParams,
): Promise<RenewDocumentsResponse> => {
  return api.get("/document/renew", { params });
};

export const getDocumentById = async (id: number): Promise<Document> => {
  const res = await api.get(`/document/${id}`);
  return res.data;
};

// The api instance defaults to JSON; without this header axios would turn FormData into JSON.
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

/** JSON, or multipart when a policy PDF goes with the approval. */
const withFile = (data: Record<string, string>, file?: File | null) => {
  if (!file) return [data] as const;
  const form = new FormData();
  Object.entries(data).forEach(([k, v]) => form.append(k, v));
  form.append("policyFile", file);
  return [form, MULTIPART] as const;
};

export const confirmDocument = async (
  id: number,
  data: {
    documentNumber: string;
    startDate: string;
    endDate: string;
    value: string;
  },
  policyFile?: File | null,
) => {
  const res = await api.patch(`/document/confirm/${id}`, ...withFile(data, policyFile));
  return res.data;
};

export const confirmRenew = async (
  id: number,
  data: { startDate: string; endDate: string; value: string },
  policyFile?: File | null,
) => {
  const res = await api.patch(`/document/renew/confirm/${id}`, ...withFile(data, policyFile));
  return res.data;
};

/* ---------- issued policy PDF ---------- */

export type PolicyKind = "document" | "renewal";
const policyBase = (kind: PolicyKind, id: number) =>
  kind === "document" ? `/document/${id}/policy-file` : `/document/renew/${id}/policy-file`;

export const POLICY_MAX_MB = 10;

/** Upload or replace the PDF. The customer is notified if the policy is already paid. */
export const uploadPolicyFile = async (kind: PolicyKind, id: number, file: File) => {
  const form = new FormData();
  form.append("policyFile", file);
  const res = await api.post(policyBase(kind, id), form, MULTIPART);
  return res.data as Required<PolicyFileInfo>;
};

export const removePolicyFile = async (kind: PolicyKind, id: number) => {
  const res = await api.delete(policyBase(kind, id));
  return res.data;
};

/**
 * Opens the PDF in a new tab through a 10-minute signed link. The tab is opened
 * first (synchronously) so popup blockers allow it.
 */
export async function openPolicyFile(kind: PolicyKind, id: number) {
  const tab = window.open("", "_blank");
  try {
    const res = await api.get(`${policyBase(kind, id)}/link`);
    const url = baseURL + String(res.data.path).replace(/^\//, "");
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/** Client-side check before uploading. */
export function policyFileProblem(file: File) {
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") return "اختر ملف PDF.";
  if (file.size > POLICY_MAX_MB * 1024 * 1024) return `حجم الملف أكبر من ${POLICY_MAX_MB} ميجابايت.`;
  return undefined;
}

/** Errors about the attached PDF (rather than the approval itself). */
export function isPolicyFileError(error: unknown) {
  if (!isAxiosError(error)) return false;
  const code = (error.response?.data as { code?: string } | undefined)?.code;
  return error.response?.status === 413 || (!!code && code.startsWith("POLICY_FILE"));
}

export function policyFileError(error: unknown) {
  if (!isAxiosError(error)) return "تعذر إتمام العملية. حاول مرة أخرى.";
  const body = (error.response?.data ?? {}) as { code?: string };
  switch (body.code) {
    case "POLICY_FILE_NOT_PDF":
      return "الملف ليس PDF صالحًا.";
    case "POLICY_FILE_NOT_APPROVED":
      return "اعتمد الطلب أولًا، ثم ارفع ملف الوثيقة.";
    case "POLICY_FILE_MISSING":
      return "لم يُرفع ملف لهذه الوثيقة.";
    case "POLICY_FILE_REQUIRED":
      return "اختر ملف PDF.";
    case "FORBIDDEN":
      return "إدارة ملفات الوثائق متاحة لمدير النظام فقط.";
  }
  if (error.response?.status === 413) return `حجم الملف أكبر من ${POLICY_MAX_MB} ميجابايت.`;
  if (error.response?.status === 404) return "الخادم لا يدعم ملفات الوثائق بعد. انشر آخر تحديث للـ API.";
  return "تعذر إتمام العملية. حاول مرة أخرى.";
}

export const deleteDocument = async (id: number) => {
  const res = await api.delete(`/document/${id}`);
  return res.data;
};

export const updateDocument = async (id: number, data: FormData) => {
  const res = await api.patch(`/document/update/${id}`, data, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};
