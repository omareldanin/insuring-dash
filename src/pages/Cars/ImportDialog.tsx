import { useState, type DragEvent } from "react";
import { Dialog } from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { CheckCircle2, Download, FileSpreadsheet, Upload, X, XCircle } from "lucide-react";
import { queryClient } from "../../main";
import { carError, uploadCars, type UploadCarsResult } from "../../services/cars";
import { importReason, templateCsv } from "./car-utils";

const MAX = 5 * 1024 * 1024;

/** Adds or updates many cars from a CSV / Excel file (brand, carmodel, year, price). */
export default function ImportDialog({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [result, setResult] = useState<UploadCarsResult | null>(null);

  const upload = useMutation({
    mutationFn: (f: File) => uploadCars(f),
    onSuccess: (res) => {
      setResult(res);
      queryClient.invalidateQueries({ queryKey: ["cars"] });
      queryClient.invalidateQueries({ queryKey: ["makes"] });
      if (!res.failed) toast.success(`تم حفظ ${res.insertedOrUpdated.toLocaleString("ar-EG")} سيارة`);
    },
    onError: (e) => toast.error(carError(e).message, { duration: 6000 }),
  });

  const pick = (f?: File | null) => {
    if (!f) return;
    if (!/\.(csv|xlsx)$/i.test(f.name)) return toast.error("اختر ملف CSV أو Excel ‎(.xlsx).");
    if (f.size > MAX) return toast.error("حجم الملف أكبر من 5 ميجابايت.");
    setFile(f);
    setResult(null);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    pick(e.dataTransfer.files?.[0]);
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([templateCsv()], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "cars-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open onClose={upload.isPending ? undefined : onClose} fullWidth maxWidth="sm">
      <div dir="rtl" className="flex flex-col max-h-[90vh]">
        <header className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-[#121E2C] m-0">استيراد سيارات من ملف</h2>
            <p className="text-xs text-gray-500 m-0 mt-1">
              CSV أو Excel، حتى 5000 صف و5 ميجابايت.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100">
            <X size={18} />
          </button>
        </header>

        <div className="px-6 py-4 space-y-4 overflow-y-auto">
          <div className="rounded-xl bg-gray-50 p-4 text-xs text-gray-600 space-y-2">
            <p className="m-0">
              الصف الأول عناوين الأعمدة بالإنجليزي بالضبط:
            </p>
            <div dir="ltr" className="flex flex-wrap gap-1.5 justify-end">
              {["brand", "carmodel", "year", "price"].map((c) => (
                <code key={c} className="px-2 py-0.5 rounded bg-white ring-1 ring-gray-200 text-gray-800">
                  {c}
                </code>
              ))}
            </div>
            <ul className="m-0 pr-4 space-y-1">
              <li>price هو السعر المقترح الذي يظهر للعميل؛ 0 يعني أن العميل يكتبه.</li>
              <li>الماركات والموديلات الجديدة تُضاف تلقائيًا، والسنين الموجودة يتحدث سعرها من الملف.</li>
            </ul>
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex items-center gap-1.5 font-medium text-[#1c46a2] hover:underline">
              <Download size={14} />
              تحميل ملف نموذج
            </button>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
            className={`flex flex-col items-center justify-center gap-2 py-8 rounded-xl border-2 border-dashed cursor-pointer transition ${
              over ? "border-[#1c46a2] bg-[#1c46a2]/5" : "border-gray-300 hover:border-gray-400"
            }`}>
            {file ? (
              <>
                <FileSpreadsheet size={32} className="text-emerald-600" />
                <span className="text-sm font-medium text-gray-800" dir="ltr">
                  {file.name}
                </span>
                <span className="text-xs text-gray-500">
                  {(file.size / 1024).toLocaleString("ar-EG", { maximumFractionDigits: 0 })} ك.ب · اضغط لاختيار ملف آخر
                </span>
              </>
            ) : (
              <>
                <Upload size={30} className="text-gray-400" />
                <span className="text-sm text-gray-700">اسحب الملف هنا أو اضغط للاختيار</span>
              </>
            )}
            <input
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>

          {result && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-gray-50 p-3">
                  <span className="block text-[11px] text-gray-500">صفوف الملف</span>
                  <strong className="text-lg text-gray-800">{result.totalRows.toLocaleString("ar-EG")}</strong>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <span className="flex items-center justify-center gap-1 text-[11px] text-emerald-700">
                    <CheckCircle2 size={12} />
                    أضيفت أو حُدّثت
                  </span>
                  <strong className="text-lg text-emerald-700">{result.insertedOrUpdated.toLocaleString("ar-EG")}</strong>
                </div>
                <div className={`rounded-xl p-3 ${result.failed ? "bg-red-50" : "bg-gray-50"}`}>
                  <span className={`flex items-center justify-center gap-1 text-[11px] ${result.failed ? "text-red-700" : "text-gray-500"}`}>
                    <XCircle size={12} />
                    لم تُحفظ
                  </span>
                  <strong className={`text-lg ${result.failed ? "text-red-700" : "text-gray-800"}`}>
                    {result.failed.toLocaleString("ar-EG")}
                  </strong>
                </div>
              </div>
              {result.errors.length > 0 && (
                <div className="rounded-xl border border-red-100 overflow-hidden">
                  <p className="text-xs font-medium text-red-700 bg-red-50 px-3 py-2 m-0">
                    صفوف تحتاج تصحيحًا (أصلحها في الملف وارفعه مرة أخرى)
                  </p>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-gray-500 bg-gray-50">
                          <th className="p-2 text-right font-medium">الصف</th>
                          <th className="p-2 text-right font-medium">البيانات</th>
                          <th className="p-2 text-right font-medium">السبب</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.errors.slice(0, 200).map((e) => (
                          <tr key={e.row} className="border-t border-gray-100">
                            <td className="p-2 tabular-nums">{e.row}</td>
                            <td className="p-2 text-gray-600" dir="ltr">
                              {[e.data.brand, e.data.carmodel, e.data.year, e.data.price]
                                .map((v) => (v === undefined || v === "" ? "—" : String(v)))
                                .join(" · ")}
                            </td>
                            <td className="p-2 text-red-700">{importReason(e.reason)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50/60">
          <button
            type="button"
            onClick={onClose}
            disabled={upload.isPending}
            className="px-4 h-9 text-sm rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50">
            {result ? "إغلاق" : "إلغاء"}
          </button>
          <button
            type="button"
            onClick={() => file && upload.mutate(file)}
            disabled={!file || upload.isPending}
            className="inline-flex items-center gap-1.5 px-5 h-9 text-sm font-medium rounded-lg text-white bg-gradient-to-l from-[#1c46a2] to-[#2a8fb0] disabled:opacity-50 disabled:cursor-not-allowed">
            <Upload size={15} />
            {upload.isPending ? "جارٍ الرفع…" : result ? "رفع مرة أخرى" : "رفع الملف"}
          </button>
        </footer>
      </div>
    </Dialog>
  );
}
