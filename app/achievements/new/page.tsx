import Link from "next/link";

import { AchievementEditor } from "@/components/achievement-editor";

export default function NewAchievementPage() {
  return (
    <div className="stack-lg">
      <div className="row between wrap">
        <h1>New Achievement</h1>
        <Link href="/achievements" className="button secondary">
          Back to list
        </Link>
      </div>
      <AchievementEditor mode="create" />
    </div>
  );
}
