import React, { useDeferredValue, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
  SearchableSelect,
  type SearchableSelectOption,
} from "../components/ui";
import {
  PageHeader,
  EmptyState,
  DismissibleTip,
} from "../components/PagePatterns";
import { useAppContext, Subject } from "../context/AppContext";
import {
  Plus,
  ChevronRight,
  Edit2,
  Trash2,
  MoreVertical,
  Search,
  Filter,
  BookOpen,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useSearchParams } from "react-router";

export function Subjects() {
  const {
    activeTerm,
    sections,
    subjects,
    modalities,
    students,
    studentAdjustments,
    addSubject,
    updateSubject,
    deleteSubject,
    enrollCohortSubject,
    unenrollCohortSubject,
    adjustStudentEnrollment,
    deleteStudentSubjectAdjustment,
  } = useAppContext();
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "subjects";
  const termName =
    activeTerm?.name || searchParams.get("term") || "No Term Selected";

  // Stage 1 vs Stage 2 Mode
  const isPerTermMode = currentTab === "subject-adjustments";

  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );
  const [enrollSubjectId, setEnrollSubjectId] = useState<string>("");
  const [isEnrolling, setIsEnrolling] = useState<boolean>(false);
  const [adjStudentId, setAdjStudentId] = useState<string>("");
  const [adjSubjectId, setAdjSubjectId] = useState<string>("");
  const [adjIsAddition, setAdjIsAddition] = useState<boolean>(true);
  const [adjReason, setAdjReason] = useState<string>("");

  // Search and Filter
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [modalityFilter, setModalityFilter] = useState<string>("All");

  // Subject Modal
  const [isSubjectDialogOpen, setIsSubjectDialogOpen] = useState(false);
  const [subjectModalMode, setSubjectModalMode] = useState<"add" | "edit">(
    "add",
  );
  const [subjectForm, setSubjectForm] = useState({
    id: "",
    code: "",
    name: "",
    isLab: false,
    modalityId: "",
    modalityLabel: "Lecture",
    units: 3,
    category: "General Education" as
      | "General Education"
      | "Specialized Education",
  });

  // Delete Subject Modal
  const [isDeleteSubjectOpen, setIsDeleteSubjectOpen] = useState(false);
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);

  // View Subject Details Modal
  const [isViewSubjectOpen, setIsViewSubjectOpen] = useState(false);
  const [subjectToView, setSubjectToView] = useState<Subject | null>(null);

  const openAddSubject = () => {
    const defaultMod =
      modalities.find((m) => m.name.toLowerCase() === "lecture") ||
      modalities[0];
    setSubjectModalMode("add");
    setSubjectForm({
      id: "",
      code: "",
      name: "",
      isLab: false,
      modalityId: defaultMod?.id || "",
      modalityLabel: defaultMod?.name || "Lecture",
      units: 3,
      category: "General Education",
    });
    setIsSubjectDialogOpen(true);
  };

  const openEditSubject = (subject: Subject, e: React.MouseEvent) => {
    e.stopPropagation();
    setSubjectModalMode("edit");
    setSubjectForm({
      id: subject.id,
      code: subject.code,
      name: subject.name,
      isLab: subject.isLab,
      modalityId: subject.modalityId || "",
      modalityLabel:
        subject.modalityLabel || (subject.isLab ? "Laboratory" : "Lecture"),
      units: subject.units,
      category: subject.category,
    });
    setIsSubjectDialogOpen(true);
  };

  const openDeleteSubject = (subject: Subject, e: React.MouseEvent) => {
    e.stopPropagation();
    setSubjectToDelete(subject);
    setIsDeleteSubjectOpen(true);
  };

  const openViewSubject = (subject: Subject) => {
    setSubjectToView(subject);
    setIsViewSubjectOpen(true);
  };

  const handleSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subjectForm.name && subjectForm.code) {
      const targetSection = isPerTermMode
        ? activeSection || sections[0]
        : undefined;
      const mod = modalities.find((m) => m.id === subjectForm.modalityId);
      const nextModLabel =
        mod?.name ||
        subjectForm.modalityLabel ||
        (subjectForm.isLab ? "Laboratory" : "Lecture");
      const nextLower = nextModLabel.toLowerCase();
      const nextIsLab =
        nextLower.includes("lab") || nextLower.includes("studio");

      try {
        if (subjectModalMode === "add") {
          await addSubject({
            name: subjectForm.name.trim(),
            code: subjectForm.code.trim(),
            sectionId: targetSection?.id || "",
            ...(isPerTermMode && targetSection
              ? { cohortIds: [targetSection.id] }
              : { cohortIds: [] }),
            isLab: nextIsLab,
            ...(subjectForm.modalityId
              ? { modalityId: subjectForm.modalityId }
              : {}),
            modalityLabel: nextModLabel,
            units: Number(subjectForm.units),
            category: subjectForm.category,
          });
        } else {
          await updateSubject(subjectForm.id, {
            name: subjectForm.name.trim(),
            code: subjectForm.code.trim(),
            isLab: nextIsLab,
            ...(subjectForm.modalityId
              ? { modalityId: subjectForm.modalityId }
              : {}),
            modalityLabel: nextModLabel,
            units: Number(subjectForm.units),
            category: subjectForm.category,
          });
        }
        setIsSubjectDialogOpen(false);
      } catch {
        // AppContext displays error toast; keep dialog open so user can fix code/fields
      }
    }
  };

  const handleDeleteSubjectConfirm = () => {
    if (subjectToDelete) {
      deleteSubject(subjectToDelete.id);
      setIsDeleteSubjectOpen(false);
      setSubjectToDelete(null);
    }
  };

  const regularSections = useMemo(
    () => sections.filter((s) => !s.name.startsWith("IRR-")),
    [sections],
  );

  const activeSection = useMemo(
    () =>
      regularSections.find((s) => s.id === selectedSectionId) ||
      regularSections[0] ||
      null,
    [regularSections, selectedSectionId],
  );

  const enrolledCountBySection = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of subjects) {
      if (s.cohortIds !== undefined) {
        for (const cid of s.cohortIds) {
          counts.set(cid, (counts.get(cid) ?? 0) + 1);
        }
      } else if (s.sectionId) {
        counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + 1);
      }
    }
    return counts;
  }, [subjects]);

  const sortedCatalogSubjects = useMemo(
    () => [...subjects].sort((a, b) => a.code.localeCompare(b.code)),
    [subjects],
  );

  const displaySubjects = useMemo(() => {
    let list = subjects;
    if (isPerTermMode && activeSection) {
      list = subjects.filter((s) =>
        s.cohortIds !== undefined
          ? s.cohortIds.includes(activeSection.id)
          : s.sectionId === activeSection.id,
      );
    }
    const q = deferredSearchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
      );
    }
    if (categoryFilter !== "All") {
      list = list.filter((s) => s.category === categoryFilter);
    }
    if (modalityFilter !== "All") {
      list = list.filter(
        (s) =>
          (s.modalityId && s.modalityId === modalityFilter) ||
          s.modalityLabel === modalityFilter,
      );
    }
    return list;
  }, [
    subjects,
    isPerTermMode,
    activeSection,
    deferredSearchQuery,
    categoryFilter,
    modalityFilter,
  ]);

  const unenrolledSubjectsForCohort = useMemo(
    () =>
      activeSection
        ? sortedCatalogSubjects.filter(
            (s) =>
              !(s.cohortIds !== undefined
                ? s.cohortIds.includes(activeSection.id)
                : s.sectionId === activeSection.id),
          )
        : [],
    [sortedCatalogSubjects, activeSection],
  );

  const effectiveEnrollSubjectId = unenrolledSubjectsForCohort.some(
    (s) => s.id === enrollSubjectId,
  )
    ? enrollSubjectId
    : unenrolledSubjectsForCohort[0]?.id || "";

  const toSubjectOption = (s: Subject): SearchableSelectOption => {
    const modTag =
      s.modalityLabel && s.modalityLabel.toLowerCase() !== "lecture"
        ? ` • ${s.modalityLabel}`
        : "";
    return {
      value: s.id,
      code: s.code,
      label: s.name,
      meta: `${s.units}u${modTag}`,
      keywords: `${s.category} ${s.modalityLabel || ""}`,
    };
  };

  const enrollSubjectOptions = useMemo(
    () => unenrolledSubjectsForCohort.map(toSubjectOption),
    [unenrolledSubjectsForCohort],
  );

  const catalogSubjectOptions = useMemo(
    () => sortedCatalogSubjects.map(toSubjectOption),
    [sortedCatalogSubjects],
  );

  const studentOptions = useMemo<SearchableSelectOption[]>(
    () =>
      [...students]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((st) => ({
          value: st.id,
          code: st.id,
          label: st.name,
          keywords: st.email,
        })),
    [students],
  );

  const effectiveAdjStudentId = studentOptions.some(
    (st) => st.value === adjStudentId,
  )
    ? adjStudentId
    : studentOptions[0]?.value || "";

  const effectiveAdjSubjectId = catalogSubjectOptions.some(
    (sb) => sb.value === adjSubjectId,
  )
    ? adjSubjectId
    : catalogSubjectOptions[0]?.value || "";

  return (
    <div className="space-y-6 h-full flex flex-col">
      <PageHeader
        title={
          isPerTermMode
            ? "Per-Term Subject Adjustments"
            : "Curriculum & Master Subjects Catalog"
        }
        stageLabel={
          isPerTermMode
            ? `Stage 2: ${termName}`
            : "Stage 1: Institutional Master Data"
        }
        description={
          isPerTermMode
            ? `Review and adjust enrolled subject offerings per cohort and irregular student add/drops for ${termName}.`
            : "Master course catalog listing degree subjects, unit credits, and lab/lecture modalities."
        }
        actions={
          !isPerTermMode ? (
            <Button
              variant="primary"
              onClick={openAddSubject}
              className="text-xs gap-1.5 shadow-sm"
            >
              <Plus size={15} /> Add Master Subject
            </Button>
          ) : undefined
        }
      />

      {isPerTermMode ? (
        /* STAGE 2: PER-TERM COHORT SUBJECT ADJUSTMENTS VIEW */
        <>
          <DismissibleTip storageKey="stage2_subject_adjustments">
            Select a student section on the left to enroll/unenroll term
            subjects, or record individual student add/drop overrides at the
            bottom.
          </DismissibleTip>

          <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
            {/* Cohorts Selection List */}
            <div className="w-full lg:w-1/3 min-w-0 flex flex-col overflow-y-auto kairos-scroll pr-1 gap-2.5 max-h-[540px] lg:max-h-none">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
                Student Cohorts ({regularSections.length})
              </div>
              {regularSections.length === 0 ? (
                <EmptyState
                  icon={<BookOpen size={20} />}
                  title="No Cohorts Yet"
                  description="Add student sections under Cohorts & Sections to enroll term subjects."
                />
              ) : (
                regularSections.map((section) => {
                  const isSelected = activeSection?.id === section.id;
                  const enrolledCount =
                    enrolledCountBySection.get(section.id) ?? 0;
                  return (
                    <button
                      type="button"
                      key={section.id}
                      className={`w-full text-left group p-4 rounded-xl border cursor-pointer transition-colors relative ${
                        isSelected
                          ? "border-2 border-[#155DFC] bg-blue-50/70 dark:bg-[#0B1220] shadow-sm"
                          : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                      }`}
                      onClick={() => setSelectedSectionId(section.id)}
                    >
                      <div className="flex justify-between items-center gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
                            {section.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {section.yearLevel} · {enrolledCount} subject
                            {enrolledCount === 1 ? "" : "s"}
                          </p>
                        </div>

                        <ChevronRight
                          className={
                            isSelected
                              ? "text-[#155DFC] dark:text-[#38BDF8] shrink-0"
                              : "text-slate-400 shrink-0"
                          }
                          size={18}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Per-Term Subjects List for Selected Cohort */}
            <div className="w-full lg:w-2/3 min-w-0 flex flex-col">
              {activeSection && (
                <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                  <CardHeader className="flex flex-col gap-4 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div
                          className="flex items-center gap-2 min-w-0"
                          title={`${activeSection.name} Subjects`}
                        >
                          <CardTitle className="text-slate-900 dark:text-slate-100 text-lg truncate">
                            {activeSection.name} Subjects
                          </CardTitle>
                          <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] border border-blue-200/80 dark:border-blue-800/40">
                            {termName}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          Active term subject offerings mapped to{" "}
                          {activeSection.name}.
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={openAddSubject}
                        className="text-xs gap-1.5 shrink-0 self-start sm:self-auto"
                      >
                        <Plus size={15} /> Add Subject Adjustment
                      </Button>
                    </div>

                    {unenrolledSubjectsForCohort.length > 0 && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E2E4A]">
                        <SearchableSelect
                          options={enrollSubjectOptions}
                          value={effectiveEnrollSubjectId}
                          onValueChange={setEnrollSubjectId}
                          placeholder="Select a catalog subject to enroll..."
                          searchPlaceholder="Search by code, subject name, or modality..."
                          emptyText="No matching unenrolled subjects."
                          ariaLabel="Select subject to enroll"
                          className="flex-1 min-w-0"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isEnrolling || !effectiveEnrollSubjectId}
                          onClick={async () => {
                            if (!effectiveEnrollSubjectId || !activeSection)
                              return;
                            setIsEnrolling(true);
                            try {
                              await enrollCohortSubject(
                                activeSection.id,
                                effectiveEnrollSubjectId,
                              );
                              setEnrollSubjectId("");
                            } finally {
                              setIsEnrolling(false);
                            }
                          }}
                          className="h-9 text-xs gap-1.5 shrink-0"
                        >
                          <Plus size={15} />
                          {isEnrolling ? "Enrolling..." : "Enroll Subject"}
                        </Button>
                      </div>
                    )}

                    {/* Search and Filter */}
                    <div className="flex flex-col sm:flex-row items-center gap-3">
                      <div className="relative flex-1 w-full">
                        <Search
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          size={16}
                        />
                        <Input
                          placeholder="Search cohort subjects..."
                          className="pl-9 bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm text-slate-900 dark:text-slate-100"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                        <Filter className="text-slate-400 shrink-0" size={16} />
                        <select
                          className="h-10 w-full sm:w-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                        >
                          <option value="All">All Categories</option>
                          <option value="General Education">
                            General Education
                          </option>
                          <option value="Specialized Education">
                            Specialized Education
                          </option>
                        </select>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1 overflow-y-auto p-6 space-y-3">
                    <div className="grid gap-3">
                      {displaySubjects.map((subject, index) => (
                        <div
                          key={subject.id}
                          className="kairos-offscreen-row flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E2E4A] cursor-pointer hover:border-[#155DFC] dark:hover:border-[#38BDF8] transition-colors"
                          onClick={() => openViewSubject(subject)}
                        >
                          <div className="flex items-center gap-4 min-w-0 flex-1">
                            <div className="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] font-bold text-xs">
                              {index + 1}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="font-bold text-slate-900 dark:text-slate-100 text-sm shrink-0 whitespace-nowrap">
                                  {subject.code}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200 dark:bg-[#1E2E4A] text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap">
                                  {subject.category}
                                </span>
                                {subject.modalityLabel &&
                                  subject.modalityLabel.toLowerCase() !==
                                    "lecture" && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 shrink-0 whitespace-nowrap">
                                      {subject.modalityLabel}
                                    </span>
                                  )}
                              </div>
                              <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 min-w-0">
                                <span
                                  className="truncate min-w-0"
                                  title={subject.name}
                                >
                                  {subject.name}
                                </span>
                                <span className="shrink-0 whitespace-nowrap">
                                  • {subject.units}{" "}
                                  {subject.units === 1 ? "Unit" : "Units"}
                                </span>
                              </p>
                            </div>
                          </div>

                          <DropdownMenu.Root>
                            <DropdownMenu.Trigger asChild>
                              <button
                                className="p-2 shrink-0 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-[#1E2E4A] transition-colors"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <MoreVertical size={16} />
                              </button>
                            </DropdownMenu.Trigger>

                            <DropdownMenu.Portal>
                              <DropdownMenu.Content
                                className="z-50 min-w-[8rem] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 text-slate-950 shadow-xl dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-50"
                                sideOffset={5}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <DropdownMenu.Item
                                  className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 outline-none hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#0B1220]"
                                  onClick={(e) => openEditSubject(subject, e)}
                                >
                                  <Edit2 size={14} /> Edit
                                </DropdownMenu.Item>
                                <DropdownMenu.Item
                                  className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-600 outline-none hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (activeSection) {
                                      unenrollCohortSubject(
                                        activeSection.id,
                                        subject.id,
                                      );
                                    }
                                  }}
                                >
                                  <Trash2 size={14} /> Unenroll from{" "}
                                  {activeSection?.name}
                                </DropdownMenu.Item>
                              </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                          </DropdownMenu.Root>
                        </div>
                      ))}
                      {displaySubjects.length === 0 && (
                        <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#1E2E4A] rounded-xl">
                          No subjects enrolled for {activeSection.name} in{" "}
                          {termName} yet. Use &ldquo;Enroll Subject&rdquo; above
                          to link subjects from your catalog.
                        </div>
                      )}
                    </div>

                    {/* Individual Student Add/Drop Adjustments */}
                    <div className="mt-6 pt-5 border-t border-slate-200 dark:border-[#1E2E4A] space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            Individual Student Add / Drop Overrides ({termName})
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Record irregular student subject additions or drops
                            factored into solver enrollment demand.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-2">
                        <div className="xl:col-span-3 min-w-0">
                          <SearchableSelect
                            options={studentOptions}
                            value={effectiveAdjStudentId}
                            onValueChange={setAdjStudentId}
                            placeholder="Select student..."
                            searchPlaceholder="Search student name or ID..."
                            emptyText="No matching students."
                            ariaLabel="Select student for override"
                          />
                        </div>
                        <div className="xl:col-span-4 min-w-0">
                          <SearchableSelect
                            options={catalogSubjectOptions}
                            value={effectiveAdjSubjectId}
                            onValueChange={setAdjSubjectId}
                            placeholder="Select subject..."
                            searchPlaceholder="Search code or subject name..."
                            emptyText="No matching subjects."
                            ariaLabel="Select subject for override"
                          />
                        </div>
                        <select
                          className="h-9 xl:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200"
                          value={adjIsAddition ? "add" : "drop"}
                          onChange={(e) =>
                            setAdjIsAddition(e.target.value === "add")
                          }
                        >
                          <option value="add">+ Add Subject</option>
                          <option value="drop">- Drop Subject</option>
                        </select>
                        <div className="flex gap-1.5 xl:col-span-3 min-w-0">
                          <Input
                            placeholder="Reason (optional)"
                            className="h-9 text-xs min-w-0 flex-1"
                            value={adjReason}
                            onChange={(e) => setAdjReason(e.target.value)}
                          />
                          <Button
                            size="sm"
                            variant="primary"
                            className="h-9 text-xs shrink-0 bg-[#155DFC] text-white"
                            onClick={() => {
                              if (
                                !effectiveAdjStudentId ||
                                !effectiveAdjSubjectId
                              )
                                return;
                              adjustStudentEnrollment(
                                effectiveAdjStudentId,
                                effectiveAdjSubjectId,
                                adjIsAddition,
                                adjReason || undefined,
                              );
                              setAdjReason("");
                            }}
                          >
                            Save
                          </Button>
                        </div>
                      </div>

                      {studentAdjustments.length > 0 && (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                          {studentAdjustments.map((adj) => {
                            const st = students.find(
                              (x) => x.id === adj.studentId,
                            );
                            const sb = subjects.find(
                              (x) => x.id === adj.subjectId,
                            );
                            return (
                              <div
                                key={`${adj.studentId}-${adj.subjectId}`}
                                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-bold text-[10px] shrink-0 whitespace-nowrap ${
                                      adj.isAddition
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                        : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                    }`}
                                  >
                                    {adj.isAddition ? "ADD" : "DROP"}
                                  </span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate min-w-0">
                                    {st?.name || adj.studentId}
                                  </span>
                                  <span className="text-slate-500 shrink-0">
                                    •
                                  </span>
                                  <span className="text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap font-mono">
                                    {sb?.code || adj.subjectId}
                                  </span>
                                  {adj.reason && (
                                    <span className="text-slate-400 truncate min-w-0 hidden sm:inline">
                                      ({adj.reason})
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={() =>
                                    deleteStudentSubjectAdjustment(
                                      adj.studentId,
                                      adj.subjectId,
                                    )
                                  }
                                  className="text-slate-400 hover:text-rose-500 p-1 shrink-0"
                                  title="Remove override"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </>
      ) : (
        /* STAGE 1: INSTITUTIONAL MASTER SUBJECT CATALOG VIEW */
        <Card className="flex-1 flex flex-col shadow-md rounded-2xl overflow-hidden">
          <CardHeader className="flex flex-col gap-4 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-slate-900 dark:text-slate-100 text-lg">
                  Master Curriculum Catalog ({displaySubjects.length} Courses)
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Institutional Master Subject List used across all degree
                  programs and terms.
                </p>
              </div>
              {/* Search, Modality & Category Filter */}
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={16}
                  />
                  <Input
                    placeholder="Search master catalog..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter catalog by modality"
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                  value={modalityFilter}
                  onChange={(e) => setModalityFilter(e.target.value)}
                >
                  <option value="All">All Modalities</option>
                  {modalities.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <select
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="All">All Categories</option>
                  <option value="General Education">General Education</option>
                  <option value="Specialized Education">
                    Specialized Education
                  </option>
                </select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto kairos-scroll p-6 space-y-3">
            {displaySubjects.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={22} />}
                title="No Subjects Match Filter"
                description="Try clearing your search or category filter, or add a new course to the catalog."
                action={
                  <Button size="sm" onClick={openAddSubject}>
                    <Plus size={14} className="mr-1.5" />
                    Add Subject
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displaySubjects.map((subject) => (
                  <div
                    key={subject.id}
                    className="kairos-offscreen-row flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E2E4A] cursor-pointer hover:border-[#155DFC] dark:hover:border-[#38BDF8] transition-colors"
                    onClick={() => openViewSubject(subject)}
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="flex items-center justify-center min-w-[5.75rem] h-9 px-2.5 shrink-0 whitespace-nowrap rounded-xl bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] font-bold text-xs tracking-wide font-mono">
                        {subject.code}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate min-w-0 flex-1"
                            title={subject.name}
                          >
                            {subject.name}
                          </span>
                          {subject.modalityLabel &&
                            subject.modalityLabel.toLowerCase() !==
                              "lecture" && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 shrink-0 whitespace-nowrap">
                                {subject.modalityLabel}
                              </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {subject.units} Unit Credits • {subject.category}
                        </p>
                      </div>
                    </div>

                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button
                          className="p-2 shrink-0 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-[#1E2E4A] transition-colors"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MoreVertical size={16} />
                        </button>
                      </DropdownMenu.Trigger>

                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          className="z-50 min-w-[8rem] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 text-slate-950 shadow-xl dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-50"
                          sideOffset={5}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <DropdownMenu.Item
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 outline-none hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#0B1220]"
                            onClick={(e) => openEditSubject(subject, e)}
                          >
                            <Edit2 size={14} /> Edit Master Course
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-600 outline-none hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                            onClick={(e) => openDeleteSubject(subject, e)}
                          >
                            <Trash2 size={14} /> Remove Course
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Subject Modal */}
      <Dialog open={isSubjectDialogOpen} onOpenChange={setIsSubjectDialogOpen}>
        <DialogContent
          title={
            subjectModalMode === "add" ? "Add New Subject" : "Edit Subject"
          }
          description={
            isPerTermMode
              ? "Enter subject details mapped to the selected section."
              : "Add or update a master catalog course available across all terms and sections."
          }
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <form onSubmit={handleSubjectSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject Code
              </Label>
              <Input
                required
                maxLength={16}
                placeholder="e.g. CS101"
                value={subjectForm.code}
                onChange={(e) =>
                  setSubjectForm({ ...subjectForm, code: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject Name
              </Label>
              <Input
                required
                maxLength={128}
                placeholder="e.g. Introduction to Programming"
                value={subjectForm.name}
                onChange={(e) =>
                  setSubjectForm({ ...subjectForm, name: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Academic Units
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={6}
                  required
                  value={subjectForm.units}
                  onChange={(e) =>
                    setSubjectForm({
                      ...subjectForm,
                      units: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                </Label>
                <select
                  className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                  value={subjectForm.category}
                  onChange={(e) =>
                    setSubjectForm({
                      ...subjectForm,
                      category: e.target.value as any,
                    })
                  }
                >
                  <option value="General Education">General Education</option>
                  <option value="Specialized Education">
                    Specialized Education
                  </option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Required Room Modality
              </Label>
              <select
                className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                value={subjectForm.modalityId}
                onChange={(e) => {
                  const mod = modalities.find((m) => m.id === e.target.value);
                  const modName = mod?.name || "Lecture";
                  const lower = modName.toLowerCase();
                  setSubjectForm({
                    ...subjectForm,
                    modalityId: e.target.value,
                    modalityLabel: modName,
                    isLab: lower.includes("lab") || lower.includes("studio"),
                  });
                }}
              >
                {modalities.length > 0 ? (
                  modalities.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="">Lecture</option>
                    <option value="Laboratory">Laboratory</option>
                  </>
                )}
              </select>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsSubjectDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {subjectModalMode === "add" ? "Add Subject" : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Subject Confirmation Modal */}
      <Dialog open={isDeleteSubjectOpen} onOpenChange={setIsDeleteSubjectOpen}>
        <DialogContent
          title="Delete Subject"
          description={`Are you sure you want to delete ${subjectToDelete?.code} - ${subjectToDelete?.name}? This action cannot be undone.`}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
            <Button
              variant="outline"
              onClick={() => setIsDeleteSubjectOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteSubjectConfirm}
            >
              Delete Subject
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Subject Details Modal */}
      <Dialog open={isViewSubjectOpen} onOpenChange={setIsViewSubjectOpen}>
        <DialogContent
          title={`${subjectToView?.code} Details`}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          {subjectToView && (
            <div className="space-y-4 pt-2 text-sm text-slate-700 dark:text-slate-300">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]">
                <div className="col-span-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                    Subject Name
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-pretty">
                    {subjectToView.name}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                    Subject Code
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {subjectToView.code}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                    Category
                  </span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {subjectToView.category}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                    Academic Units
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {subjectToView.units} Units
                  </span>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                    Modality Type
                  </span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {subjectToView.modalityLabel ||
                      (subjectToView.isLab ? "Laboratory" : "Lecture")}
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  onClick={() => setIsViewSubjectOpen(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
