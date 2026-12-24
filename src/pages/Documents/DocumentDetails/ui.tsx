import { CheckCircle2, XCircle } from "lucide-react";

// بطاقة قسم موحّدة مع عنوان اختياري وأيقونة
export function SectionCard({
  title,
  icon,
  children,
  className = "",
}: {
  title?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white p-5 rounded-xl shadow-sm text-gray-700 ${className}`}>
      {title && (
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-100">
          {icon && <span className="text-[#1c46a2]">{icon}</span>}
          <h2 className="text-base font-semibold text-gray-800 m-0">{title}</h2>
        </div>
      )}
      {children}
    </div>
  );
}

// حقل معلومة: تسمية صغيرة + قيمة
export function InfoField({
  label,
  value,
}: {
  label: string;
  value?: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className="font-medium text-gray-800 m-0">
        {value ?? <span className="text-gray-400 font-normal">غير متوفر</span>}
      </p>
    </div>
  );
}

// شارة حالة (أخضر/أحمر) مع أيقونة
export function StatusPill({
  active,
  activeLabel,
  inactiveLabel,
}: {
  active: boolean;
  activeLabel: string;
  inactiveLabel: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 text-sm font-medium rounded-full ${
        active ? "text-green-700 bg-green-50" : "text-red-700 bg-red-50"
      }`}>
      {active ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

// خط سير الوثيقة: الطلب ← الاعتماد ← الدفع ← التغطية
export type Step = {
  label: string;
  detail?: React.ReactNode;
  state: "done" | "current" | "upcoming" | "warning";
};

export function StepTimeline({ steps }: { steps: Step[] }) {
  const dot = {
    done: "bg-green-500 text-white border-green-500",
    current: "bg-white text-[#1c46a2] border-[#1c46a2]",
    upcoming: "bg-white text-gray-300 border-gray-200",
    warning: "bg-red-500 text-white border-red-500",
  } as const;
  const line = (state: Step["state"]) =>
    state === "done" ? "bg-green-500" : "bg-gray-200";
  return (
    <ol className="grid grid-cols-2 md:grid-cols-4 gap-y-5 m-0 p-0 list-none">
      {steps.map((step, i) => (
        <li
          key={step.label}
          className="relative flex flex-col items-center text-center px-2"
          aria-current={step.state === "current" ? "step" : undefined}
        >
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className={`hidden md:block absolute top-4 left-0 h-0.5 w-1/2 ${line(step.state)}`}
            />
          )}
          {i > 0 && (
            <span
              aria-hidden
              className={`hidden md:block absolute top-4 right-0 h-0.5 w-1/2 ${line(steps[i - 1].state)}`}
            />
          )}
          <span
            className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 text-sm font-semibold ${dot[step.state]}`}
          >
            {step.state === "done" ? (
              <CheckCircle2 size={16} />
            ) : step.state === "warning" ? (
              <XCircle size={16} />
            ) : (
              (i + 1).toLocaleString("ar-EG")
            )}
          </span>
          <span
            className={`mt-2 text-sm font-medium ${
              step.state === "upcoming" ? "text-gray-400" : "text-gray-800"
            }`}
          >
            {step.label}
          </span>
          {step.detail && (
            <span className="mt-0.5 text-xs text-gray-500">{step.detail}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
