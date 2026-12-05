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
} from "../components/ui";
import { PageHeader, EmptyState } from "../components/PagePatterns";
import { useAppContext, Section, Student } from "../context/AppContext";
import { AccountStatusBadge } from "../components/AccountStatusBadge";
import {
  Plus,
  Users,
  Search,
  Filter,
  Edit2,
  Trash2,
  ChevronRight,
  MoreVertical,
  UserCheck,
  UserX,
  Mail,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

import { useSearchParams } from "react-router";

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
    addStudent,
    updateStudent,
    deleteStudent,
    sendAccountInvite,
    enrollIrregularSubject,
    addCourse,
  } = useAppContext();

  const [rosterTab, setRosterTab] = useState<"classrooms" | "irregular">(
    "classrooms",
  );
  const [selectedIrregularId, setSelectedIrregularId] = useState<string | null>(
    null,
  );
  const [irregularSearch, setIrregularSearch] = useState("");
  const [addIrregularSubjectId, setAddIrregularSubjectId] = useState("");
  const [busyIrregularSubj, setBusyIrregularSubj] = useState(false);

  const [searchParams] = useSearchParams();
  const termName =
    activeTerm?.name || searchParams.get("term") || "No Term Selected";

  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [yearLevelFilter, setYearLevelFilter] = useState("All");
  const [courseFilter, setCourseFilter] = useState("All");

  // Section Modal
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

  // Student Modal
  const [isStudentDialogOpen, setIsStudentDialogOpen] = useState(false);
  const [studentModalMode, setStudentModalMode] = useState<"add" | "edit">(
    "add",
  );
  const [studentForm, setStudentForm] = useState({
    id: "",
    name: "",
    email: "",
    sectionId: "",
    provisionAccount: true,
    isIrregular: false,
  });
  const [isSubmittingStudent, setIsSubmittingStudent] = useState(false);

  // Delete Modals
  const [isDeleteSectionOpen, setIsDeleteSectionOpen] = useState(false);
  const [sectionToDelete, setSectionToDelete] = useState<Section | null>(null);

  const [isDeleteStudentOpen, setIsDeleteStudentOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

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

  const handleSectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let finalCourse = sectionForm.course;
    if (isAddingNewCourse && newCourseName.trim()) {
      finalCourse = newCourseName.trim();
      addCourse(finalCourse);
    }

    if (sectionForm.name) {
      if (sectionModalMode === "add") {
        addSection({
          name: sectionForm.name,
          yearLevel: sectionForm.yearLevel,
          course: finalCourse,
        });
      } else {
        updateSection(sectionForm.id, {
          name: sectionForm.name,
          yearLevel: sectionForm.yearLevel,
          course: finalCourse,
        });
      }
      setIsSectionDialogOpen(false);
      setNewCourseName("");
    }
  };

  const handleDeleteSectionConfirm = () => {
    if (sectionToDelete) {
      deleteSection(sectionToDelete.id);
      if (selectedSectionId === sectionToDelete.id) {
        setSelectedSectionId(null);
      }
      setIsDeleteSectionOpen(false);
    }
  };

  const openAddStudent = (asIrregular = false) => {
    setStudentModalMode("add");
    setStudentForm({
      id: "",
      name: "",
      email: "",
      sectionId: asIrregular ? "" : activeSection?.id || "",
      provisionAccount: true,
      isIrregular: asIrregular,
    });
    setIsStudentDialogOpen(true);
  };

  const openEditStudent = (student: Student) => {
    setStudentModalMode("edit");
    setStudentForm({
      id: student.id,
      name: student.name,
      email: student.email,
      sectionId: student.sectionId,
      provisionAccount: true,
      isIrregular: Boolean(student.isIrregular),
    });
    setIsStudentDialogOpen(true);
  };

  const openDeleteStudent = (student: Student) => {
    setStudentToDelete(student);
    setIsDeleteStudentOpen(true);
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name || !studentForm.email) return;
    if (!studentForm.isIrregular && !activeSection && !studentForm.sectionId) {
      return;
    }
    setIsSubmittingStudent(true);
    try {
      if (studentModalMode === "add") {
        await addStudent({
          name: studentForm.name,
          email: studentForm.email,
          sectionId: studentForm.isIrregular
            ? ""
            : studentForm.sectionId || activeSection?.id || "",
          isIrregular: studentForm.isIrregular,
          preferencesFilled: false,
          provisionAccount: studentForm.provisionAccount,
        });
      } else {
        await updateStudent(studentForm.id, {
          name: studentForm.name,
          email: studentForm.email,
          isIrregular: studentForm.isIrregular,
          ...(studentForm.isIrregular
            ? {}
            : { sectionId: studentForm.sectionId || activeSection?.id || "" }),
        });
      }
      setIsStudentDialogOpen(false);
    } catch {
      // Toast feedback handled in AppContext
    } finally {
      setIsSubmittingStudent(false);
    }
  };

  const handleDeleteStudentConfirm = () => {
    if (studentToDelete) {
      deleteStudent(studentToDelete.id);
      setIsDeleteStudentOpen(false);
    }
  };

  const classroomSections = useMemo(
    () => sections.filter((s) => !s.name.startsWith("IRR-")),
    [sections],
  );

  const memberCountBySection = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of students) {
      if (s.isIrregular) continue;
      counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + 1);
    }
    return counts;
  }, [students]);

  const filteredSections = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return classroomSections.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q)) return false;
      if (yearLevelFilter !== "All" && s.yearLevel !== yearLevelFilter)
        return false;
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
        ? students.filter(
            (s) => s.sectionId === activeSection.id && !s.isIrregular,
          )
        : [],
    [students, activeSection],
  );

  const MAX_IRREGULAR_SUBJECTS = 8;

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
    } finally {
      setBusyIrregularSubj(false);
    }
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <PageHeader
        title="Cohorts & Student Roster"
        stageLabel={`Stage 2: ${termName}`}
        description={`Manage regular classroom sections and individual irregular students for active term ${termName}.`}
        actions={
          <div className="flex items-center gap-2">
            {rosterTab === "classrooms" ? (
              <Button
                onClick={openAddSection}
                className="text-sm gap-2 shadow-sm"
              >
                <Plus size={16} /> Add Section
              </Button>
            ) : (
              <Button
                onClick={() => openAddStudent(true)}
                className="text-sm gap-2 shadow-sm"
              >
                <Plus size={16} /> Add Irregular Student
              </Button>
            )}
          </div>
        }
      />

      {/* Sub-navigation separating Classrooms and Irregular Students */}
      <div className="flex border-b border-slate-200 dark:border-[#1E2E4A] gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setRosterTab("classrooms")}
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
          onClick={() => setRosterTab("irregular")}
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
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={15}
              />
              <Input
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
                  description="Add an irregular student or convert an existing student record."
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
                  <div className="flex items-center gap-2 shrink-0">
                    <AccountStatusBadge
                      status={activeIrregularStudent.accountStatus}
                      compact
                    />
                    {activeIrregularStudent.email &&
                      activeIrregularStudent.accountStatus !== "active" && (
                        <Button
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
                      variant="outline"
                      size="sm"
                      onClick={() => openEditStudent(activeIrregularStudent)}
                      className="text-xs gap-1"
                    >
                      <Edit2 size={13} /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openDeleteStudent(activeIrregularStudent)}
                      className="text-xs gap-1 text-red-600 hover:text-red-700 border-red-200 dark:border-red-900/40"
                    >
                      <Trash2 size={13} /> Remove
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 overflow-y-auto p-6 space-y-5">
                  {/* Add Subject Control */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Add Subject to Student Load (Max{" "}
                        {MAX_IRREGULAR_SUBJECTS} per term)
                      </Label>
                      {activeIrregularSubjects.length >=
                        MAX_IRREGULAR_SUBJECTS && (
                        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          Limit reached (8/8)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        className="flex-1 h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                        value={effectiveAddIrregularSubjectId}
                        onChange={(e) =>
                          setAddIrregularSubjectId(e.target.value)
                        }
                        disabled={
                          availableSubjectsForIrregular.length === 0 ||
                          activeIrregularSubjects.length >=
                            MAX_IRREGULAR_SUBJECTS
                        }
                      >
                        {availableSubjectsForIrregular.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.code} — {sub.name} ({sub.units}u)
                            {qualifiedSubjectIds.has(sub.id)
                              ? ""
                              : " [No Instructor]"}
                          </option>
                        ))}
                      </select>
                      <Button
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
                        className="gap-1.5 shrink-0"
                      >
                        <Plus size={14} /> Add Subject
                      </Button>
                    </div>
                  </div>

                  {/* Enrolled Subjects Table */}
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
                          <Trash2 size={13} /> Delete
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
                  Choose an irregular student from the left list to view, add,
                  or remove their enrolled subjects.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={16}
              />
              <Input
                placeholder="Search sections..."
                className="pl-9 w-full max-w-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 self-end md:self-auto w-full md:w-auto">
              <Filter className="text-slate-400 shrink-0" size={16} />
              <select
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

              <select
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

            {/* Enrolled Students List */}
            <div className="w-full lg:w-2/3 min-w-0 flex flex-col">
              {activeSection ? (
                <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-slate-900 dark:text-slate-100 text-lg truncate">
                        {activeSection.name} Enrolled Students
                      </CardTitle>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {sectionStudents.length} Students Enrolled in this
                        Cohort Section
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openAddStudent(false)}
                      className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium text-xs gap-1.5 shrink-0 self-start sm:self-auto"
                    >
                      <Plus size={15} /> Add Student
                    </Button>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-y-auto p-6 space-y-3">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                        <thead className="bg-slate-50 dark:bg-[#0B1220] text-slate-500 dark:text-slate-400 uppercase font-semibold">
                          <tr>
                            <th className="px-4 py-3 rounded-l-lg">
                              Student Name
                            </th>
                            <th className="px-4 py-3">Email Address</th>
                            <th className="px-4 py-3">Account</th>
                            <th className="px-4 py-3">Preferences</th>
                            <th className="px-4 py-3 text-right rounded-r-lg">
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
                              <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                                {student.name}
                              </td>
                              <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                                {student.email}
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
                                    onClick={() => openEditStudent(student)}
                                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
                                    title="Edit Student"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openDeleteStudent(student)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg"
                                    title="Delete Student"
                                  >
                                    <Trash2 size={14} />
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
                          <p className="text-sm font-medium">
                            No students enrolled in this section.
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
                    Choose a section from the left registry to view and manage
                    its enrolled students.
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
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Section Name
              </Label>
              <Input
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
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Year Level
                </Label>
                <select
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
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Course / Degree
                </Label>
                <select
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
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  New Degree Name
                </Label>
                <Input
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
              <Button type="submit">
                {sectionModalMode === "add" ? "Save Section" : "Update Section"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Section Confirmation Modal */}
      <Dialog open={isDeleteSectionOpen} onOpenChange={setIsDeleteSectionOpen}>
        <DialogContent
          title="Delete Section"
          description={`Are you sure you want to delete ${sectionToDelete?.name}? All enrolled students in this section will also be unassigned.`}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
            <Button
              variant="outline"
              onClick={() => setIsDeleteSectionOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteSectionConfirm}
            >
              Delete Section
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Student Modal */}
      <Dialog open={isStudentDialogOpen} onOpenChange={setIsStudentDialogOpen}>
        <DialogContent
          title={
            studentModalMode === "add" ? "Enroll Student" : "Edit Student Info"
          }
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <form onSubmit={handleStudentSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </Label>
              <Input
                required
                placeholder="e.g. John Doe"
                value={studentForm.name}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, name: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Email Address
              </Label>
              <Input
                type="email"
                required
                placeholder="student@iacademy.edu.ph"
                value={studentForm.email}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, email: e.target.value })
                }
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                id="student-irregular-toggle"
                type="checkbox"
                checked={studentForm.isIrregular}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    isIrregular: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#155DFC] focus:ring-[#155DFC]"
              />
              <Label
                htmlFor="student-irregular-toggle"
                className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Irregular Student (self-enrolls up to 8 subjects per term)
              </Label>
            </div>
            {!studentForm.isIrregular && classroomSections.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Assigned Cohort / Section
                </Label>
                <select
                  className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                  value={studentForm.sectionId || activeSection?.id || ""}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      sectionId: e.target.value,
                    })
                  }
                >
                  {classroomSections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {studentModalMode === "add" && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]">
                <input
                  id="student-provision-account"
                  type="checkbox"
                  checked={studentForm.provisionAccount}
                  onChange={(e) =>
                    setStudentForm({
                      ...studentForm,
                      provisionAccount: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#155DFC] rounded cursor-pointer"
                />
                <label
                  htmlFor="student-provision-account"
                  className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed cursor-pointer"
                >
                  <span className="font-semibold block text-slate-900 dark:text-slate-100">
                    Provision portal account &amp; email activation link
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sends a one-time link so this student must set their own
                    password before accessing Kairos.
                  </span>
                </label>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsStudentDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingStudent}>
                {isSubmittingStudent
                  ? "Saving..."
                  : studentModalMode === "add"
                    ? "Enroll Student"
                    : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Student Confirmation Modal */}
      <Dialog open={isDeleteStudentOpen} onOpenChange={setIsDeleteStudentOpen}>
        <DialogContent
          title="Remove Student"
          description={`Are you sure you want to remove ${studentToDelete?.name} from this section?`}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
            <Button
              variant="outline"
              onClick={() => setIsDeleteStudentOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteStudentConfirm}
            >
              Remove Student
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
