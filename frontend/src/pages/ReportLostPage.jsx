import AppShell from "../components/AppShell";
import ReportItemForm from "../components/ReportItemForm";

export default function ReportLostPage() {
  return (
    <AppShell
      title="Report Lost Item"
      subtitle="Log your missing belonging and automatically scan active campus found reports."
    >
      <ReportItemForm reportType="lost" />
    </AppShell>
  );
}

