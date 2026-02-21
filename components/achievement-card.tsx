import type { Achievement } from "@/lib/types";

type Props = {
  achievement: Pick<
    Achievement,
    | "title"
    | "cardText"
    | "rewardText"
    | "imagePath"
  >;
  id?: string;
};

export function AchievementCard({ achievement, id }: Props) {
  return (
    <article className="achievement-card" id={id}>
      <p className="achievement-kicker">NEW ACHIEVEMENT!</p>
      <h2>{achievement.title}</h2>

      {achievement.imagePath ? (
        <div className="achievement-image-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={achievement.imagePath} alt={achievement.title} className="achievement-image" />
        </div>
      ) : null}

      <p className="achievement-body">{achievement.cardText}</p>

      <div className="achievement-reward">
        <p className="achievement-reward-label">REWARD</p>
        <p className="achievement-reward-text">{achievement.rewardText}</p>
      </div>
    </article>
  );
}
