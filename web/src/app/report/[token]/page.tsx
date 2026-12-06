import { ReportClient } from "@/components/ReportClient";

// Report tokens are dynamic, so allow this route to block prerendering.
export const instant = false;

type ReportPageProps = {
  params: Promise<{ token: string }>;
};

export default async function ReportPage({ params }: ReportPageProps) {
  const { token } = await params;
  return <ReportClient token={token} />;
}
