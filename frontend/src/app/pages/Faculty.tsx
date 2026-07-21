import { useState, Fragment } from "react";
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
import { useAppContext, Faculty } from "../context/AppContext";
import {
  Plus,
  UserCheck,
  ChevronRight,
  Search,
  MoreVertical,
  Edit2,
  Trash2,
  AlertTriangle,
  Check,
  Filter,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const SLOTS = [
  { id: "h6", label: "6:00 AM" },
  { id: "h7", label: "7:00 AM" },
  { id: "h8", label: "8:00 AM" },
  { id: "h9", label: "9:00 AM" },
  { id: "h10", label: "10:00 AM" },
  { id: "h11", label: "11:00 AM" },
  { id: "h12", label: "12:00 PM" },
  { id: "h13", label: "1:00 PM" },
  { id: "h14", label: "2:00 PM" },
  { id: "h15", label: "3:00 PM" },
  { id: "h16", label: "4:00 PM" },
  { id: "h17", label: "5:00 PM" },
  { id: "h18", label: "6:00 PM" },
  { id: "h19", label: "7:00 PM" },
  { id: "h20", label: "8:00 PM" },
  { id: "h21", label: "9:00 PM" },
  { id: "h22", label: "10:00 PM" },
];

export function FacultyList() {
  const {
    faculty,
    subjects,
    addFaculty,
    updateFaculty,
    deleteFaculty,
    assignSubjectToFaculty,
    toggleFacultyAvailability,
  } = useAppContext();
  const [selectedFaculty, setSelectedFaculty] = useState<Faculty | null>(null);

  // Search and Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("All");

  // Faculty Modal
  const [isFacultyDialogOpen, setIsFacultyDialogOpen] = useState(false);
  const [facultyModalMode, setFacultyModalMode] = useState<"add" | "edit">(
    "add",
  );
  const [facultyForm, setFacultyForm] = useState<{
    id: string;
    name: string;
    email: string;
    type: "Full-time" | "Part-time";
    category: "General Education" | "Specialized Education";
    availability: Record<string, boolean>;
  }>({
    id: "",
    name: "",
    email: "",
    type: "Full-time",
    category: "General Education",
    availability: {},
  });

  // Delete Faculty Modal
  const [isDeleteFacultyOpen, setIsDeleteFacultyOpen] = useState(false);
  const [facultyToDelete, setFacultyToDelete] = useState<Faculty | null>(null);

  // Subject Modal
  const [isSubjectDialogOpen, setIsSubjectDialogOpen] = useState(false);
  const [subjectSearch, setSubjectSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");

  const openAddFaculty = () => {
    setFacultyModalMode("add");
    setFacultyForm({
      id: "",
      name: "",
      email: "",
      type: "Full-time",
      category: "General Education",
      availability: {},
    });
    setIsFacultyDialogOpen(true);
  };

  const openEditFaculty = (fac: Faculty, e: React.MouseEvent) => {
    e.stopPropagation();
    setFacultyModalMode("edit");
    setFacultyForm({
      id: fac.id,
      name: fac.name,
      email: fac.email,
      type: fac.type,
      category: fac.category,
      availability: fac.availability || {},
    });
    setIsFacultyDialogOpen(true);
  };

  const openDeleteFaculty = (fac: Faculty, e: React.MouseEvent) => {
    e.stopPropagation();
    setFacultyToDelete(fac);
    setIsDeleteFacultyOpen(true);
  };

  const handleFacultySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (facultyForm.name && facultyForm.email) {
      if (facultyModalMode === "add") {
        addFaculty({
          name: facultyForm.name,
          email: facultyForm.email,
          type: facultyForm.type,
          category: facultyForm.category,
          subjectIds: [],
          availability:
            facultyForm.type === "Part-time" ? facultyForm.availability : {},
          preferencesFilled: false,
        });
      } else {
        updateFaculty(facultyForm.id, {
          name: facultyForm.name,
          email: facultyForm.email,
          type: facultyForm.type,
          category: facultyForm.category,
          availability:
            facultyForm.type === "Part-time" ? facultyForm.availability : {},
        });
        if (selectedFaculty?.id === facultyForm.id) {
          setSelectedFaculty({
            ...selectedFaculty,
            name: facultyForm.name,
            email: facultyForm.email,
            type: facultyForm.type,
            category: facultyForm.category,
            availability:
              facultyForm.type === "Part-time" ? facultyForm.availability : {},
          });
        }
      }
      setIsFacultyDialogOpen(false);
    }
  };

  const handleToggleFacultySlot = (day: string, slotId: string) => {
    if (selectedFaculty && selectedFaculty.type === "Part-time") {
      const slotKey = `${day}-${slotId}`;
      toggleFacultyAvailability(selectedFaculty.id, slotKey);
      setSelectedFaculty((prev) => {
        if (!prev) return null;
        const avail = prev.availability || {};
        return {
          ...prev,
          availability: {
            ...avail,
            [slotKey]: !avail[slotKey],
          },
        };
      });
    }
  };

  const handleFillDayFaculty = (day: string) => {
    if (!selectedFaculty || selectedFaculty.type !== "Part-time") return;

    const allSelected = SLOTS.every(
      (slot) => selectedFaculty.availability?.[`${day}-${slot.id}`],
    );
    const newState = !allSelected;

    SLOTS.forEach((slot) => {
      const slotKey = `${day}-${slot.id}`;
      if (!!(selectedFaculty.availability || {})[slotKey] !== newState) {
        toggleFacultyAvailability(selectedFaculty.id, slotKey);
      }
    });

    setSelectedFaculty((prev) => {
      if (!prev) return null;
      const newAvail = { ...(prev.availability || {}) };
      SLOTS.forEach((slot) => {
        newAvail[`${day}-${slot.id}`] = newState;
      });
      return { ...prev, availability: newAvail };
    });
  };

  const handleDeleteFacultyConfirm = () => {
    if (facultyToDelete) {
      deleteFaculty(facultyToDelete.id);
      if (selectedFaculty?.id === facultyToDelete.id) {
        setSelectedFaculty(null);
      }
      setIsDeleteFacultyOpen(false);
    }
  };

  const handleAssignSubject = (subjectId: string) => {
    if (selectedFaculty) {
      assignSubjectToFaculty(selectedFaculty.id, subjectId);
    }
  };

  let filteredFaculty = faculty;
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filteredFaculty = filteredFaculty.filter(
      (f) =>
        f.name.toLowerCase().includes(q) || f.email.toLowerCase().includes(q),
    );
  }
  if (filterType !== "All") {
    if (filterType === "Full-time" || filterType === "Part-time") {
      filteredFaculty = filteredFaculty.filter((f) => f.type === filterType);
    } else {
      filteredFaculty = filteredFaculty.filter(
        (f) => f.category === filterType,
      );
    }
  }

  const facultySubjects = selectedFaculty
    ? subjects.filter((s) => selectedFaculty.subjectIds.includes(s.id))
    : [];

  let unassignedSubjects = selectedFaculty
    ? subjects.filter((s) => !selectedFaculty.subjectIds.includes(s.id))
    : [];

  if (subjectSearch) {
    const q = subjectSearch.toLowerCase();
    unassignedSubjects = unassignedSubjects.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
    );
  }
  if (subjectFilter !== "All") {
    unassignedSubjects = unassignedSubjects.filter(
      (s) => s.category === subjectFilter,
    );
  }

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Instructors</h1>
        </div>
        <Button onClick={openAddFaculty}>
          <Plus size={16} className="mr-2" /> Add Instructor
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            size={16}
          />
          <Input
            placeholder="Search faculty..."
            className="pl-9 w-full max-w-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3 self-end md:self-auto w-full md:w-auto">
          <Filter className="text-neutral-400" size={16} />
          <select
            className="h-10 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none"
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

      <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
        <div className="w-full md:w-1/3 flex flex-col overflow-y-auto pr-2 gap-3 space-y-1">
          {filteredFaculty.map((fac) => (
            <div
              key={fac.id}
              className={`p-4 rounded-lg border cursor-pointer transition-colors ${selectedFaculty?.id === fac.id ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-sm" : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700"}`}
              onClick={() => setSelectedFaculty(fac)}
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-semibold">{fac.name}</h3>
                  <div className="flex gap-2 flex-wrap mt-1">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${fac.type === "Full-time" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"}`}
                    >
                      {fac.type}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300">
                      {fac.category}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        onClick={(e) => e.stopPropagation()}
                        className="p-1 rounded-md text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 focus:outline-none"
                      >
                        <MoreVertical size={18} />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        className="min-w-[160px] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-md p-1 z-50"
                      >
                        <DropdownMenu.Item
                          className="flex items-center px-2 py-1.5 text-sm outline-none cursor-pointer rounded-sm hover:bg-neutral-100 dark:hover:bg-neutral-800"
                          onClick={(e) => openEditFaculty(fac, e as any)}
                        >
                          <Edit2 size={14} className="mr-2 text-neutral-500" />{" "}
                          Rename / Edit
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          className="flex items-center px-2 py-1.5 text-sm outline-none cursor-pointer rounded-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                          onClick={(e) => openDeleteFaculty(fac, e as any)}
                        >
                          <Trash2 size={14} className="mr-2" /> Delete Faculty
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>

                  <ChevronRight
                    className={`text-neutral-400 ${selectedFaculty?.id === fac.id ? "text-blue-500" : ""}`}
                    size={20}
                  />
                </div>
              </div>
            </div>
          ))}
          {filteredFaculty.length === 0 && (
            <div className="text-center py-8 text-neutral-500 border rounded-lg border-dashed">
              No faculty found.
            </div>
          )}
        </div>

        <div className="w-full md:w-2/3 flex flex-col gap-6">
          {selectedFaculty ? (
            <>
              <Card className="flex-1 flex flex-col shadow-none border-neutral-200 dark:border-neutral-800">
                <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
                  <div>
                    <CardTitle>{selectedFaculty.name}'s Subjects</CardTitle>
                    <p className="text-sm text-neutral-500 mt-1">
                      {selectedFaculty.email}
                    </p>
                  </div>
                  <Dialog
                    open={isSubjectDialogOpen}
                    onOpenChange={setIsSubjectDialogOpen}
                  >
                    <DialogTrigger asChild>
                      <Button variant="secondary" size="sm">
                        <Plus size={16} className="mr-1" /> Add Subject
                      </Button>
                    </DialogTrigger>
                    <DialogContent
                      title={`Assign Subject to ${selectedFaculty.name}`}
                      className="max-w-md"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-500" />
                            <Input
                              placeholder="Search subject..."
                              className="pl-9"
                              value={subjectSearch}
                              onChange={(e) => setSubjectSearch(e.target.value)}
                            />
                          </div>
                          <select
                            className="h-10 rounded-md border border-neutral-200 bg-white px-2 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none"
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
                        <div className="max-h-64 overflow-y-auto space-y-2 border rounded-md p-2">
                          {unassignedSubjects.length === 0 ? (
                            <div className="p-4 text-center text-sm text-neutral-500">
                              No matching subjects found.
                            </div>
                          ) : (
                            unassignedSubjects.map((sub) => (
                              <div
                                key={sub.id}
                                className="flex items-center justify-between p-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-md group"
                              >
                                <div>
                                  <span className="text-sm font-semibold">
                                    {sub.code}{" "}
                                    <span className="font-normal text-[10px] ml-1 bg-neutral-200 dark:bg-neutral-800 px-1 py-0.5 rounded">
                                      {sub.category}
                                    </span>
                                  </span>
                                  <span className="text-sm text-neutral-500 ml-2 block sm:inline">
                                    {sub.name}
                                  </span>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleAssignSubject(sub.id)}
                                  className="h-7 text-xs bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50"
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
                <CardContent className="flex-1 overflow-y-auto p-4 md:p-6">
                  <div className="grid gap-3">
                    {facultySubjects.map((subject) => (
                      <div
                        key={subject.id}
                        className="flex items-center gap-3 p-3 rounded-md bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-100 dark:border-neutral-800/50"
                      >
                        <div className="h-8 w-8 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center">
                          <UserCheck size={16} />
                        </div>
                        <div>
                          <span className="font-semibold text-sm">
                            {subject.code}
                          </span>
                          <span className="text-sm ml-2 text-neutral-500">
                            {subject.name}
                          </span>
                        </div>
                      </div>
                    ))}
                    {facultySubjects.length === 0 && (
                      <div className="text-center py-12 text-neutral-500">
                        <UserCheck
                          className="mx-auto mb-3 opacity-20"
                          size={32}
                        />
                        No subjects assigned yet.
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {selectedFaculty.type === "Part-time" ? (
                <Card className="flex-1 flex flex-col shadow-none border-neutral-200 dark:border-neutral-800 mt-6">
                  <CardHeader className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                    <CardTitle>Part-Time Availability</CardTitle>
                    <p className="text-sm text-neutral-500 mt-1">
                      Manage the available schedule for this part-time
                      instructor.
                    </p>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-x-auto p-0">
                    <div className="min-w-[600px] p-4 md:p-6">
                      <div className="grid grid-cols-7 gap-1 text-sm font-medium">
                        <div className="p-2"></div>
                        {DAYS.map((day) => (
                          <div
                            key={day}
                            className="p-2 text-center text-xs border-b-2 border-neutral-200 dark:border-neutral-800"
                          >
                            {day}
                          </div>
                        ))}

                        {SLOTS.map((slot) => (
                          <Fragment key={slot.id}>
                            <div className="p-2 flex items-center justify-end text-right text-[10px] text-neutral-500">
                              {slot.label}
                            </div>
                            {DAYS.map((day) => {
                              const slotKey = `${day}-${slot.id}`;
                              const avail = selectedFaculty.availability || {};
                              const isAvailable = avail[slotKey];
                              return (
                                <div
                                  key={slotKey}
                                  onClick={() =>
                                    handleToggleFacultySlot(day, slot.id)
                                  }
                                  className={`
                                  h-8 rounded-sm border cursor-pointer transition-all flex items-center justify-center
                                  ${
                                    isAvailable
                                      ? "bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-900/20 dark:border-blue-800/50 dark:text-blue-400"
                                      : "bg-neutral-50 border-neutral-200 hover:bg-neutral-100 dark:bg-neutral-900/50 dark:border-neutral-800 dark:hover:bg-neutral-800"
                                  }
                                `}
                                >
                                  {isAvailable && (
                                    <Check
                                      size={16}
                                      className="animate-in zoom-in-50 duration-200"
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </Fragment>
                        ))}
                        <div className="p-2"></div>
                        {DAYS.map((day) => (
                          <div
                            key={`fill-${day}`}
                            className="p-2 text-center border-t border-neutral-200 dark:border-neutral-800"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-[10px] h-6 px-1"
                              onClick={() => handleFillDayFaculty(day)}
                            >
                              {SLOTS.every(
                                (slot) =>
                                  (selectedFaculty.availability || {})[
                                    `${day}-${slot.id}`
                                  ],
                              )
                                ? "Clear"
                                : "Fill"}
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="flex-1 flex flex-col shadow-none border-neutral-200 dark:border-neutral-800 mt-6">
                  <CardHeader className="border-b border-neutral-200 dark:border-neutral-800 pb-4 bg-neutral-50 dark:bg-neutral-900/30">
                    <CardTitle>Full-Time Availability</CardTitle>
                    <p className="text-sm text-neutral-500 mt-1">
                      Full-time instructors have a fixed schedule (8:00 AM -
                      6:00 PM, Mon-Sat).
                    </p>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-x-auto p-0 opacity-80 pointer-events-none">
                    <div className="min-w-[600px] p-4 md:p-6">
                      <div className="grid grid-cols-7 gap-1 text-sm font-medium">
                        <div className="p-2"></div>
                        {DAYS.map((day) => (
                          <div
                            key={day}
                            className="p-2 text-center text-xs border-b-2 border-neutral-200 dark:border-neutral-800"
                          >
                            {day}
                          </div>
                        ))}

                        {SLOTS.map((slot) => {
                          const hour = parseInt(slot.id.replace("h", ""));
                          const isWorkingHour = hour >= 8 && hour < 18;
                          return (
                            <Fragment key={slot.id}>
                              <div className="p-2 flex items-center justify-end text-right text-[10px] text-neutral-500">
                                {slot.label}
                              </div>
                              {DAYS.map((day) => {
                                return (
                                  <div
                                    key={`${day}-${slot.id}`}
                                    className={`
                                    h-8 rounded-sm border flex items-center justify-center
                                    ${
                                      isWorkingHour
                                        ? "bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-900/20 dark:border-blue-800/50 dark:text-blue-400"
                                        : "bg-neutral-50 border-neutral-200 dark:bg-neutral-900/50 dark:border-neutral-800"
                                    }
                                  `}
                                  >
                                    {isWorkingHour && <Check size={16} />}
                                  </div>
                                );
                              })}
                            </Fragment>
                          );
                        })}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="flex-1 border rounded-xl border-dashed border-neutral-300 dark:border-neutral-700 flex flex-col items-center justify-center text-neutral-500">
              <UserCheck size={48} className="opacity-20 mb-4" />
              <p>Select a faculty member to manage their subjects</p>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <Dialog open={isFacultyDialogOpen} onOpenChange={setIsFacultyDialogOpen}>
        <DialogContent
          title={
            facultyModalMode === "add" ? "Add New Faculty" : "Edit Faculty"
          }
          className={
            facultyForm.type === "Part-time" ? "max-w-4xl" : "max-w-md"
          }
        >
          <form onSubmit={handleFacultySubmit} className="flex flex-col gap-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="facultyName">Full Name</Label>
                <Input
                  id="facultyName"
                  placeholder="e.g., Dr. Jane Doe"
                  value={facultyForm.name}
                  onChange={(e) =>
                    setFacultyForm({ ...facultyForm, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="facultyEmail">Email</Label>
                <Input
                  id="facultyEmail"
                  type="email"
                  placeholder="faculty@iacademy.edu.ph"
                  value={facultyForm.email}
                  onChange={(e) =>
                    setFacultyForm({ ...facultyForm, email: e.target.value })
                  }
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="facultyType">Employment Type</Label>
                  <select
                    id="facultyType"
                    className="flex h-10 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950"
                    value={facultyForm.type}
                    onChange={(e) =>
                      setFacultyForm({
                        ...facultyForm,
                        type: e.target.value as "Full-time" | "Part-time",
                      })
                    }
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="facultyCategory">Education Category</Label>
                  <select
                    id="facultyCategory"
                    className="flex h-10 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950"
                    value={facultyForm.category}
                    onChange={(e) =>
                      setFacultyForm({
                        ...facultyForm,
                        category: e.target.value as
                          | "General Education"
                          | "Specialized Education",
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
            </div>

            {facultyForm.type === "Part-time" && (
              <div className="space-y-2">
                <Label>Availability Schedule</Label>
                <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-md">
                  <div className="min-w-[600px] p-4">
                    <div className="grid grid-cols-6 gap-2 text-sm font-medium">
                      <div className="p-2"></div>
                      {DAYS.map((day) => (
                        <div
                          key={day}
                          className="p-2 text-center text-xs border-b border-neutral-200 dark:border-neutral-800"
                        >
                          {day}
                        </div>
                      ))}

                      {SLOTS.map((slot) => (
                        <Fragment key={slot.id}>
                          <div className="p-2 flex items-center justify-end text-right text-xs text-neutral-500">
                            {slot.label}
                          </div>
                          {DAYS.map((day) => {
                            const slotKey = `${day}-${slot.id}`;
                            const isAvailable = (facultyForm.availability ||
                              {})[slotKey];
                            return (
                              <div
                                key={slotKey}
                                onClick={() =>
                                  setFacultyForm((prev) => ({
                                    ...prev,
                                    availability: {
                                      ...prev.availability,
                                      [slotKey]: !isAvailable,
                                    },
                                  }))
                                }
                                className={`
                                  h-10 rounded border cursor-pointer transition-all flex items-center justify-center
                                  ${
                                    isAvailable
                                      ? "bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-900/20 dark:border-blue-800/50 dark:text-blue-400"
                                      : "bg-neutral-50 border-neutral-200 hover:bg-neutral-100 dark:bg-neutral-900/50 dark:border-neutral-800 dark:hover:bg-neutral-800"
                                  }
                                `}
                              >
                                {isAvailable && <Check size={16} />}
                              </div>
                            );
                          })}
                        </Fragment>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <Button type="submit" className="w-full mt-2">
              {facultyModalMode === "add" ? "Create Faculty" : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteFacultyOpen} onOpenChange={setIsDeleteFacultyOpen}>
        <DialogContent title="Delete Faculty" className="max-w-md">
          <div className="flex items-center gap-4 text-amber-600 bg-amber-50 dark:bg-amber-900/20 p-4 rounded-md border border-amber-200 dark:border-amber-800/50">
            <AlertTriangle size={24} className="shrink-0" />
            <p className="text-sm font-medium">
              Are you sure you want to remove{" "}
              <strong>{facultyToDelete?.name}</strong> from the system?
            </p>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button
              variant="secondary"
              onClick={() => setIsDeleteFacultyOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteFacultyConfirm}
            >
              Yes, Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
