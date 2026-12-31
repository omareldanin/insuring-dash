import { Car, Copy } from "lucide-react";
import toast from "react-hot-toast";
import type { Document } from "../../../services/documents";
import UploadedFiles from "./UploadedFiles";
import { SectionCard, InfoField } from "./ui";
import { egp, fileUrl } from "../document-status";

const CONDITION: Record<string, { label: string; className: string }> = {
  new: { label: "جديدة", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  used: { label: "مستعملة", className: "bg-gray-100 text-gray-700 ring-gray-200" },
};

export default function CarDetails({ car }: { car: Document["carInfo"] }) {
  const condition = car.carType ? CONDITION[car.carType] : undefined;
  const isNew = car.carType === "new";

  // New cars: ID and the purchase invoice (or chassis number) instead of the
  // car licence; the driving licence may be missing. Used cars: the usual three.
  const files = isNew
    ? [
        { name: "فاتورة الشراء", url: fileUrl(car.purchaseInvoice) },
        { name: "بطاقة الهوية", url: fileUrl(car.idImage) },
        { name: "رخصة القيادة (اختياري)", url: fileUrl(car.driveLicence) },
      ]
    : [
        { name: "بطاقة الهوية", url: fileUrl(car.idImage) },
        { name: "رخصة السيارة", url: fileUrl(car.carLicence) },
        { name: "رخصة القيادة", url: fileUrl(car.driveLicence) },
        ...(car.purchaseInvoice
          ? [{ name: "فاتورة الشراء", url: fileUrl(car.purchaseInvoice) }]
          : []),
      ];

  const copyChassis = async () => {
    if (!car.chassisNumber) return;
    try {
      await navigator.clipboard.writeText(car.chassisNumber);
      toast.success("تم نسخ رقم الشاسيه");
    } catch {
      toast.error("تعذر النسخ");
    }
  };

  return (
    <SectionCard title="تفاصيل السيارة" icon={<Car size={18} />}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
        <InfoField
          label="السيارة"
          value={`${car.carYear.model.make.name} ${car.carYear.model.name} ${car.carYear.year}`}
        />
        <InfoField
          label="حالة السيارة"
          value={
            condition && (
              <span
                className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ring-1 ${condition.className}`}
              >
                {condition.label}
              </span>
            )
          }
        />
        <InfoField label="قيمة السيارة" value={egp(car.price)} />
        <InfoField label="نسبة التأمين" value={`${car.persitage}%`} />
        <InfoField label="القسط المحسوب" value={egp(car.finalPrice)} />
        {(isNew || car.chassisNumber) && (
          <InfoField
            label="رقم الشاسيه"
            value={
              car.chassisNumber ? (
                <span className="inline-flex items-center gap-1.5">
                  <span dir="ltr" className="font-mono tracking-wide">
                    {car.chassisNumber}
                  </span>
                  <button
                    type="button"
                    onClick={copyChassis}
                    title="نسخ"
                    className="text-gray-400 hover:text-[#1c46a2]"
                  >
                    <Copy size={14} />
                  </button>
                </span>
              ) : undefined
            }
          />
        )}
      </div>

      <UploadedFiles title="المستندات" files={files} />
    </SectionCard>
  );
}
