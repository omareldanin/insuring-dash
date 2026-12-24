import { Car, HeartPulse, ShieldCheck, Users } from "lucide-react";
import type { PlanKind } from "./plan-utils";

const ICONS = { CAR: Car, HEALTH: HeartPulse, HEALTH_GROUP: Users, LIFE: ShieldCheck };

export default function PlanIcon({ kind, size = 18 }: { kind: PlanKind; size?: number }) {
  const Icon = ICONS[kind];
  return <Icon size={size} aria-hidden="true" />;
}
