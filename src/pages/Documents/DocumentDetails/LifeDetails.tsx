import { HeartPulse } from "lucide-react";
import type { Document } from "../../../services/documents";
import UploadedFiles from "./UploadedFiles";
import { SectionCard, InfoField } from "./ui";
import { egp, fileUrl } from "../document-status";

export default function LifeDetails({ life }: { life: Document["lifeInfo"] }) {
  return (
    <SectionCard title="تفاصيل تأمين الحياة" icon={<HeartPulse size={18} />}>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-5">
        <InfoField label="مبلغ التأمين" value={egp(life.price)} />
        <InfoField label="النسبة" value={`${life.persitage}%`} />
        <InfoField label="القسط المحسوب" value={egp(life.finalPrice)} />
      </div>

      <UploadedFiles
        title="المستندات"
        files={[{ name: "بطاقة الهوية", url: fileUrl(life.idImage) }]}
      />
    </SectionCard>
  );
}
