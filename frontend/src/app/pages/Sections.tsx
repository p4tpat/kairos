import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowRight,
  ChevronRight,
  Edit2,
  Filter,
  GraduationCap,
  Mail,
  MoreVertical,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  UserX,
  Users,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  Input,
  Label,
  SearchableSelect,
  type SearchableSelectOption,
} from "../components/ui";
import {
  ConfirmDialog,
  DismissibleTip,
  EmptyState,
  PageHeader,
} from "../components/PagePatterns";
import { AccountStatusBadge } from "../components/AccountStatusBadge";
import { Section, Student, useAppContext } from "../context/AppContext";

const MAX_IRREGULAR_SUBJECTS = 8;

export function Sections() {
  const {
    activeTerm,
    sections,
    students,
    subjects,
    instructors,
    courses,
    studentAdjustments,
    addSection,
    updateSection,
    deleteSection,
    assignStudentsToSection,
    unassignStudentFromSection,
    sendAccountInvite,
    enrollIrregularSubject,
    addCourse,
  } = useAppContext();

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const termName =
    activeTerm?.name || searchParams.get("term") || "No Term Selected";

  const paramRosterTab = searchParams.get("rosterTab");
  const paramSectionId = searchParams.get("sectionId");
  const paramStudentId = searchParams.get("studentId");

  const [rosterTab, setRosterTab] = useState<"classrooms" | "irregular">(() =>
    paramRosterTab === "irregular" ? "irregular" : "classrooms",
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    () => paramSectionId,
  );
  const [selectedIrregularId, setSelectedIrregularId] = useState<string | null>(
    () => paramStudentId,
  );

  useEffect(() => {
    if (paramRosterTab === "irregular") {
      setRosterTab("irregular");
    } else if (paramRosterTab === "classrooms") {
      setRosterTab("classrooms");
    }
    if (paramSectionId) {
      setSelectedSectionId(paramSectionId);
    }
    if (paramStudentId) {
      setSelectedIrregularId(paramStudentId);
    }
  }, [paramRosterTab, paramSectionId, paramStudentId]);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [yearLevelFilter, setYearLevelFilter] = useState("All");
  const [courseFilter, setCourseFilter] = useState("All");

  // Searchable Enroll Student Bar state (mirrors Subject Adjustments UX)
  const [enrollStudentId, setEnrollStudentId] = useState("");
  const [isEnrollingStudent, setIsEnrollingStudent] = useState(false);
  const [studentToUnassign, setStudentToUnassign] = useState<Student | null>(
    null,
  );
  const [isUnassigningStudent, setIsUnassigningStudent] = useState(false);

  // Irregular Students state
  const [irregularSearch, setIrregularSearch] = useState("");
  const [addIrregularSubjectId, setAddIrregularSubjectId] = useState("");
  const [busyIrregularSubj, setBusyIrregularSubj] = useState(false);

  // Section Modal state
  const [isSectionDialogOpen, setIsSectionDialogOpen] = useState(false);
  const [sectionModalMode, setSectionModalMode] = useState<"add" | "edit">(
    "add",
  );
  const [sectionForm, setSectionForm] = useState({
    id: "",
    name: "",
    yearLevel: "1st Year",
    course: courses[0] || "BS Computer Science",
  });
  const [isAddingNewCourse, setIsAddingNewCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [isSavingSection, setIsSavingSection] = useState(false);

  // Delete Section Modal
  const [isDeleteSectionOpen, setIsDeleteSectionOpen] = useState(false);
  const [sectionToDelete, setSectionToDelete] = useState<Section | null>(null);
  const [isDeletingSection, setIsDeletingSection] = useState(false);

  const buildStudentsDirectoryLink = () => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", "students");
    next.delete("rosterTab");
    next.delete("sectionId");
    next.delete("studentId");
    return `/dashboard?${next.toString()}`;
  };

  const switchRosterTab = (nextTab: "classrooms" | "irregular") => {
    setRosterTab(nextTab);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === "irregular") {
          next.set("rosterTab", "irregular");
        } else {
          next.delete("rosterTab");
        }
        return next;
      },
      { replace: true },
    );
  };

  const openAddSection = () => {
    setSectionModalMode("add");
    setSectionForm({
      id: "",
      name: "",
      yearLevel: "1st Year",
      course: courses[0] || "BS Computer Science",
    });
    setIsAddingNewCourse(false);
    setNewCourseName("");
    setIsSectionDialogOpen(true);
  };

  const openEditSection = (section: Section, e: React.MouseEvent) => {
    e.stopPropagation();
    setSectionModalMode("edit");
    setSectionForm(section);
    setIsAddingNewCourse(false);
    setNewCourseName("");
    setIsSectionDialogOpen(true);
  };

  const openDeleteSection = (section: Section, e: React.MouseEvent) => {
    e.stopPropagation();
    setSectionToDelete(section);
    setIsDeleteSectionOpen(true);
  };

  const handleSectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalCourse = sectionForm.course;
    if (isAddingNewCourse && newCourseName.trim()) {
      finalCourse = newCourseName.trim();
      addCourse(finalCourse);
    }

    if (!sectionForm.name.trim()) return;
    setIsSavingSection(true);
    try {
      if (sectionModalMode === "add") {
        await addSection({
          name: sectionForm.name.trim(),
          yearLevel: sectionForm.yearLevel,
          course: finalCourse,
        });
      } else {
        await updateSection(sectionForm.id, {
          name: sectionForm.name.trim(),
          yearLevel: sectionForm.yearLevel,
          course: finalCourse,
        });
      }
      setIsSectionDialogOpen(false);
      setNewCourseName("");
    } catch {
      // Toast handled in AppContext
    } finally {
      setIsSavingSection(false);
    }
  };

  const handleDeleteSectionConfirm = async () => {
    if (!sectionToDelete) return;
    setIsDeletingSection(true);
    try {
      await deleteSection(sectionToDelete.id);
      if (selectedSectionId === sectionToDelete.id) {
        setSelectedSectionId(null);
      }
      setIsDeleteSectionOpen(false);
      setSectionToDelete(null);
    } finally {
      setIsDeletingSection(false);
    }
  };

  const classroomSections = useMemo(
    () =>
      sections
        .filter((s) => !s.name.startsWith("IRR-"))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [sections],
  );

  const sectionNameMap = useMemo(
    () => new Map(classroomSections.map((s) => [s.id, s.name])),
    [classroomSections],
  );

  const memberCountBySection = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of students) {
      if (s.isIrregular || !s.sectionId) continue;
      counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + 1);
    }
    return counts;
  }, [students]);

  const filteredSections = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return classroomSections.filter((s) => {
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.course.toLowerCase().includes(q) &&
        !s.yearLevel.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (yearLevelFilter !== "All" && s.yearLevel !== yearLevelFilter) {
        return false;
      }
      if (courseFilter !== "All" && s.course !== courseFilter) return false;
      return true;
    });
  }, [classroomSections, deferredSearchQuery, yearLevelFilter, courseFilter]);

  const activeSection = useMemo(
    () =>
      filteredSections.find((s) => s.id === selectedSectionId) ||
      filteredSections[0] ||
      null,
    [filteredSections, selectedSectionId],
  );

  const sectionStudents = useMemo(
    () =>
      activeSection
        ? students
            .filter((s) => s.sectionId === activeSection.id && !s.isIrregular)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [students, activeSection],
  );

  // Regular Stage 1 students available to enroll into the active section (Unassigned listed first)
  const enrollableStudentOptions = useMemo<SearchableSelectOption[]>(() => {
    if (!activeSection) return [];
    const eligible = students
      .filter((s) => !s.isIrregular && s.sectionId !== activeSection.id)
      .sort((a, b) => {
        const aUnassigned = a.sectionId ? 1 : 0;
        const bUnassigned = b.sectionId ? 1 : 0;
        if (aUnassigned !== bUnassigned) return aUnassigned - bUnassigned;
        return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
      });

    return eligible.map((stu) => {
      const currentSectionName = stu.sectionId
        ? sectionNameMap.get(stu.sectionId)
        : undefined;
      return {
        value: stu.id,
        code: stu.id,
        label: stu.name,
        meta: currentSectionName ? `In ${currentSectionName}` : "Unassigned",
        keywords: `${stu.email} ${currentSectionName || "unassigned"}`,
      };
    });
  }, [students, activeSection, sectionNameMap]);

  const effectiveEnrollStudentId = enrollableStudentOptions.some(
    (opt) => opt.value === enrollStudentId,
  )
    ? enrollStudentId
    : enrollableStudentOptions[0]?.value || "";

  const handleEnrollStudentIntoSection = async () => {
    if (!activeSection || !effectiveEnrollStudentId) return;
    setIsEnrollingStudent(true);
    try {
      await assignStudentsToSection(activeSection.id, [
        effectiveEnrollStudentId,
      ]);
      setEnrollStudentId("");
    } finally {
      setIsEnrollingStudent(false);
    }
  };

  const handleUnassignConfirm = async () => {
    if (!studentToUnassign) return;
    setIsUnassigningStudent(true);
    try {
      await unassignStudentFromSection(studentToUnassign.id);
      setStudentToUnassign(null);
    } finally {
      setIsUnassigningStudent(false);
    }
  };

  const irregularStudents = useMemo(
    () =>
      students
        .filter((s) => Boolean(s.isIrregular))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [students],
  );

  const filteredIrregularStudents = useMemo(() => {
    const q = irregularSearch.trim().toLowerCase();
    if (!q) return irregularStudents;
    return irregularStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q),
    );
  }, [irregularStudents, irregularSearch]);

  const activeIrregularStudent = useMemo(
    () =>
      filteredIrregularStudents.find((s) => s.id === selectedIrregularId) ||
      filteredIrregularStudents[0] ||
      null,
    [filteredIrregularStudents, selectedIrregularId],
  );

  const irregularEnrolledMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const adj of studentAdjustments) {
      if (!adj.isAddition) continue;
      let set = map.get(adj.studentId);
      if (!set) {
        set = new Set<string>();
        map.set(adj.studentId, set);
      }
      set.add(adj.subjectId);
    }
    return map;
  }, [studentAdjustments]);

  const activeIrregularSubjects = useMemo(() => {
    if (!activeIrregularStudent) return [];
    const subSet = irregularEnrolledMap.get(activeIrregularStudent.id);
    if (!subSet) return [];
    return subjects
      .filter((sub) => subSet.has(sub.id))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [activeIrregularStudent, irregularEnrolledMap, subjects]);

  const qualifiedSubjectIds = useMemo(
    () => new Set(instructors.flatMap((inst) => inst.subjectIds || [])),
    [instructors],
  );

  const availableSubjectsForIrregular = useMemo(() => {
    if (!activeIrregularStudent) return [];
    const subSet =
      irregularEnrolledMap.get(activeIrregularStudent.id) || new Set<string>();
    return subjects
      .filter((sub) => !subSet.has(sub.id))
      .sort((a, b) => {
        const aQual = qualifiedSubjectIds.has(a.id) ? 0 : 1;
        const bQual = qualifiedSubjectIds.has(b.id) ? 0 : 1;
        if (aQual !== bQual) return aQual - bQual;
        return a.code.localeCompare(b.code);
      });
  }, [
    activeIrregularStudent,
    irregularEnrolledMap,
    subjects,
    qualifiedSubjectIds,
  ]);

  const irregularSubjectOptions = useMemo<SearchableSelectOption[]>(
    () =>
      availableSubjectsForIrregular.map((sub) => ({
        value: sub.id,
        code: sub.code,
        label: sub.name,
        meta: `${sub.units}u${qualifiedSubjectIds.has(sub.id) ? "" : " · No Instructor"}`,
        keywords: `${sub.category} ${sub.modalityLabel || ""}`,
      })),
    [availableSubjectsForIrregular, qualifiedSubjectIds],
  );

  const effectiveAddIrregularSubjectId = availableSubjectsForIrregular.some(
    (s) => s.id === addIrregularSubjectId,
  )
    ? addIrregularSubjectId
    : availableSubjectsForIrregular[0]?.id || "";

  const handleAdminIrregularSubject = async (
    studentId: string,
    subjectId: string,
    enroll: boolean,
  ) => {
    if (!subjectId) return;
    setBusyIrregularSubj(true);
    try {
      await enrollIrregularSubject(studentId, subjectId, enroll);
      if (enroll) {
        setAddIrregularSubjectId("");
      }
    } finally {
      setBusyIrregularSubj(false);
    }
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <PageHeader
        title="Cohorts & Section Placement"
        stageLabel={`Stage 2: ${termName}`}
        description={`Organize classroom block sections, enroll existing Stage 1 students for ${termName}, and manage irregular student loads.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(buildStudentsDirectoryLink())}
              className="text-xs gap-1.5"
            >
              <GraduationCap size={15} />
              Students Directory
            </Button>
            {rosterTab === "classrooms" && (
              <Button
                type="button"
                onClick={openAddSection}
                className="text-sm gap-2 shadow-sm"
              >
                <Plus size={16} /> Add Section
              </Button>
            )}
          </div>
        }
      />

      <DismissibleTip storageKey="stage2_cohorts_sections">
        Student profiles and login accounts are managed in Stage 1{" "}
        <strong>Students</strong>. Use the searchable <strong>Enroll Student</strong> bar below to place or transfer regular students into sections for{" "}
        <strong>{termName}</strong>.
      </DismissibleTip>

      {/* Sub-navigation separating Classrooms and Irregular Students */}
      <div className="flex border-b border-slate-200 dark:border-[#1E2E4A] gap-2 shrink-0">
        <button
          type="button"
          onClick={() => switchRosterTab("classrooms")}
          className={`cursor-pointer px-4 py-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 ${
            rosterTab === "classrooms"
              ? "border-[#155DFC] text-[#155DFC] dark:border-[#38BDF8] dark:text-[#38BDF8]"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          Classrooms / Sections
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1E2E4A]">
            {classroomSections.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => switchRosterTab("irregular")}
          className={`cursor-pointer px-4 py-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 ${
            rosterTab === "irregular"
              ? "border-[#155DFC] text-[#155DFC] dark:border-[#38BDF8] dark:text-[#38BDF8]"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          Irregular Students
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-100 dark:bg-[#1E2E4A] text-[#155DFC] dark:text-[#38BDF8]">
            {irregularStudents.length}
          </span>
        </button>
      </div>

      {rosterTab === "irregular" ? (
        <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
          {/* Irregular Students Registry */}
          <div className="w-full lg:w-1/3 min-w-0 flex flex-col gap-3">
            <div className="relative">
              <label htmlFor="irregular-student-search" className="sr-only">
                Search irregular students
              </label>
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={15}
              />
              <Input
                id="irregular-student-search"
                type="search"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Search irregular students..."
                className="pl-9"
                value={irregularSearch}
                onChange={(e) => setIrregularSearch(e.target.value)}
              />
            </div>

            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
              Irregular Students ({filteredIrregularStudents.length})
            </div>

            <div className="flex-1 overflow-y-auto kairos-scroll pr-1 space-y-2.5 max-h-[500px] lg:max-h-none">
              {filteredIrregularStudents.map((stu) => {
                const isSelected = activeIrregularStudent?.id === stu.id;
                const enrolledCnt = irregularEnrolledMap.get(stu.id)?.size ?? 0;
                return (
                  <div
                    key={stu.id}
                    onClick={() => setSelectedIrregularId(stu.id)}
                    className={`group p-4 rounded-xl border cursor-pointer transition-colors ${
                      isSelected
                        ? "border-2 border-[#155DFC] bg-blue-50/70 dark:bg-[#0B1220] shadow-sm"
                        : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
                            {stu.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-[#155DFC] dark:bg-[#1E2E4A] dark:text-[#38BDF8] whitespace-nowrap shrink-0">
                            {enrolledCnt}/{MAX_IRREGULAR_SUBJECTS}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {stu.email}
                        </p>
                      </div>
                      <ChevronRight
                        className={
                          isSelected
                            ? "text-[#155DFC] dark:text-[#38BDF8] shrink-0"
                            : "text-slate-400 shrink-0"
                        }
                        size={16}
                      />
                    </div>
                  </div>
                );
              })}

              {filteredIrregularStudents.length === 0 && (
                <EmptyState
                  icon={<Users size={20} />}
                  title="No Irregular Students"
                  description="Create an irregular student or toggle Regular ↔ Irregular in the Stage 1 Students Directory."
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(buildStudentsDirectoryLink())}
                      className="text-xs gap-1.5"
                    >
                      <span>Open Students Directory</span>
                      <ArrowRight size={13} />
                    </Button>
                  }
                />
              )}
            </div>
          </div>

          {/* Selected Irregular Student Subjects Panel */}
          <div className="w-full lg:w-2/3 min-w-0 flex flex-col">
            {activeIrregularStudent ? (
              <Card className="flex-1 flex flex-col min-w-0 bg-white dark:bg-[#111A2E] border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-slate-900 dark:text-slate-100 text-lg truncate">
                        {activeIrregularStudent.name}
                      </CardTitle>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-[#155DFC] dark:bg-[#1E2E4A] dark:text-[#38BDF8]">
                        {activeIrregularSubjects.length} /{" "}
                        {MAX_IRREGULAR_SUBJECTS} Subjects
                      </span>
                      {activeIrregularStudent.preferencesFilled ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400">
                          <UserCheck size={11} /> Preferences Submitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400">
                          <UserX size={11} /> Preferences Pending
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                      {activeIrregularStudent.email} · ID:{" "}
                      {activeIrregularStudent.id}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <AccountStatusBadge
                      status={activeIrregularStudent.accountStatus}
                      compact
                    />
                    {activeIrregularStudent.email &&
                      activeIrregularStudent.accountStatus !== "active" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            sendAccountInvite(
                              "student",
                              activeIrregularStudent.id,
                            )
                          }
                          className="text-xs gap-1 text-[#155DFC] dark:text-[#38BDF8]"
                          title={
                            activeIrregularStudent.accountStatus === "pending"
                              ? "Resend Activation Link"
                              : "Send Activation Invite"
                          }
                        >
                          <Mail size={13} /> Invite
                        </Button>
                      )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(buildStudentsDirectoryLink())}
                      className="text-xs gap-1"
                    >
                      <Edit2 size={13} /> Manage Profile
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 overflow-y-auto p-6 space-y-5">
                  {/* Searchable Add Subject Control */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Add Subject to Student Load (Max{" "}
                        {MAX_IRREGULAR_SUBJECTS} per term)
                      </span>
                      {activeIrregularSubjects.length >=
                        MAX_IRREGULAR_SUBJECTS && (
                        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          Limit reached (8/8)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <SearchableSelect
                        options={irregularSubjectOptions}
                        value={effectiveAddIrregularSubjectId}
                        onValueChange={setAddIrregularSubjectId}
                        placeholder="Search catalog subject to add..."
                        searchPlaceholder="Search by subject code or name..."
                        emptyText="No remaining subjects available to enroll."
                        disabled={
                          irregularSubjectOptions.length === 0 ||
                          activeIrregularSubjects.length >=
                            MAX_IRREGULAR_SUBJECTS
                        }
                        ariaLabel="Select subject to enroll for irregular student"
                        className="flex-1 min-w-0"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={
                          busyIrregularSubj ||
                          !effectiveAddIrregularSubjectId ||
                          activeIrregularSubjects.length >=
                            MAX_IRREGULAR_SUBJECTS
                        }
                        onClick={() =>
                          handleAdminIrregularSubject(
                            activeIrregularStudent.id,
                            effectiveAddIrregularSubjectId,
                            true,
                          )
                        }
                        className="h-9 gap-1.5 shrink-0"
                      >
                        <Plus size={14} /> Add Subject
                      </Button>
                    </div>
                  </div>

                  {/* Enrolled Subjects List */}
                  <div className="space-y-2.5">
                    {activeIrregularSubjects.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0B1220]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                              {sub.code}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-[#1E2E4A] text-slate-600 dark:text-slate-300">
                              {sub.category}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              · {sub.units} Units
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {sub.name}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyIrregularSubj}
                          onClick={() =>
                            handleAdminIrregularSubject(
                              activeIrregularStudent.id,
                              sub.id,
                              false,
                            )
                          }
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 border-red-200 dark:border-red-900/40 gap-1 shrink-0"
                        >
                          <Trash2 size={13} /> Drop
                        </Button>
                      </div>
                    ))}

                    {activeIrregularSubjects.length === 0 && (
                      <EmptyState
                        icon={<Users size={20} />}
                        title="No Enrolled Subjects"
                        description="This irregular student has not enrolled in any subjects yet. Add subjects above or wait for student self-enrollment."
                      />
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="flex-1 border-2 border-dashed border-slate-200 dark:border-[#1E2E4A] bg-white/40 dark:bg-[#111A2E]/40 rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500">
                <Users size={48} className="opacity-30 mb-3 text-[#155DFC]" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Select an Irregular Student
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
                  Choose an irregular student from the left list to view, add, or drop their enrolled subjects.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <search>
            <div className="flex flex-col md:flex-row gap-4 items-center">
              <div className="relative flex-1 w-full">
                <label htmlFor="cohort-sections-search" className="sr-only">
                  Search sections by code, course, or year level
                </label>
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <Input
                  id="cohort-sections-search"
                  type="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Search sections..."
                  className="pl-9 w-full max-w-sm"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 self-end md:self-auto w-full md:w-auto">
                <Filter className="text-slate-400 shrink-0" size={16} />
                <label htmlFor="sections-year-filter" className="sr-only">
                  Filter sections by year level
                </label>
                <select
                  id="sections-year-filter"
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                  value={yearLevelFilter}
                  onChange={(e) => setYearLevelFilter(e.target.value)}
                >
                  <option value="All">All Year Levels</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>

                <label htmlFor="sections-course-filter" className="sr-only">
                  Filter sections by course
                </label>
                <select
                  id="sections-course-filter"
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                >
                  <option value="All">All Courses</option>
                  {courses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </search>

          <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
            {/* Sections List */}
            <div className="w-full lg:w-1/3 min-w-0 flex flex-col overflow-y-auto kairos-scroll pr-1 gap-2.5 max-h-[540px] lg:max-h-none">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
                Section Registry ({filteredSections.length})
              </div>
              {filteredSections.map((section) => {
                const isSelected = activeSection?.id === section.id;
                const memberCount = memberCountBySection.get(section.id) ?? 0;
                return (
                  <div
                    key={section.id}
                    className={`group p-4 rounded-xl border cursor-pointer transition-colors relative ${
                      isSelected
                        ? "border-2 border-[#155DFC] bg-blue-50/70 dark:bg-[#0B1220] shadow-sm"
                        : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                    }`}
                    onClick={() => setSelectedSectionId(section.id)}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
                            {section.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1E2E4A] whitespace-nowrap shrink-0">
                            {memberCount}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {section.course} · {section.yearLevel}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger asChild>
                            <button
                              type="button"
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Actions for ${section.name}`}
                              className="cursor-pointer p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1E2E4A] focus:outline-none transition-colors"
                            >
                              <MoreVertical size={16} />
                            </button>
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Portal>
                            <DropdownMenu.Content
                              align="end"
                              className="min-w-[160px] bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] rounded-xl shadow-xl p-1.5 z-50 text-xs"
                            >
                              <DropdownMenu.Item
                                className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#0B1220]"
                                onClick={(e) =>
                                  openEditSection(section, e as any)
                                }
                              >
                                <Edit2
                                  size={14}
                                  className="mr-2 text-slate-400"
                                />{" "}
                                Edit Section
                              </DropdownMenu.Item>
                              <DropdownMenu.Item
                                className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                onClick={(e) =>
                                  openDeleteSection(section, e as any)
                                }
                              >
                                <Trash2 size={14} className="mr-2" /> Delete
                                Section
                              </DropdownMenu.Item>
                            </DropdownMenu.Content>
                          </DropdownMenu.Portal>
                        </DropdownMenu.Root>
                        <ChevronRight
                          className={
                            isSelected
                              ? "text-[#155DFC] dark:text-[#38BDF8]"
                              : "text-slate-400"
                          }
                          size={18}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              {filteredSections.length === 0 && (
                <EmptyState
                  icon={<Users size={20} />}
                  title="No Matching Sections"
                  description="Clear search or filters above, or create a new cohort section for this term."
                />
              )}
            </div>

            {/* Enrolled Students List + Searchable Enroll Student Picker */}
            <div className="w-full lg:w-2/3 min-w-0 flex flex-col">
              {activeSection ? (
                <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                  <CardHeader className="flex flex-col gap-4 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <CardTitle className="text-slate-900 dark:text-slate-100 text-lg truncate">
                            {activeSection.name} Enrolled Students
                          </CardTitle>
                          <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] border border-blue-200/80 dark:border-blue-800/40">
                            {termName}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {sectionStudents.length} Regular Student
                          {sectionStudents.length === 1 ? "" : "s"} Placed in{" "}
                          {activeSection.name}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() => navigate(buildStudentsDirectoryLink())}
                        className="text-xs gap-1 px-0 self-start sm:self-auto shrink-0"
                      >
                        <span>Add Student Accounts</span>
                        <ArrowRight size={13} />
                      </Button>
                    </div>

                    {/* Searchable Student Selector Bar (matches Subject Adjustments UX) */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E2E4A]">
                      <SearchableSelect
                        options={enrollableStudentOptions}
                        value={effectiveEnrollStudentId}
                        onValueChange={setEnrollStudentId}
                        placeholder={
                          enrollableStudentOptions.length > 0
                            ? "Search a Stage 1 student to enroll into this section..."
                            : "No unassigned or transferable regular students available"
                        }
                        searchPlaceholder="Search student by ID, name, email, or current section..."
                        emptyText="No matching regular students found."
                        disabled={
                          enrollableStudentOptions.length === 0 ||
                          isEnrollingStudent
                        }
                        ariaLabel="Select student to enroll"
                        className="flex-1 min-w-0"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={
                          isEnrollingStudent || !effectiveEnrollStudentId
                        }
                        onClick={handleEnrollStudentIntoSection}
                        className="h-9 text-xs gap-1.5 shrink-0"
                      >
                        <Plus size={15} />
                        {isEnrollingStudent ? "Enrolling..." : "Enroll Student"}
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1 overflow-y-auto p-6 space-y-3">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                        <thead className="bg-slate-50 dark:bg-[#0B1220] text-slate-500 dark:text-slate-400 uppercase font-semibold">
                          <tr>
                            <th scope="col" className="px-4 py-3 rounded-l-lg">
                              Student Name
                            </th>
                            <th scope="col" className="px-4 py-3">
                              Email Address
                            </th>
                            <th scope="col" className="px-4 py-3">
                              Account
                            </th>
                            <th scope="col" className="px-4 py-3">
                              Preferences
                            </th>
                            <th
                              scope="col"
                              className="px-4 py-3 text-right rounded-r-lg"
                            >
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1E2E4A]">
                          {sectionStudents.map((student) => (
                            <tr
                              key={student.id}
                              className="kairos-offscreen-row hover:bg-slate-50 dark:hover:bg-[#0B1220]/50 transition-colors"
                            >
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {student.name}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400">
                                  {student.id}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                                {student.email || "No email"}
                              </td>
                              <td className="px-4 py-3">
                                <AccountStatusBadge
                                  status={student.accountStatus}
                                  compact
                                />
                              </td>
                              <td className="px-4 py-3">
                                {student.preferencesFilled ? (
                                  <span className="inline-flex items-center whitespace-nowrap gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400">
                                    <UserCheck size={12} /> Submitted
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center whitespace-nowrap gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400">
                                    <UserX size={12} /> Pending
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex justify-end gap-1">
                                  {student.email &&
                                    student.accountStatus !== "active" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          sendAccountInvite(
                                            "student",
                                            student.id,
                                          )
                                        }
                                        className="cursor-pointer p-1.5 text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg"
                                        title={
                                          student.accountStatus === "pending"
                                            ? "Resend Activation Link"
                                            : "Send Activation Invite"
                                        }
                                        aria-label={
                                          student.accountStatus === "pending"
                                            ? `Resend activation link to ${student.name}`
                                            : `Send activation invite to ${student.name}`
                                        }
                                      >
                                        <Mail size={14} />
                                      </button>
                                    )}
                                  <button
                                    type="button"
                                    onClick={() => setStudentToUnassign(student)}
                                    className="cursor-pointer p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg"
                                    title="Remove from Section (keeps Stage 1 account)"
                                    aria-label={`Remove ${student.name} from ${activeSection.name}`}
                                  >
                                    <UserMinus size={14} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {sectionStudents.length === 0 && (
                        <div className="text-center py-12 text-slate-400 dark:text-slate-500">
                          <Users
                            className="mx-auto mb-3 opacity-30"
                            size={36}
                          />
                          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                            No students enrolled in {activeSection.name}.
                          </p>
                          <p className="text-xs mt-1">
                            Search a student in the bar above and click{" "}
                            <strong>Enroll Student</strong>, or add new accounts in Stage 1{" "}
                            <strong>Students</strong>.
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="flex-1 border-2 border-dashed border-slate-200 dark:border-[#1E2E4A] bg-white/40 dark:bg-[#111A2E]/40 rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500">
                  <Users size={48} className="opacity-30 mb-3 text-[#155DFC]" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Select a Cohort Section
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
                    Choose a section from the left registry or click Add Section to begin enrolling Stage 1 students.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Section Add/Edit Modal */}
      <Dialog open={isSectionDialogOpen} onOpenChange={setIsSectionDialogOpen}>
        <DialogContent
          title={
            sectionModalMode === "add" ? "Add Cohort Section" : "Edit Section"
          }
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <form onSubmit={handleSectionSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="section-form-name"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Section Name
              </Label>
              <Input
                id="section-form-name"
                required
                placeholder="e.g. BSCS 1A"
                value={sectionForm.name}
                onChange={(e) =>
                  setSectionForm({ ...sectionForm, name: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="section-form-year"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Year Level
                </Label>
                <select
                  id="section-form-year"
                  className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                  value={sectionForm.yearLevel}
                  onChange={(e) =>
                    setSectionForm({
                      ...sectionForm,
                      yearLevel: e.target.value,
                    })
                  }
                >
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="section-form-course"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Course / Degree
                </Label>
                <select
                  id="section-form-course"
                  className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                  value={isAddingNewCourse ? "NEW" : sectionForm.course}
                  onChange={(e) => {
                    if (e.target.value === "NEW") {
                      setIsAddingNewCourse(true);
                    } else {
                      setIsAddingNewCourse(false);
                      setSectionForm({
                        ...sectionForm,
                        course: e.target.value,
                      });
                    }
                  }}
                >
                  {courses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="NEW">+ Add New Degree Program</option>
                </select>
              </div>
            </div>

            {isAddingNewCourse && (
              <div className="space-y-1.5 animate-in fade-in">
                <Label
                  htmlFor="section-form-new-course"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  New Degree Name
                </Label>
                <Input
                  id="section-form-new-course"
                  required
                  placeholder="e.g. BS Data Science"
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsSectionDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingSection}>
                {isSavingSection
                  ? "Saving..."
                  : sectionModalMode === "add"
                    ? "Save Section"
                    : "Update Section"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Section Confirmation Modal */}
      <ConfirmDialog
        open={isDeleteSectionOpen}
        onOpenChange={(open) => {
          setIsDeleteSectionOpen(open);
          if (!open) setSectionToDelete(null);
        }}
        title="Delete Section"
        description={`Delete section ${sectionToDelete?.name}? Enrolled students in this section will simply become unassigned for ${termName} — their Stage 1 student profiles and login accounts remain safe.`}
        confirmLabel="Delete Section"
        isLoading={isDeletingSection}
        onConfirm={handleDeleteSectionConfirm}
      />

      {/* Unassign Student Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(studentToUnassign)}
        onOpenChange={(open) => {
          if (!open) setStudentToUnassign(null);
        }}
        title="Remove Student from Section"
        description={`Remove ${studentToUnassign?.name} from ${activeSection?.name || "this section"} for ${termName}? Their archival profile and portal login account remain intact under Stage 1 Students.`}
        confirmLabel="Remove from Section"
        isLoading={isUnassigningStudent}
        onConfirm={handleUnassignConfirm}
      />
    </div>
  );
}
