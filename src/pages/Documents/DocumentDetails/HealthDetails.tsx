import { Stethoscope, Users } from "lucide-react";
import type { Document } from "../../../services/documents";
import UploadedFiles from "./UploadedFiles";
import { SectionCard, InfoField } from "./ui";
import { egp, fileUrl } from "../document-status";

const HEALTH_TYPES: Record<string, string> = {
  INDIVIDUAL: "فردي",
  FAMILY: "عائلي",
  GROUP: "جماعي",
};

export default function HealthDetails({
  health,
}: {
  health: Document["healthInfo"];
}) {
  const membersTotal = health.members.reduce((sum, m) => sum + m.price, 0);
  return (
    <SectionCard title="تفاصيل التأمين الصحي" icon={<Stethoscope size={18} />}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
        <InfoField
          label="النوع"
          value={HEALTH_TYPES[health.type] ?? health.type}
        />
        {health.groupName && (
          <InfoField label="اسم الشركة" value={health.groupName} />
        )}
        <InfoField label="عدد الأعضاء" value={health.members.length} />
        <InfoField label="الإجمالي" value={egp(health.totalPrice)} />
      </div>

      {health.groupName && (
        <div className="mb-6">
          <UploadedFiles
            title="مستندات الشركة"
            files={[
              {
                name: "السجل التجاري",
                url: fileUrl(health.companyCommercialRegister),
              },
              {
                name: "البطاقة الضريبية",
                url: fileUrl(health.companyTaxRegister),
              },
            ]}
          />
        </div>
      )}

      {health.members.length > 0 && (
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="flex items-center gap-2 font-semibold text-gray-800 m-0">
              <Users size={16} className="text-[#1c46a2]" />
              الأعضاء ({health.members.length.toLocaleString("ar-EG")})
            </h3>
            {membersTotal !== health.totalPrice && (
              <span className="text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded">
                مجموع أسعار الأعضاء {egp(membersTotal)} لا يساوي الإجمالي
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {health.members.map((m, i) => (
              <div
                key={m.id}
                className="border border-gray-100 rounded-lg p-4 bg-gray-50/60"
              >
                <p className="text-xs font-semibold text-gray-500 mb-3">
                  عضو {(i + 1).toLocaleString("ar-EG")}
                </p>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <InfoField label="العمر" value={`${m.age} سنة`} />
                  <InfoField
                    label="الجنس"
                    value={m.gender === "male" ? "ذكر" : "أنثى"}
                  />
                  <InfoField label="السعر" value={egp(m.price)} />
                </div>
                <UploadedFiles
                  files={[
                    { name: "صورة شخصية", url: fileUrl(m.image) },
                    { name: "بطاقة الهوية", url: fileUrl(m.idImage) },
                  ]}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  );
}
