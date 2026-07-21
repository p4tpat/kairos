import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
} from "../components/ui";
import { useAppContext } from "../context/AppContext";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { SchedulePreview } from "./SchedulePreview";

export function AdminDashboard() {
  const {
    sections,
    subjects,
    instructors,
    rooms,
    isSchedulePublished,
    publishSchedule,
    deleteSection,
    deleteSubject,
    deleteInstructor,
    deleteRoom,
  } = useAppContext();
  const [versions, setVersions] = useState<number[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasRequestedElements, setHasRequestedElements] = useState(false);

  // View schedule modal state
  const [viewScheduleVersion, setViewScheduleVersion] = useState<number | null>(
    null,
  );

  const handleGenerateSchedule = () => {
    if (!hasRequestedElements) {
      setHasRequestedElements(true);
      window.dispatchEvent(new Event("runStageTriggered"));
      return;
    }

    setIsProcessing(true);
    window.dispatchEvent(new Event("runStageTriggered"));

    setTimeout(() => {
      setVersions([...versions, versions.length + 1]);
      setIsProcessing(false);
    }, 2000);
  };

  const handleViewSchedule = (version: number) => {
    setViewScheduleVersion(version);
  };

  const closeViewSchedule = () => {
    setViewScheduleVersion(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <div className="flex items-center gap-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm font-medium rounded-md border border-green-200 dark:border-green-800/50 shadow-sm">
          <CheckCircle2 size={16} />
          <span>System Healthy</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Schedules</CardTitle>
            </CardHeader>
            <CardContent>
              {versions.length === 0 ? (
                <div className="text-center py-8 bg-neutral-50 dark:bg-neutral-900/50 rounded-lg border border-dashed border-neutral-200 dark:border-neutral-800 mb-6">
                  <p className="text-neutral-500 dark:text-neutral-400">
                    No generated schedules
                  </p>
                  {hasRequestedElements && (
                    <p className="text-red-500 text-sm mt-2 font-medium">
                      please fill in the required elements
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 mb-6">
                  {versions.map((v) => (
                    <div
                      key={v}
                      onClick={() => handleViewSchedule(v)}
                      className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 rounded-md border border-blue-100 dark:border-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
                    >
                      <span className="font-medium text-sm">Version {v}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-center mt-2">
                <Button
                  variant="primary"
                  onClick={handleGenerateSchedule}
                  disabled={isProcessing}
                  className="w-full sm:w-auto"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 size={16} className="mr-2 animate-spin" />{" "}
                      Generating...
                    </>
                  ) : (
                    <>Generate Schedule</>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
          <Button
            variant="outline"
            onClick={() => setVersions([])}
            className="w-full text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-red-900/30 dark:hover:bg-red-900/20 dark:hover:text-red-400"
          >
            Delete Version History
          </Button>
        </div>

        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[
                  { label: "Total Sections", value: sections.length },
                  { label: "Total Subjects", value: subjects.length },
                  { label: "Total Instructors", value: instructors.length },
                  { label: "Total Rooms", value: rooms.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="flex items-center justify-between p-3 bg-neutral-50 dark:bg-neutral-900/50 rounded-lg border border-neutral-100 dark:border-neutral-800/50"
                  >
                    <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
                      {stat.label}
                    </span>
                    <span className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                      {stat.value}
                    </span>
                  </div>
                ))}

                <Button
                  variant="outline"
                  onClick={() => {
                    sections.forEach((s) => deleteSection(s.id));
                    subjects.forEach((s) => deleteSubject(s.id));
                    instructors.forEach((f) => deleteInstructor(f.id));
                    rooms.forEach((r) => deleteRoom(r.id));
                  }}
                  className="w-full text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-red-900/30 dark:hover:bg-red-900/20 dark:hover:text-red-400 mt-2"
                >
                  Clear Data
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Schedule Preview Modal */}
      {viewScheduleVersion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-12">
          {/* Backdrop with blur */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={closeViewSchedule}
          />

          {/* Modal Content */}
          <div className="relative bg-white dark:bg-neutral-950 w-full h-[90vh] md:h-full max-w-7xl rounded-xl shadow-2xl flex flex-col overflow-hidden border border-neutral-200 dark:border-neutral-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 md:p-6 border-b border-neutral-200 dark:border-neutral-800 bg-white/50 dark:bg-neutral-950/50 backdrop-blur-md sticky top-0 z-10">
              <div>
                <h2 className="text-xl md:text-2xl font-bold tracking-tight">
                  Schedule Preview
                </h2>
                <p className="text-sm text-neutral-500">
                  Version {viewScheduleVersion}
                </p>
              </div>
              <button
                onClick={closeViewSchedule}
                className="p-2 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-neutral-50/50 dark:bg-neutral-900/20">
              <SchedulePreview
                stage={viewScheduleVersion.toString()}
                isModal={true}
              />

              <div className="mt-8 flex justify-end">
                {isSchedulePublished ? (
                  <Button
                    variant="outline"
                    disabled
                    className="text-green-600 border-green-600"
                  >
                    <CheckCircle2 size={16} className="mr-2" /> Published
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    onClick={() => {
                      publishSchedule();
                      closeViewSchedule();
                    }}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    Publish Schedule
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
