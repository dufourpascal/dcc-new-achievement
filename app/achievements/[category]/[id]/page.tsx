import Link from "next/link";
import { notFound } from "next/navigation";

import { AchievementEditor } from "@/components/achievement-editor";
import { getAchievement } from "@/lib/storage";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ category: string; id: string }>;
};

export default async function AchievementDetailPage({ params }: Props) {
  const { category, id } = await params;
  const item = await getAchievement(category, id);

  if (!item) {
    notFound();
  }

  return (
    <div className="stack-lg">
      <div className="row between wrap">
        <h1>Edit Achievement</h1>
        <Link href="/achievements" className="button secondary">
          Back to list
        </Link>
      </div>
      <AchievementEditor mode="edit" initial={item} />
    </div>
  );
}
