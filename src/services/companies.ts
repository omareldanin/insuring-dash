import { api } from "../api/api";

export interface OptionType {
  value: string;
  label: string;
}
export const companyOptions: OptionType[] = [
  {
    value: "SOLIDARITY",
    label: "متوافق مع الشريعة الإسلامية",
  },
  {
    value: "COMMERCIAL",
    label: "تأمين",
  },
];

export interface GetCompanyParams {
  search?: string;
  insuranceType?: string;
  companyType?: string;
  page?: number;
  size?: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  size: number;
  pages: number;
}
export interface Company {
  id: number;
  createdAt: Date;
  name: string;
  arName: string;
  link?: string;
  logo?: string;
  email: string;
  ruleType: string;
  /** Claims email (sent as `link` from the company form). */
  refundEmail?: string | null;
  paymentType?: string;
  paymentLink?: string | null;
  bankName?: string | null;
  accountNumber?: string | null;
  /** The company's own UPG account. Keys are never returned, only whether one is stored. */
  upgEnabled?: boolean;
  upgMerchantId?: string | null;
  upgTerminalId?: string | null;
  upgHasSecretKey?: boolean;
  companyType: "SOLIDARITY" | "COMMERCIAL";
  insuranceTypes: string[];
}

export const getCompanies = async (
  params: GetCompanyParams,
): Promise<{
  data: Company[];
  meta: PaginationMeta;
}> => {
  const res = await api.get("/insurance-companies/getAll", { params });
  return res.data;
};

export const getStatiscs = async (): Promise<{
  totalUsers: number;
  totalPartners: number;
  totalCompanies: number;
  totalDocuments: number;
  totalConfirmed: number;
  totalNotConfirmed: number;
  companiesChart: {
    companyId: number;
    companyName: string;
    documents: number;
  }[];
}> => {
  const res = await api.get("/insurance-companies/statistics");
  return res.data;
};

export const deleteCompany = async (id: number | undefined) => {
  const respone = await api.delete("/insurance-companies/" + id);
  return respone.data;
};

export const createCompany = (data: any) => {
  return api.post("/insurance-companies/create", data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

export const getCompanyById = async (id: number) => {
  const res = await api.get(`/insurance-companies/${id}`);
  return res.data;
};

export const updateCompany = (id: number, data: any) => {
  return api.patch(`/insurance-companies/${id}`, data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};
