import { Suspense } from "react";
import { Planner } from "@/components/planner/planner";

export default function Page() {
  return (
    <Suspense>
      <Planner />
    </Suspense>
  );
}
