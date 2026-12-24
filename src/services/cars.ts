import { isAxiosError } from "axios";
import { api } from "../api/api";

export interface GetCarsParams {
  make?: string;
  model?: string;
  year?: number;
  /** Make, model or a 4-digit year. */
  search?: string;
  /** false: cars without a suggested price only. */
  priced?: boolean;
  page?: number;
  size?: number;
}

export interface CarMakeResponse {
  id: number;
  name: string;
}

export interface CarModelResponse {
  id: number;
  name: string;
  make: CarMakeResponse;
}

export interface CarResponse {
  id: number;
  year: number;
  /** Suggested car value the app pre-fills; 0 = the customer types it. */
  minimumPrice?: number | null;
  createdAt: Date;
  modelId?: number;
  model: CarModelResponse;
  /** Policies issued for this car (updated API). */
  _count?: { insuranceDocumentCarInfos: number };
}

export interface CarsSummary {
  makes: number;
  models: number;
  years: number;
  unpriced: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface CarsResponse {
  data: {
    data: CarResponse[];
    meta: PaginationMeta;
    summary?: CarsSummary;
  };
}

export const getCars = (params: GetCarsParams): Promise<CarsResponse> => {
  return api.get("/cars/getAll", { params });
};

export const getMakes = async (): Promise<
  {
    id: number;
    name: string;
  }[]
> => {
  const res = await api.get("/cars/makes");
  return res.data;
};

export const getModels = async (
  makeId: number | null,
): Promise<
  {
    id: number;
    name: string;
  }[]
> => {
  const res = await api.get("/cars/models/" + makeId);
  return res.data;
};

export const getYears = async (
  modelId: number,
): Promise<
  {
    id: number;
    year: number;
    minimumPrice?: number | null;
  }[]
> => {
  const res = await api.get("/cars/years/" + modelId);
  return res.data;
};

export const deleteCar = async (id: number | undefined) => {
  const respone = await api.delete("/cars/" + id);
  return respone.data;
};

export const createCar = (data: {
  make: string;
  model: string;
  year: number;
  minimumPrice: number;
}) => {
  return api.post("/cars/full", data);
};

export const updateCar = (
  data: Partial<{
    make: string;
    model: string;
    year: number;
    minimumPrice: number;
  }>,
  id: number,
) => {
  return api.patch(`/cars/${id}`, data);
};

/** One make and model with several years; existing years are skipped. */
export const createCarYears = async (data: {
  make: string;
  model: string;
  years: { year: number; minimumPrice?: number }[];
}): Promise<{
  make: { id: number; name: string };
  model: { id: number; name: string };
  created: number[];
  skipped: number[];
}> => {
  const res = await api.post("/cars/years/bulk", data);
  return res.data;
};

/** Fixes a make's name for every model and year under it. */
export const renameMake = (id: number, name: string) =>
  api.patch(`/cars/makes/${id}`, { name });

/** Fixes a model's name for all its years. */
export const renameModel = (id: number, name: string) =>
  api.patch(`/cars/models/${id}`, { name });

export interface UploadCarsResult {
  totalRows: number;
  insertedOrUpdated: number;
  failed: number;
  errors: { row: number; reason: string; data: Record<string, unknown> }[];
}

/** CSV or Excel with columns brand, carmodel, year, price. Existing years get the file's price. */
export const uploadCars = async (file: File): Promise<UploadCarsResult> => {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post("/cars/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

/* ---------- errors ---------- */

const known: Record<string, string> = {
  "Car with same make, model and year already exists": "هذه السيارة (الماركة والموديل والسنة) موجودة بالفعل.",
  "Another car already exists with same make, model and year": "يوجد سيارة أخرى بنفس الماركة والموديل والسنة.",
  "Car not found": "السيارة غير موجودة. حدّث الصفحة.",
  "Unsupported file type": "نوع الملف غير مدعوم. استخدم CSV أو Excel ‎(.xlsx).",
  "A file can have at most 5000 rows": "الملف أكبر من 5000 صف. قسّمه لأكثر من ملف.",
  "Choose a CSV or Excel file": "اختر ملف CSV أو Excel.",
};

export function carError(error: unknown): { message: string; existingId?: number } {
  if (!isAxiosError(error)) return { message: "تعذر إتمام الطلب. حاول مرة أخرى." };
  const body = (error.response?.data ?? {}) as {
    message?: string | string[];
    code?: string;
    count?: number;
    id?: number;
  };
  switch (body.code) {
    case "CAR_IN_USE":
      return {
        message: `صدرت ${body.count?.toLocaleString("ar-EG") ?? ""} وثيقة لهذه السيارة، فلا يمكن حذفها؛ كانت ستفقد بيانات سيارتها.`,
      };
    case "CAR_EXISTS":
      return { message: known[body.message as string] ?? "هذه السيارة موجودة بالفعل.", existingId: body.id };
    case "CAR_NAME_TAKEN":
      return { message: "يوجد اسم مطابق بالفعل. اختر اسمًا آخر أو انقل السنوات للاسم الموجود." };
    case "CAR_YEAR_INVALID":
      return { message: "السنة خارج النطاق المسموح." };
    case "FORBIDDEN":
      return { message: "تعديل قائمة السيارات متاح لمدير النظام فقط." };
  }
  const message = Array.isArray(body.message) ? body.message[0] : body.message;
  if (message && known[message]) return { message: known[message] };
  const status = error.response?.status;
  if (status === 413) return { message: "حجم الملف أكبر من 5 ميجابايت." };
  if (status === 401) return { message: "انتهت الجلسة. سجّل الدخول مرة أخرى." };
  if (status === 403) return { message: "ليس لديك صلاحية لهذه العملية." };
  if (status === 404) return { message: "الخادم لا يدعم هذه العملية بعد. انشر آخر تحديث للـ API." };
  if (status === 400) return { message: "تحقق من البيانات المدخلة وحاول مرة أخرى." };
  return { message: "تعذر إتمام الطلب. حاول مرة أخرى." };
}

export const getCarById = async (id: number): Promise<CarResponse> => {
  const res = await api.get(`/cars/${id}`);
  return res.data;
};
