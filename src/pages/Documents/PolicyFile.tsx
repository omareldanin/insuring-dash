import { useRef, useState, type DragEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Eye, FileText, Lock, RefreshCcw, Trash2, Upload, X } from "lucide-react";
import { queryClient } from "../../main";
import {
  openPolicyFile,
  POLICY_MAX_MB,
  policyFileError,
  policyFileProblem,
  removePolicyFile,
  uploadPolicyFile,
  type PolicyFileInfo,
  type PolicyKind,
} from "../../services/documents";
import { formatDate } from "./document-status";

const refresh = () =>
  ["document", "documents", "renews"].forEach((key) =>
    queryClient.invalidateQueries({ queryKey: [key] }),
  );

const sizeLabel = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("ar-EG")} ك.ب`
    : `${(bytes / 1024 / 1024).toLocaleString("ar-EG", { maximumFractionDigits: 1 })} م.ب`;

/** Optional PDF chosen inside the approval dialog. */
export function PolicyFilePicker({
  file,
  onChange,
  currentName,
  renewal,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  /** File already stored (editing an approval): a new one replaces it. */
  currentName?: string | null;
  renewal?: boolean;
}) {
  const [over, setOver] = useState(false);
  const pick = (f?: File | null) => {
    if (!f) return;
    const problem = policyFileProblem(f);
    if (problem) return toast.error(problem);
    onChange(f);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    pick(e.dataTransfer.files?.[0]);
  };

  return (
    <div>
      <span className="block text-sm">
        ملف {renewal ? "التجديد" : "الوثيقة"} PDF{" "}
        <span className="text-xs text-gray-400">(اختياري)</span>
      </span>
      {file ? (
        <div className="mt-1 flex items-center gap-3 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60">
          <FileText size={20} className="shrink-0 text-emerald-700" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-gray-800 truncate m-0" dir="auto">
              {file.name}
            </p>
            <p className="text-[11px] text-gray-500 m-0">
              {sizeLabel(file.size)}
              {currentName && " · يحل محل الملف الحالي"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="إزالة الملف"
            className="w-7 h-7 shrink-0 inline-flex items-center justify-center rounded-md text-gray-500 hover:bg-white">
            <X size={15} />
          </button>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          className={`mt-1 flex items-center gap-3 p-3 rounded-lg border-2 border-dashed cursor-pointer transition ${
            over ? "border-[#1c46a2] bg-[#1c46a2]/5" : "border-gray-300 hover:border-gray-400"
          }`}>
          <Upload size={18} className="shrink-0 text-gray-400" />
          <span className="text-xs text-gray-600">
            {currentName ? (
              <>
                الملف الحالي: <bdi className="font-medium text-gray-800">{currentName}</bdi>. اختر ملفًا لاستبداله.
              </>
            ) : (
              <>اسحب ملف PDF هنا أو اضغط للاختيار (حتى {POLICY_MAX_MB} ميجابايت)</>
            )}
          </span>
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
      <p className="flex items-center gap-1 text-[11px] text-gray-500 m-0 mt-1">
        <Lock size={11} />
        يظهر للعميل في التطبيق بعد الدفع. تستطيع رفعه أو تغييره لاحقًا من صفحة الوثيقة.
      </p>
    </div>
  );
}

function useFileActions(kind: PolicyKind, id: number) {
  const [opening, setOpening] = useState(false);
  const upload = useMutation({
    mutationFn: (file: File) => uploadPolicyFile(kind, id, file),
    onSuccess: () => {
      toast.success("تم رفع الملف");
      refresh();
    },
    onError: (e) => toast.error(policyFileError(e), { duration: 6000 }),
  });
  const remove = useMutation({
    mutationFn: () => removePolicyFile(kind, id),
    onSuccess: () => {
      toast.success("تم حذف الملف");
      refresh();
    },
    onError: (e) => toast.error(policyFileError(e)),
  });
  const open = async () => {
    setOpening(true);
    try {
      await openPolicyFile(kind, id);
    } catch (e) {
      toast.error(policyFileError(e));
    } finally {
      setOpening(false);
    }
  };
  const choose = (file?: File | null) => {
    if (!file) return;
    const problem = policyFileProblem(file);
    if (problem) return toast.error(problem);
    upload.mutate(file);
  };
  return { upload, remove, open, opening, choose };
}

/** Policy PDF on the document page: view, upload, replace, remove. */
export function PolicyFilePanel({
  kind,
  id,
  info,
  confirmed,
  paid,
  canManage,
}: {
  kind: PolicyKind;
  id: number;
  info: PolicyFileInfo;
  confirmed: boolean;
  paid: boolean;
  canManage: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { upload, remove, open, opening, choose } = useFileActions(kind, id);
  const has = !!info.policyFileName;

  if (!confirmed)
    return <p className="text-sm text-gray-500 m-0">يُرفع ملف الوثيقة مع الاعتماد أو بعده.</p>;

  return (
    <div className="space-y-3">
      {has ? (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
          <FileText size={22} className="shrink-0 text-red-600" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-gray-800 truncate m-0" dir="auto" title={info.policyFileName ?? ""}>
              {info.policyFileName}
            </p>
            <p className="text-[11px] text-gray-500 m-0">رُفع {formatDate(info.policyFileAt)}</p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-500 m-0">لم يُرفع ملف بعد.</p>
      )}

      <p className={`text-[11px] m-0 ${paid ? "text-emerald-700" : "text-gray-500"}`}>
        {paid
          ? has
            ? "متاح للعميل في التطبيق."
            : "سيصل إشعار للعميل عند رفع الملف."
          : "يظهر للعميل في التطبيق بعد الدفع."}
      </p>

      <div className="flex flex-wrap gap-2">
        {has && (
          <button
            type="button"
            onClick={open}
            disabled={opening}
            className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50">
            <Eye size={14} />
            {opening ? "جارٍ الفتح…" : "عرض"}
          </button>
        )}
        {canManage && (
          <>
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={upload.isPending}
              className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium rounded-lg bg-[#1c46a2] text-white disabled:opacity-50">
              {has ? <RefreshCcw size={14} /> : <Upload size={14} />}
              {upload.isPending ? "جارٍ الرفع…" : has ? "استبدال" : "رفع ملف PDF"}
            </button>
            {has &&
              (confirmRemove ? (
                <span className="inline-flex items-center gap-1.5 text-xs">
                  <span className="text-gray-600">حذف الملف؟</span>
                  <button
                    type="button"
                    onClick={() => remove.mutate(undefined, { onSettled: () => setConfirmRemove(false) })}
                    disabled={remove.isPending}
                    className="px-2.5 h-8 rounded-lg bg-red-600 text-white disabled:opacity-50">
                    حذف
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="px-2.5 h-8 rounded-lg bg-gray-100 text-gray-700">
                    إلغاء
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-medium rounded-lg bg-red-50 text-red-700 hover:bg-red-100">
                  <Trash2 size={14} />
                  حذف
                </button>
              ))}
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

/** Compact control for a renewal row: open the PDF, or upload one (admins). */
export function PolicyFileButton({
  kind,
  id,
  info,
  canUpload,
}: {
  kind: PolicyKind;
  id: number;
  info: PolicyFileInfo;
  canUpload: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { upload, open, opening, choose } = useFileActions(kind, id);
  const has = !!info.policyFileName;
  if (!has && !canUpload) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => (has ? open() : input.current?.click())}
        disabled={opening || upload.isPending}
        title={has ? `عرض ${info.policyFileName}` : "رفع ملف PDF للتجديد"}
        aria-label={has ? `عرض ملف التجديد #${id}` : `رفع ملف PDF للتجديد #${id}`}
        className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition disabled:opacity-50 ${
          has ? "text-red-700 bg-red-50 hover:bg-red-100" : "text-gray-500 bg-gray-100 hover:bg-gray-200"
        }`}>
        {upload.isPending ? <RefreshCcw size={15} className="animate-spin" /> : has ? <FileText size={16} /> : <Upload size={15} />}
      </button>
      {canUpload && (
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(e) => {
            choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      )}
    </>
  );
}
