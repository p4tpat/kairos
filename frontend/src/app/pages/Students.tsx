import React, { useDeferredValue, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowRight,
  BookOpen,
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
} from "../components/ui";
import {
  DismissibleTip,
  EmptyState,
  PageHeader,
} from "../components/PagePatterns";
import { AccountStatusBadge } from "../components/AccountStatusBadge";
import { Student, useAppContext } from "../context/AppContext";

const PAGE_BATCH_SIZE = 60;

export function StudentsList() {
  const {
    activeTerm,
    sections,
    students,
    subjects,
    studentAdjustments,
    addStudent,
    updateStudent,
    deleteStudent,
    sendAccountInvite,
  } = useAppContext();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const termName =
    activeTerm?.name || searchParams.get("term") || "No Active Term";

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [typeFilter, setTypeFilter] = useState<"all" | "regular" | "irregular">(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "pending" | "none" | "inactive"
  >("all");
  const [placementFilter, setPlacementFilter] = useState<string>("all");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH_SIZE);

  // Add/Edit Student Dialog State
  const [isStudentDialogOpen, setIsStudentDialogOpen] = useState(false);
  const [studentModalMode, setStudentModalMode] = useState<"add" | "edit">(
    "add",
  );
  const [studentForm, setStudentForm] = useState({
    id: "",
    name: "",
    email: "",
    sectionId: "",
    isIrregular: false,
    provisionAccount: true,
  });
  const [isSubmittingStudent, setIsSubmittingStudent] = useState(false);

  // Explicit per-student placement editor draft (avoids implicit select auto-submit)
  const [placementDraft, setPlacementDraft] = useState<{
    studentId: string;
    sectionId: string;
  } | null>(null);
  const [isSavingPlacement, setIsSavingPlacement] = useState(false);

  // Delete Confirmation Modal
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isDeletingStudent, setIsDeletingStudent] = useState(false);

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

  const irregularEnrolledCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const adj of studentAdjustments) {
      if (!adj.isAddition) continue;
      map.set(adj.studentId, (map.get(adj.studentId) ?? 0) + 1);
    }
    return map;
  }, [studentAdjustments]);

  const sortedStudents = useMemo(
    () =>
      [...students].sort(
        (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
      ),
    [students],
  );

  const filteredStudents = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return sortedStudents.filter((stu) => {
      if (q) {
        const secName = sectionNameMap.get(stu.sectionId)?.toLowerCase() || "";
        if (
          !stu.name.toLowerCase().includes(q) &&
          !stu.email.toLowerCase().includes(q) &&
          !stu.id.toLowerCase().includes(q) &&
          !secName.includes(q)
        ) {
          return false;
        }
      }
      if (typeFilter === "regular" && stu.isIrregular) return false;
      if (typeFilter === "irregular" && !stu.isIrregular) return false;
      const acct = stu.accountStatus || "none";
      if (statusFilter !== "all" && acct !== statusFilter) return false;

      if (placementFilter === "unassigned") {
        if (stu.isIrregular || Boolean(stu.sectionId)) return false;
      } else if (placementFilter === "assigned") {
        if (stu.isIrregular || !stu.sectionId) return false;
      } else if (placementFilter !== "all") {
        if (stu.isIrregular || stu.sectionId !== placementFilter) return false;
      }
      return true;
    });
  }, [
    sortedStudents,
    deferredSearchQuery,
    sectionNameMap,
    typeFilter,
    statusFilter,
    placementFilter,
  ]);

  const visibleStudents = useMemo(
    () => filteredStudents.slice(0, visibleLimit),
    [filteredStudents, visibleLimit],
  );

  const activeStudent = useMemo(
    () =>
      filteredStudents.find((s) => s.id === selectedStudentId) ||
      filteredStudents[0] ||
      null,
    [filteredStudents, selectedStudentId],
  );

  const currentPlacementValue =
    activeStudent &&
    placementDraft &&
    placementDraft.studentId === activeStudent.id
      ? placementDraft.sectionId
      : activeStudent?.sectionId || "";

  const isPlacementDirty =
    Boolean(activeStudent) &&
    !activeStudent?.isIrregular &&
    currentPlacementValue !== (activeStudent?.sectionId || "");

  const summaryCounts = useMemo(() => {
    let pending = 0;
    let unassigned = 0;
    let irregular = 0;
    for (const s of students) {
      if (s.accountStatus === "pending") pending++;
      if (s.isIrregular) irregular++;
      else if (!s.sectionId) unassigned++;
    }
    return { pending, unassigned, irregular };
  }, [students]);

  const activeIrregularSubjects = useMemo(() => {
    if (!activeStudent?.isIrregular) return [];
    const subIds = new Set(
      studentAdjustments
        .filter((a) => a.studentId === activeStudent.id && a.isAddition)
        .map((a) => a.subjectId),
    );
    return subjects
      .filter((s) => subIds.has(s.id))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [activeStudent, studentAdjustments, subjects]);

  const openAddStudent = () => {
    setStudentModalMode("add");
    setStudentForm({
      id: "",
      name: "",
      email: "",
      sectionId: "",
      isIrregular: false,
      provisionAccount: true,
    });
    setIsStudentDialogOpen(true);
  };

  const openEditStudent = (stu: Student, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setStudentModalMode("edit");
    setStudentForm({
      id: stu.id,
      name: stu.name,
      email: stu.email,
      sectionId: stu.sectionId || "",
      isIrregular: Boolean(stu.isIrregular),
      provisionAccount: true,
    });
    setIsStudentDialogOpen(true);
  };

  const openDeleteStudent = (stu: Student, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setStudentToDelete(stu);
    setIsDeleteDialogOpen(true);
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim() || !studentForm.email.trim()) return;
    setIsSubmittingStudent(true);
    try {
      if (studentModalMode === "add") {
        await addStudent({
          ...(studentForm.id.trim() ? { id: studentForm.id.trim() } : {}),
          name: studentForm.name.trim(),
          email: studentForm.email.trim(),
          sectionId: studentForm.isIrregular ? "" : studentForm.sectionId,
          isIrregular: studentForm.isIrregular,
          preferencesFilled: false,
          provisionAccount: studentForm.provisionAccount,
        });
      } else {
        await updateStudent(studentForm.id, {
          name: studentForm.name.trim(),
          email: studentForm.email.trim(),
          isIrregular: studentForm.isIrregular,
          sectionId: studentForm.isIrregular ? "" : studentForm.sectionId,
        });
      }
      setIsStudentDialogOpen(false);
      setPlacementDraft(null);
    } catch {
      // Toast handled in AppContext
    } finally {
      setIsSubmittingStudent(false);
    }
  };

  const handleSavePlacement = async () => {
    if (!activeStudent || activeStudent.isIrregular) return;
    setIsSavingPlacement(true);
    try {
      await updateStudent(activeStudent.id, {
        sectionId: currentPlacementValue,
      });
      setPlacementDraft(null);
    } finally {
      setIsSavingPlacement(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!studentToDelete) return;
    setIsDeletingStudent(true);
    try {
      await deleteStudent(studentToDelete.id);
      if (selectedStudentId === studentToDelete.id) {
        setSelectedStudentId(null);
      }
      setIsDeleteDialogOpen(false);
      setStudentToDelete(null);
    } finally {
      setIsDeletingStudent(false);
    }
  };

  const buildStage2Link = (paramsObj: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", "sections");
    if (activeTerm?.id && !next.get("termId")) {
      next.set("termId", activeTerm.id);
      next.set("term", activeTerm.name);
    }
    for (const [k, v] of Object.entries(paramsObj)) {
      next.set(k, v);
    }
    return `/dashboard?${next.toString()}`;
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <PageHeader
        title="Students & Account Directory"
        stageLabel="Stage 1: Institutional Master Data"
        description="Manage archival student profiles, Brevo portal account invitations, Regular vs. Irregular status, and term section placements."
        actions={
          <Button onClick={openAddStudent} className="text-sm gap-2 shadow-sm">
            <Plus size={16} /> Add Student
          </Button>
        }
      />

      <DismissibleTip storageKey="stage1_students_directory">
        Create and invite students here in Stage 1 first, then place regular students into sections or manage irregular loads in Stage 2{" "}
        <strong>Cohorts &amp; Sections</strong>.
      </DismissibleTip>

      {/* Search & Multi-Facet Filter Bar */}
      <search>
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="students-directory-search" className="sr-only">
              Search students by name, email, student ID, or section
            </label>
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <Input
              id="students-directory-search"
              name="q"
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Search students by name, email, ID, or section..."
              className="pl-9 w-full"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(PAGE_BATCH_SIZE);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Filter className="text-slate-400 shrink-0 hidden sm:block" size={16} />

            <label htmlFor="students-type-filter" className="sr-only">
              Filter by classification
            </label>
            <select
              id="students-type-filter"
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as any);
                setVisibleLimit(PAGE_BATCH_SIZE);
              }}
            >
              <option value="all">All Types ({students.length})</option>
              <option value="regular">
                Regular ({students.length - summaryCounts.irregular})
              </option>
              <option value="irregular">
                Irregular ({summaryCounts.irregular})
              </option>
            </select>

            <label htmlFor="students-account-filter" className="sr-only">
              Filter by account status
            </label>
            <select
              id="students-account-filter"
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setVisibleLimit(PAGE_BATCH_SIZE);
              }}
            >
              <option value="all">All Account States</option>
              <option value="active">Account Active</option>
              <option value="pending">
                Pending Activation ({summaryCounts.pending})
              </option>
              <option value="none">No Account</option>
              <option value="inactive">Deactivated</option>
            </select>

            <label htmlFor="students-placement-filter" className="sr-only">
              Filter by term section placement
            </label>
            <select
              id="students-placement-filter"
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
              value={placementFilter}
              onChange={(e) => {
                setPlacementFilter(e.target.value);
                setVisibleLimit(PAGE_BATCH_SIZE);
              }}
            >
              <option value="all">All Term Placements</option>
              <option value="unassigned">
                Unassigned ({summaryCounts.unassigned})
              </option>
              <option value="assigned">Assigned to Section</option>
              {classroomSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  Section: {sec.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </search>

      {/* Master-Detail Split Workspace */}
      <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
        {/* Left List: Master Student Directory */}
        <div className="w-full lg:w-1/3 min-w-0 flex flex-col overflow-y-auto kairos-scroll pr-1 gap-2.5 max-h-[540px] lg:max-h-none">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1 flex items-center justify-between">
            <span>Student Roster ({filteredStudents.length})</span>
            {summaryCounts.pending > 0 && (
              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                {summaryCounts.pending} pending setup
              </span>
            )}
          </div>

          {visibleStudents.map((stu) => {
            const isSelected = activeStudent?.id === stu.id;
            const secName = stu.sectionId
              ? sectionNameMap.get(stu.sectionId)
              : undefined;
            const irregCount =
              irregularEnrolledCountByStudent.get(stu.id) ?? 0;

            return (
              <div
                key={stu.id}
                onClick={() => {
                  setSelectedStudentId(stu.id);
                  setPlacementDraft(null);
                }}
                className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                  isSelected
                    ? "border-2 border-[#155DFC] bg-blue-50/70 dark:bg-[#0B1220] shadow-sm"
                    : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                }`}
              >
                <div className="flex justify-between items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3
                        className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate"
                        title={stu.name}
                      >
                        {stu.name}
                      </h3>
                      <span className="shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0B1220] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[#1E2E4A]">
                        {stu.id}
                      </span>
                    </div>
                    <p
                      className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5"
                      title={stu.email}
                    >
                      {stu.email || "No email"}
                    </p>
                    <div className="flex gap-1.5 flex-wrap mt-2">
                      {stu.isIrregular ? (
                        <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-[#1E2E4A] text-[#155DFC] dark:text-[#38BDF8]">
                          Irregular · {irregCount}/8 subj
                        </span>
                      ) : secName ? (
                        <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {secName}
                        </span>
                      ) : (
                        <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                          Unassigned
                        </span>
                      )}
                      <AccountStatusBadge status={stu.accountStatus} compact />
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button
                          type="button"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Actions for ${stu.name}`}
                          className="cursor-pointer p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1E2E4A] focus:outline-none transition-colors"
                        >
                          <MoreVertical size={16} />
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          align="end"
                          className="min-w-[190px] bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] rounded-xl shadow-xl p-1.5 z-50 text-xs"
                        >
                          {stu.email && stu.accountStatus !== "active" && (
                            <DropdownMenu.Item
                              className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/30"
                              onClick={(e) => {
                                e.stopPropagation();
                                sendAccountInvite("student", stu.id);
                              }}
                            >
                              <Mail size={14} className="mr-2" />
                              {stu.accountStatus === "pending"
                                ? "Resend Activation Link"
                                : "Send Activation Invite"}
                            </DropdownMenu.Item>
                          )}
                          <DropdownMenu.Item
                            className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#0B1220]"
                            onClick={(e) => openEditStudent(stu, e as any)}
                          >
                            <Edit2 size={14} className="mr-2 text-slate-400" />
                            Edit Student
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            onClick={(e) => openDeleteStudent(stu, e as any)}
                          >
                            <Trash2 size={14} className="mr-2" />
                            Delete Student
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

          {filteredStudents.length > visibleLimit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)}
              className="text-xs w-full"
            >
              Show more students ({filteredStudents.length - visibleLimit} remaining)
            </Button>
          )}

          {filteredStudents.length === 0 && (
            <EmptyState
              icon={<GraduationCap size={20} />}
              title="No Matching Students"
              description="Clear search or filters above, or add a new student account."
              action={
                students.length === 0 ? (
                  <Button type="button" size="sm" onClick={openAddStudent}>
                    <Plus size={14} className="mr-1.5" /> Add First Student
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="w-full lg:w-2/3 min-w-0 flex flex-col">
          {activeStudent ? (
            <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-slate-900 dark:text-slate-100 text-lg truncate">
                      {activeStudent.name}
                    </CardTitle>
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1E2E4A]">
                      ID: {activeStudent.id}
                    </span>
                    <AccountStatusBadge status={activeStudent.accountStatus} />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {activeStudent.email || "No email registered"} ·{" "}
                      {activeStudent.isIrregular
                        ? "Irregular Student"
                        : "Regular Block Student"}
                    </p>
                    {activeStudent.email &&
                      activeStudent.accountStatus !== "active" && (
                        <button
                          type="button"
                          onClick={() =>
                            sendAccountInvite("student", activeStudent.id)
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#155DFC] dark:text-[#38BDF8] hover:underline cursor-pointer"
                        >
                          <Mail size={12} />
                          {activeStudent.accountStatus === "pending"
                            ? "Resend Invite"
                            : "Send Invite"}
                        </button>
                      )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditStudent(activeStudent)}
                    className="text-xs gap-1.5"
                  >
                    <Edit2 size={13} /> Edit
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openDeleteStudent(activeStudent)}
                    className="text-xs gap-1.5 text-red-600 hover:text-red-700 border-red-200 dark:border-red-900/40"
                  >
                    <Trash2 size={13} /> Delete
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Summary Status Tiles */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Classification
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {activeStudent.isIrregular ? "Irregular" : "Regular Block"}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {termName} Placement
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {activeStudent.isIrregular
                        ? `${activeIrregularSubjects.length} / 8 Subjects`
                        : sectionNameMap.get(activeStudent.sectionId) ||
                          "Unassigned"}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Preference Survey
                    </div>
                    <div className="mt-1">
                      {activeStudent.preferencesFilled ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          <UserCheck size={14} /> Submitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                          <UserX size={14} /> Pending
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Term Placement / Irregular Load Link */}
                {activeStudent.isIrregular ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                          <BookOpen size={15} className="text-[#155DFC]" />
                          Irregular Subject Load ({termName})
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Irregular students self-enroll or receive individual subject assignments (up to 8 per term).
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          navigate(
                            buildStage2Link({
                              rosterTab: "irregular",
                              studentId: activeStudent.id,
                            }),
                          )
                        }
                        className="text-xs gap-1.5 shrink-0"
                      >
                        <span>Manage in Cohorts &amp; Sections</span>
                        <ArrowRight size={13} />
                      </Button>
                    </div>

                    {activeIrregularSubjects.length > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {activeIrregularSubjects.map((sub) => (
                          <span
                            key={sub.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] text-xs font-medium text-slate-700 dark:text-slate-200"
                          >
                            <span className="font-bold text-[#155DFC] dark:text-[#38BDF8]">
                              {sub.code}
                            </span>
                            <span className="truncate max-w-[180px]">
                              {sub.name}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                        No irregular subjects enrolled for {termName} yet.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <Label
                          htmlFor="student-detail-section-select"
                          className="text-sm font-bold text-slate-900 dark:text-slate-100"
                        >
                          Active Term Section Placement ({termName})
                        </Label>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Assign this student to a block section or leave unassigned for placement in Stage 2.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() =>
                          navigate(
                            buildStage2Link(
                              activeStudent.sectionId
                                ? { sectionId: activeStudent.sectionId }
                                : {},
                            ),
                          )
                        }
                        className="text-xs gap-1 px-0 self-start sm:self-auto"
                      >
                        <span>Open Cohorts &amp; Sections</span>
                        <ArrowRight size={13} />
                      </Button>
                    </div>

                    {activeTerm ? (
                      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        <select
                          id="student-detail-section-select"
                          disabled={classroomSections.length === 0 || isSavingPlacement}
                          value={currentPlacementValue}
                          onChange={(e) =>
                            setPlacementDraft({
                              studentId: activeStudent.id,
                              sectionId: e.target.value,
                            })
                          }
                          className="flex-1 h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                        >
                          <option value="">
                            Unassigned (Not placed in a section)
                          </option>
                          {classroomSections.map((sec) => (
                            <option key={sec.id} value={sec.id}>
                              {sec.name} ({sec.course} · {sec.yearLevel})
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={!isPlacementDirty || isSavingPlacement}
                          onClick={handleSavePlacement}
                          className="h-10 px-4 text-xs shrink-0"
                        >
                          {isSavingPlacement ? "Saving..." : "Save Placement"}
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs text-amber-600 dark:text-amber-400">
                        Create an academic term in Academic Terms first to place students into term sections.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="flex-1 border-2 border-dashed border-slate-200 dark:border-[#1E2E4A] bg-white/40 dark:bg-[#111A2E]/40 rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500">
              <Users size={48} className="opacity-30 mb-3 text-[#155DFC]" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Select a Student
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
                Choose a student from the left directory to inspect account activation status, edit profile details, or manage term placement.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      <Dialog open={isStudentDialogOpen} onOpenChange={setIsStudentDialogOpen}>
        <DialogContent
          title={
            studentModalMode === "add"
              ? "Add Student Profile"
              : "Edit Student Profile"
          }
          description={
            studentModalMode === "add"
              ? "Create a persistent student record and optionally send a one-time portal activation email."
              : "Update student details, classification, or term placement."
          }
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <form onSubmit={handleStudentSubmit} className="space-y-4 pt-2">
            {studentModalMode === "add" && (
              <div className="space-y-1.5">
                <Label
                  htmlFor="student-form-id"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Student ID{" "}
                  <span className="font-normal text-slate-400">(Optional)</span>
                </Label>
                <p
                  id="student-id-hint"
                  className="text-[11px] text-slate-500 dark:text-slate-400"
                >
                  Leave blank to auto-generate (e.g. {new Date().getFullYear()}-1042). Up to 16 characters.
                </p>
                <Input
                  id="student-form-id"
                  name="studentId"
                  maxLength={16}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-describedby="student-id-hint"
                  placeholder={`e.g. ${new Date().getFullYear()}-00142`}
                  value={studentForm.id}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, id: e.target.value })
                  }
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label
                htmlFor="student-form-name"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Full Name <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="student-form-name"
                name="name"
                autoComplete="name"
                required
                placeholder="e.g. John Doe"
                value={studentForm.name}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, name: e.target.value })
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="student-form-email"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Email Address <span aria-hidden="true">*</span>
              </Label>
              <p
                id="student-email-hint"
                className="text-[11px] text-slate-500 dark:text-slate-400"
              >
                Must not belong to an existing instructor or administrator account.
              </p>
              <Input
                id="student-form-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="student-email-hint"
                required
                placeholder="student@iacademy.edu.ph"
                value={studentForm.email}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, email: e.target.value })
                }
              />
            </div>

            <div className="flex items-start gap-2.5 pt-1">
              <input
                id="student-form-irregular"
                type="checkbox"
                checked={studentForm.isIrregular}
                onChange={(e) =>
                  setStudentForm({
                    ...studentForm,
                    isIrregular: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 accent-[#155DFC] rounded border-slate-300 cursor-pointer"
              />
              <label
                htmlFor="student-form-irregular"
                className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed cursor-pointer"
              >
                <span className="font-semibold block text-slate-900 dark:text-slate-100">
                  Irregular Student
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Self-enrolls up to 8 subjects per term instead of joining a fixed block section.
                </span>
              </label>
            </div>

            {!studentForm.isIrregular &&
              activeTerm &&
              classroomSections.length > 0 && (
                <div className="space-y-1.5">
                  <Label
                    htmlFor="student-form-section"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Initial Section Placement ({activeTerm.name}){" "}
                    <span className="font-normal text-slate-400">
                      (Optional)
                    </span>
                  </Label>
                  <select
                    id="student-form-section"
                    className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
                    value={studentForm.sectionId}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        sectionId: e.target.value,
                      })
                    }
                  >
                    <option value="">
                      Leave Unassigned (Enroll later in Cohorts &amp; Sections)
                    </option>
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
                  id="student-form-provision"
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
                  htmlFor="student-form-provision"
                  className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed cursor-pointer"
                >
                  <span className="font-semibold block text-slate-900 dark:text-slate-100">
                    Provision portal account &amp; email activation link
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sends a one-time link so this student must set their own password before using Kairos.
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
                    ? "Save Student"
                    : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Student Confirmation Modal */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent
          title="Delete Student Account & Profile"
          description={`Permanently delete ${studentToDelete?.name} (${studentToDelete?.id}) from Kairos? This removes their archival student record, term enrollments, and disables their portal login. To only remove them from a class section, unassign them in Cohorts & Sections instead.`}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
            <Button
              type="button"
              variant="outline"
              disabled={isDeletingStudent}
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingStudent}
              onClick={handleDeleteConfirm}
            >
              {isDeletingStudent ? "Deleting..." : "Delete Permanently"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
