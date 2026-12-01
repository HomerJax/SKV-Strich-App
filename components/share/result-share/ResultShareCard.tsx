import PersonalWinnerCard from "./PersonalWinnerCard";
import { SportsEditorialLayout } from "./layouts/SportsEditorialLayout";
import { ExtendedResultShareData } from "./result-share.types";

export default function ResultShareCard({
  data,
}: {
  data: ExtendedResultShareData;
}) {
  if (data.personalWinnerName) return <PersonalWinnerCard data={data}/>;
  return <SportsEditorialLayout data={data} />;
}