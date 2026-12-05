import React, { useState, useMemo, useDeferredValue, Fragment } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Dialog,
  DialogContent,
  DialogTrigger,
  Input,
  Label,
} from "../components/ui";
import {
  PageHeader,
  EmptyState,
  DismissibleTip,
} from "../components/PagePatterns";
import { useAppContext, Instructor } from "../context/AppContext";
import { AccountStatusBadge } from "../components/AccountStatusBadge";
import {
  Plus,
  Search,
  Filter,
  Trash2,
  Edit2,
  ChevronRight,
  MoreVertical,
  UserCheck,
  Check,
  Users,
  Ban,
  Mail,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useSearchParams } from "react-router";
import {
  getActiveDaysFromTimeslots,
  getActiveSlotsFromTimeslots,
} from "../utils/scheduleGrid";

export function InstructorsList() {
  const {
    activeTerm,
    instructors,
    subjects,
    timeslots,
    addInstructor,
    updateInstructor,
    deleteInstructor,
    assignSubjectToInstructor,
    unassignSubjectFromInstructor,
    toggleInstructorAvailability,
    setInstructorBlockedSlots,
    sendAccountInvite,
  } = useAppContext();

  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "instructors";
  const termName =
    activeTerm?.name || searchParams.get("term") || "No Term Selected";
  const isPerTermMode = currentTab === "instructor-availability";

  const [selectedInstructorId, setSelectedInstructorId] = useState<
    string | null
  >(null);

  const activeDays = useMemo(
    () => getActiveDaysFromTimeslots(timeslots).map((d) => d.name),
    [timeslots],
  );

  const activeSlots = useMemo(
    () =>
      getActiveSlotsFromTimeslots(timeslots).map((s) => ({
        id: s.blockKeyId,
        label: s.timeLabel,
      })),
    [timeslots],
  );

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [filterType, setFilterType] = useState<string>("All");

  // Subject assignment dialog search & filter state
  const [subjectSearch, setSubjectSearch] = useState("");
  const deferredSubjectSearch = useDeferredValue(subjectSearch);
  const [subjectFilter, setSubjectFilter] = useState("All");

  // Instructor Form Dialog State
  const [isInstructorDialogOpen, setIsInstructorDialogOpen] = useState(false);
  const [instructorModalMode, setInstructorModalMode] = useState<
    "add" | "edit"
  >("add");
  const [instructorForm, setInstructorForm] = useState({
    id: "",
    name: "",
    email: "",
    type: "Full-time" as "Full-time" | "Part-time",
    maxUnits: 18,
    category: "Specialized Education" as
      | "General Education"
      | "Specialized Education",
    subjectIds: [] as string[],
    preferencesFilled: false,
    provisionAccount: true,
  });
  const [isSubmittingInstructor, setIsSubmittingInstructor] = useState(false);

  // Delete Confirmation Modal State
  const [isDeleteInstructorOpen, setIsDeleteInstructorOpen] = useState(false);
  const [instructorToDelete, setInstructorToDelete] =
    useState<Instructor | null>(null);

  // Subject Assignment Dialog State
  const [isSubjectDialogOpen, setIsSubjectDialogOpen] = useState(false);

  const openAddInstructor = () => {
    setInstructorModalMode("add");
    setInstructorForm({
      id: "",
      name: "",
      email: "",
      type: "Full-time",
      maxUnits: 18,
      category: "Specialized Education",
      subjectIds: [],
      preferencesFilled: false,
      provisionAccount: true,
    });
    setIsInstructorDialogOpen(true);
  };

  const openEditInstructor = (fac: Instructor, e: React.MouseEvent) => {
    e.stopPropagation();
    setInstructorModalMode("edit");
    setInstructorForm({
      ...fac,
      maxUnits: fac.maxUnits ?? (fac.type === "Part-time" ? 12 : 18),
      provisionAccount: true,
    });
    setIsInstructorDialogOpen(true);
  };

  const openDeleteInstructor = (fac: Instructor, e: React.MouseEvent) => {
    e.stopPropagation();
    setInstructorToDelete(fac);
    setIsDeleteInstructorOpen(true);
  };

  const handleInstructorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instructorForm.name || !instructorForm.email) return;
    setIsSubmittingInstructor(true);
    try {
      if (instructorModalMode === "add") {
        await addInstructor({
          name: instructorForm.name,
          email: instructorForm.email,
          type: instructorForm.type,
          maxUnits: Number(instructorForm.maxUnits) || 18,
          category: instructorForm.category,
          subjectIds: instructorForm.subjectIds,
          preferencesFilled: instructorForm.preferencesFilled,
          provisionAccount: instructorForm.provisionAccount,
        });
      } else {
        await updateInstructor(instructorForm.id, {
          name: instructorForm.name,
          email: instructorForm.email,
          type: instructorForm.type,
          maxUnits: Number(instructorForm.maxUnits) || 18,
          category: instructorForm.category,
        });
      }
      setIsInstructorDialogOpen(false);
    } catch {
      // Toast feedback handled in AppContext
    } finally {
      setIsSubmittingInstructor(false);
    }
  };

  const handleDeleteInstructorConfirm = () => {
    if (instructorToDelete) {
      deleteInstructor(instructorToDelete.id);
      if (selectedInstructorId === instructorToDelete.id) {
        setSelectedInstructorId(null);
      }
      setIsDeleteInstructorOpen(false);
    }
  };

  const handleToggleInstructorSlot = (day: string, slotId: string) => {
    if (activeInstructor) {
      const slotKey = `${day}-${slotId}`;
      toggleInstructorAvailability(activeInstructor.id, slotKey);
    }
  };

  const handleFillInstructorDay = (day: string) => {
    if (!activeInstructor) return;
    const avail = activeInstructor.availability || {};
    const allBlocked = activeSlots.every((slot) => avail[`${day}-${slot.id}`]);
    const nextAvail = { ...avail };
    for (const slot of activeSlots) {
      nextAvail[`${day}-${slot.id}`] = !allBlocked;
    }
    setInstructorBlockedSlots(activeInstructor.id, nextAvail);
  };

  const handleAssignSubject = (subjectId: string) => {
    if (activeInstructor) {
      assignSubjectToInstructor(activeInstructor.id, subjectId);
    }
  };

  const blockedCountByInstructor = useMemo(() => {
    const counts = new Map<string, number>();
    for (const fac of instructors) {
      counts.set(
        fac.id,
        Object.values(fac.availability || {}).filter(Boolean).length,
      );
    }
    return counts;
  }, [instructors]);

  const filteredInstructors = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return instructors.filter((f) => {
      if (
        q &&
        !f.name.toLowerCase().includes(q) &&
        !f.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterType !== "All") {
        if (filterType === "Full-time" || filterType === "Part-time") {
          return f.type === filterType;
        }
        return f.category === filterType;
      }
      return true;
    });
  }, [instructors, deferredSearchQuery, filterType]);

  const activeInstructor = useMemo(
    () =>
      filteredInstructors.find((f) => f.id === selectedInstructorId) ||
      filteredInstructors[0] ||
      null,
    [filteredInstructors, selectedInstructorId],
  );

  const { instructorSubjects, unassignedSubjects } = useMemo(() => {
    if (!activeInstructor) {
      return { instructorSubjects: [], unassignedSubjects: [] };
    }
    const assignedSet = new Set(activeInstructor.subjectIds);
    const assigned: typeof subjects = [];
    const unassigned: typeof subjects = [];
    const sq = deferredSubjectSearch.trim().toLowerCase();
    for (const s of subjects) {
      if (assignedSet.has(s.id)) {
        assigned.push(s);
      } else {
        if (
          sq &&
          !s.name.toLowerCase().includes(sq) &&
          !s.code.toLowerCase().includes(sq) &&
          !(s.modalityLabel || "").toLowerCase().includes(sq)
        ) {
          continue;
        }
        if (subjectFilter !== "All" && s.category !== subjectFilter) {
          continue;
        }
        unassigned.push(s);
      }
    }
    assigned.sort((a, b) => a.code.localeCompare(b.code));
    unassigned.sort((a, b) => a.code.localeCompare(b.code));
    return { instructorSubjects: assigned, unassignedSubjects: unassigned };
  }, [activeInstructor, subjects, deferredSubjectSearch, subjectFilter]);

  return (
    <div className="space-y-6 h-full flex flex-col">
      <PageHeader
        title={
          isPerTermMode
            ? "Instructor Availability & Blocked Slots"
            : "Instructors & Faculty Roster"
        }
        stageLabel={
          isPerTermMode
            ? `Stage 2: ${termName}`
            : "Stage 1: Institutional Master Data"
        }
        description={
          isPerTermMode
            ? `Configure faculty unavailability windows for active term ${termName}.`
            : "Master faculty roster, employment types, max units, and qualified subject assignments."
        }
        actions={
          !isPerTermMode ? (
            <Button
              onClick={openAddInstructor}
              className="text-sm gap-2 shadow-sm"
            >
              <Plus size={16} /> Add Instructor
            </Button>
          ) : undefined
        }
      />

      {isPerTermMode && (
        <DismissibleTip storageKey="stage2_instructor_avail">
          Click timeslots in the availability grid to mark faculty conflicts or teaching blackouts for <strong>{termName}</strong>.
        </DismissibleTip>
      )}

      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            size={16}
          />
          <Input
            placeholder="Search instructors by name or email..."
            className="pl-9 w-full max-w-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3 self-end md:self-auto w-full md:w-auto">
          <Filter className="text-slate-400 shrink-0" size={16} />
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="All">All Types</option>
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="General Education">General Education</option>
            <option value="Specialized Education">Specialized Education</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
        {/* Instructors List */}
        <div className="w-full lg:w-1/3 min-w-0 flex flex-col overflow-y-auto kairos-scroll pr-1 gap-2.5 max-h-[540px] lg:max-h-none">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-1">
            Instructor Roster ({filteredInstructors.length})
          </div>
          {filteredInstructors.map((fac) => {
            const isSelected = activeInstructor?.id === fac.id;
            const blockedCount = blockedCountByInstructor.get(fac.id) ?? 0;
            return (
              <div
                key={fac.id}
                className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                  isSelected
                    ? "border-2 border-[#155DFC] bg-blue-50/70 dark:bg-[#0B1220] shadow-sm"
                    : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                }`}
                onClick={() => setSelectedInstructorId(fac.id)}
              >
                <div className="flex justify-between items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <h3
                      className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate"
                      title={fac.name}
                    >
                      {fac.name}
                    </h3>
                    <div className="flex gap-1.5 flex-wrap mt-1.5">
                      <span
                        className={`inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          fac.type === "Full-time"
                            ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30"
                            : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30"
                        }`}
                      >
                        {fac.type}
                      </span>
                      <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {isPerTermMode
                          ? `${blockedCount} blocked`
                          : `${fac.subjectIds.length} subj`}
                      </span>
                      <AccountStatusBadge status={fac.accountStatus} compact />
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button
                          type="button"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Actions for ${fac.name}`}
                          className="cursor-pointer p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1E2E4A] focus:outline-none transition-colors"
                        >
                          <MoreVertical size={16} />
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          align="end"
                          className="min-w-[180px] bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] rounded-xl shadow-xl p-1.5 z-50 text-xs"
                        >
                          {fac.email && fac.accountStatus !== "active" && (
                            <DropdownMenu.Item
                              className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-[#155DFC] dark:text-[#38BDF8] hover:bg-blue-50 dark:hover:bg-blue-950/30"
                              onClick={(e) => {
                                e.stopPropagation();
                                sendAccountInvite("instructor", fac.id);
                              }}
                            >
                              <Mail size={14} className="mr-2" />
                              {fac.accountStatus === "pending"
                                ? "Resend Activation Link"
                                : "Send Activation Invite"}
                            </DropdownMenu.Item>
                          )}
                          <DropdownMenu.Item
                            className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#0B1220]"
                            onClick={(e) => openEditInstructor(fac, e as any)}
                          >
                            <Edit2 size={14} className="mr-2 text-slate-400" />{" "}
                            Edit Instructor
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                            onClick={(e) => openDeleteInstructor(fac, e as any)}
                          >
                            <Trash2 size={14} className="mr-2" /> Delete
                            Instructor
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
          {filteredInstructors.length === 0 && (
            <EmptyState
              icon={<Users size={20} />}
              title="No Matching Instructors"
              description="Try clearing your search or filter criteria, or add a new faculty member."
            />
          )}
        </div>

        {/* Instructor Details & Subject Assignments / Availability */}
        <div className="w-full lg:w-2/3 min-w-0 flex flex-col gap-6">
          {activeInstructor ? (
            <>
              {!isPerTermMode ? (
                /* STAGE 1: MASTER QUALIFIED SUBJECTS ASSIGNMENT CARD */
                <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-slate-900 dark:text-slate-100 text-lg truncate">
                        {activeInstructor.name}'s Qualified Subjects
                      </CardTitle>
                      <div className="flex items-center gap-2 flex-wrap mt-1">
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {activeInstructor.email || "No email"} •{" "}
                          {activeInstructor.type} ({activeInstructor.category})
                        </p>
                        <AccountStatusBadge status={activeInstructor.accountStatus} />
                        {activeInstructor.email &&
                          activeInstructor.accountStatus !== "active" && (
                            <button
                              type="button"
                              onClick={() =>
                                sendAccountInvite("instructor", activeInstructor.id)
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#155DFC] dark:text-[#38BDF8] hover:underline cursor-pointer"
                            >
                              <Mail size={12} />
                              {activeInstructor.accountStatus === "pending"
                                ? "Resend Invite"
                                : "Send Invite"}
                            </button>
                          )}
                      </div>
                    </div>
                    <Dialog
                      open={isSubjectDialogOpen}
                      onOpenChange={setIsSubjectDialogOpen}
                    >
                      <DialogTrigger asChild>
                        <Button
                          variant="primary"
                          size="sm"
                          className="bg-[#155DFC] hover:bg-blue-600 text-white text-xs gap-1.5 shrink-0 self-start sm:self-auto"
                        >
                          <Plus size={15} /> Assign Subject
                        </Button>
                      </DialogTrigger>
                      <DialogContent
                        title={`Assign Subject to ${activeInstructor.name}`}
                        className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] max-w-xl"
                      >
                        <div className="space-y-4 pt-2 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="relative flex-1 min-w-0">
                              <Search
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                size={14}
                              />
                              <Input
                                placeholder="Search by code, name, or modality..."
                                className="pl-9 text-xs"
                                value={subjectSearch}
                                onChange={(e) =>
                                  setSubjectSearch(e.target.value)
                                }
                              />
                            </div>
                            <select
                              className="h-10 shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                              value={subjectFilter}
                              onChange={(e) => setSubjectFilter(e.target.value)}
                            >
                              <option value="All">All</option>
                              <option value="General Education">Gen Ed</option>
                              <option value="Specialized Education">
                                Spec Ed
                              </option>
                            </select>
                          </div>
                          <div className="kairos-scroll max-h-72 overflow-y-auto overflow-x-hidden space-y-2 border border-slate-200 dark:border-[#1E2E4A] rounded-xl p-2 bg-slate-50 dark:bg-[#0B1220]">
                            {unassignedSubjects.length === 0 ? (
                              <div className="p-4 text-center text-xs text-slate-400">
                                No unassigned subjects found.
                              </div>
                            ) : (
                              unassignedSubjects.map((sub) => (
                                <div
                                  key={sub.id}
                                  className="kairos-offscreen-row flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] hover:border-[#155DFC]"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div
                                      className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate"
                                      title={`${sub.code} - ${sub.name}`}
                                    >
                                      {sub.code} - {sub.name}
                                    </div>
                                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5 min-w-0">
                                      <span className="truncate min-w-0">
                                        {sub.modalityLabel || sub.category}
                                      </span>
                                      <span className="shrink-0 whitespace-nowrap">
                                        • {sub.units}{" "}
                                        {sub.units === 1 ? "Unit" : "Units"}
                                      </span>
                                    </div>
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleAssignSubject(sub.id)}
                                    className="text-xs h-7 px-2.5 shrink-0"
                                  >
                                    Assign
                                  </Button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-y-auto p-6 space-y-3">
                    <div className="grid gap-3">
                      {instructorSubjects.map((sub) => (
                        <div
                          key={sub.id}
                          className="kairos-offscreen-row flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2 min-w-0">
                              <span className="shrink-0 whitespace-nowrap">
                                {sub.code}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap">
                                {sub.modalityLabel || sub.category}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 min-w-0">
                              <span className="truncate min-w-0" title={sub.name}>
                                {sub.name}
                              </span>
                              <span className="shrink-0 whitespace-nowrap">
                                • {sub.units}{" "}
                                {sub.units === 1 ? "Unit" : "Units"}
                              </span>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              unassignSubjectFromInstructor(
                                activeInstructor.id,
                                sub.id,
                              )
                            }
                            className="text-xs h-7 px-2.5 shrink-0 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            title="Remove subject qualification"
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                      {instructorSubjects.length === 0 && (
                        <div className="text-center py-8 text-slate-400 dark:text-slate-500">
                          <UserCheck
                            className="mx-auto mb-2 opacity-30"
                            size={32}
                          />
                          <p className="text-xs">
                            No teaching subjects assigned yet.
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                /* STAGE 2: PER-TERM INSTRUCTOR AVAILABILITY MATRIX */
                <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-slate-900 dark:text-slate-100 text-base text-balance">
                          {activeInstructor.name}'s Term Availability Matrix (
                          {termName})
                        </CardTitle>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800/50 whitespace-nowrap shrink-0">
                          Term Overrides
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Click timeslots to toggle BLOCKED unavailabilities for
                        term {termName}. Unmarked slots are available by
                        default.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs shrink-0 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium text-[11px]">
                        <Check size={12} /> Available (Default)
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-medium text-[11px]">
                        <Ban size={12} /> Blocked
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="overflow-x-auto">
                      <div
                        className="min-w-[600px] grid gap-2 text-xs"
                        style={{
                          gridTemplateColumns: `minmax(140px, 1.2fr) repeat(${activeDays.length}, minmax(90px, 1fr))`,
                        }}
                      >
                        <div className="p-2 font-bold text-slate-400">
                          Timeslot
                        </div>
                        {activeDays.map((day) => (
                          <div
                            key={day}
                            className="p-2 text-center font-bold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-[#1E2E4A]"
                          >
                            {day}
                          </div>
                        ))}

                        {activeSlots.map((slot) => (
                          <Fragment key={slot.id}>
                            <div className="p-2 flex items-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {slot.label}
                            </div>
                            {activeDays.map((day) => {
                              const slotKey = `${day}-${slot.id}`;
                              const isBlocked =
                                (activeInstructor.availability || {})[slotKey];
                              return (
                                <button
                                  type="button"
                                  key={slotKey}
                                  onClick={() =>
                                    handleToggleInstructorSlot(day, slot.id)
                                  }
                                  className={`h-10 rounded-xl border cursor-pointer transition-colors flex items-center justify-center gap-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155DFC] ${
                                    isBlocked
                                      ? "bg-rose-500/15 dark:bg-rose-950/70 border-rose-500/50 text-rose-700 dark:text-rose-400 font-bold shadow-xs"
                                      : "bg-emerald-500/10 dark:bg-emerald-950/30 border-emerald-500/20 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20"
                                  }`}
                                >
                                  {isBlocked ? (
                                    <>
                                      <Ban size={14} /> <span>Blocked</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check size={14} className="opacity-70" />{" "}
                                      <span>Available</span>
                                    </>
                                  )}
                                </button>
                              );
                            })}
                          </Fragment>
                        ))}

                        <div className="p-2"></div>
                        {activeDays.map((day) => (
                          <div
                            key={`fill-${day}`}
                            className="p-2 text-center border-t border-slate-200 dark:border-[#1E2E4A]"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-[10px] h-7 px-1"
                              onClick={() => handleFillInstructorDay(day)}
                            >
                              {activeSlots.every(
                                (slot) =>
                                  (activeInstructor.availability || {})[
                                    `${day}-${slot.id}`
                                  ],
                              )
                                ? "Unblock All"
                                : "Block All"}
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="flex-1 border-2 border-dashed border-slate-200 dark:border-[#1E2E4A] bg-white/40 dark:bg-[#111A2E]/40 rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500">
              <Users size={48} className="opacity-30 mb-3 text-[#155DFC]" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Select an Instructor
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
                Select an instructor from the left roster to view their subjects
                and configure availability.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Instructor Add/Edit Modal */}
      <Dialog
        open={isInstructorDialogOpen}
        onOpenChange={setIsInstructorDialogOpen}
      >
        <DialogContent
          title={
            instructorModalMode === "add" ? "Add Instructor" : "Edit Instructor"
          }
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <form onSubmit={handleInstructorSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </Label>
              <Input
                required
                placeholder="e.g. Dr. Sarah Jenkins"
                value={instructorForm.name}
                onChange={(e) =>
                  setInstructorForm({ ...instructorForm, name: e.target.value })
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
                placeholder="instructor@iacademy.edu.ph"
                value={instructorForm.email}
                onChange={(e) =>
                  setInstructorForm({
                    ...instructorForm,
                    email: e.target.value,
                  })
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Employment Type
                </Label>
                <select
                  className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                  value={instructorForm.type}
                  onChange={(e) => {
                    const nextType = e.target.value as
                      | "Full-time"
                      | "Part-time";
                    setInstructorForm({
                      ...instructorForm,
                      type: nextType,
                      maxUnits: nextType === "Part-time" ? 12 : 18,
                    });
                  }}
                >
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Max Units
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={40}
                  required
                  value={instructorForm.maxUnits}
                  onChange={(e) =>
                    setInstructorForm({
                      ...instructorForm,
                      maxUnits: Number(e.target.value) || 18,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Department
                </Label>
                <select
                  className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                  value={instructorForm.category}
                  onChange={(e) =>
                    setInstructorForm({
                      ...instructorForm,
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

            {instructorModalMode === "add" && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]">
                <input
                  id="instructor-provision-account"
                  type="checkbox"
                  checked={instructorForm.provisionAccount}
                  onChange={(e) =>
                    setInstructorForm({
                      ...instructorForm,
                      provisionAccount: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#155DFC] rounded cursor-pointer"
                />
                <label
                  htmlFor="instructor-provision-account"
                  className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed cursor-pointer"
                >
                  <span className="font-semibold block text-slate-900 dark:text-slate-100">
                    Provision portal account &amp; email activation link
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sends a one-time link so this instructor must set their own
                    password before using Kairos.
                  </span>
                </label>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsInstructorDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingInstructor}>
                {isSubmittingInstructor
                  ? "Saving..."
                  : instructorModalMode === "add"
                    ? "Save Instructor"
                    : "Update Instructor"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Instructor Confirmation Modal */}
      <Dialog
        open={isDeleteInstructorOpen}
        onOpenChange={setIsDeleteInstructorOpen}
      >
        <DialogContent
          title="Delete Instructor"
          description={`Are you sure you want to delete ${instructorToDelete?.name}? This action cannot be undone.`}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
            <Button
              variant="outline"
              onClick={() => setIsDeleteInstructorOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteInstructorConfirm}
            >
              Delete Instructor
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
