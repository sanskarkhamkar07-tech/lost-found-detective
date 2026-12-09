import AppShell from "../components/AppShell";
import ReportItemForm from "../components/ReportItemForm";

export default function ReportFoundPage() {
  return (
    <AppShell
      title="Report Found Item"
      subtitle="Log a discovered belonging, specify custody desk, and notify potential owners."
    >
      <ReportItemForm reportType="found" />
    </AppShell>
  );
}

