import { Car } from "lucide-react";
import type { Document } from "../../../services/documents";
import UploadedFiles from "./UploadedFiles";
import { SectionCard, InfoField } from "./ui";
import { egp, fileUrl } from "../document-status";

export default function CarDetails({ car }: { car: Document["carInfo"] }) {
  return (
    <SectionCard title="تفاصيل السيارة" icon={<Car size={18} />}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
        <InfoField
          label="السيارة"
          value={`${car.carYear.model.make.name} ${car.carYear.model.name} ${car.carYear.year}`}
        />
        <InfoField label="قيمة السيارة" value={egp(car.price)} />
        <InfoField label="نسبة التأمين" value={`${car.persitage}%`} />
        <InfoField label="القسط المحسوب" value={egp(car.finalPrice)} />
      </div>

      <UploadedFiles
        title="المستندات"
        files={[
          { name: "بطاقة الهوية", url: fileUrl(car.idImage) },
          { name: "رخصة السيارة", url: fileUrl(car.carLicence) },
          { name: "رخصة القيادة", url: fileUrl(car.driveLicence) },
        ]}
      />
    </SectionCard>
  );
}
