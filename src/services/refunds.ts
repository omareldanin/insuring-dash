import { api } from "../api/api";
import type { Document } from "./documents";

export type RefundStatus = "processing" | "confirmed" | "canceled";

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  processing: "تحت المعالجة",
  confirmed: "تمت الموافقة",
  canceled: "مرفوض",
};

export interface RefundRequest {
  id: number;
  status: RefundStatus;
  carNumber: string;
  createdAt: string;
  updatedAt?: string;
  idImage?: string | null;
  carLicence?: string | null;
  driveLicence?: string | null;
  /** Written by the customer when filing the claim. */
  description: string;
  /** Latest message from the admin to the customer. */
  adminNote?: string | null;
  /** Null for claims whose document link is missing. */
  insuranceDocument: Document | null;
}

export interface GetRefundsParams {
  page?: number;
  size?: number;
  userId?: number;
  documentId?: number;
  status?: RefundStatus;
  /** Customer name, phone, document number, car number or #id. */
  search?: string;
}

export interface RefundsDocumentsResponse {
  data: {
    data: RefundRequest[];
    total: number;
    page: number;
    size: number;
    totalPages: number;
    counts?: Record<RefundStatus, number>;
  };
}

export const getDocumentsRefunds = (
  params: GetRefundsParams,
): Promise<RefundsDocumentsResponse> => api.get("/document/refund", { params });

/** Admin: change the claim status and/or send a message to the customer. */
export const updateRefund = async (
  id: number,
  data: { status?: RefundStatus; adminNote?: string },
) => {
  const res = await api.patch(`/document/refund/${id}`, data);
  return res.data;
};
