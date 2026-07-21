import { useState } from "react";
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
import { useAppContext, Section, Student } from "../context/AppContext";
import {
  Plus,
  Users as UsersIcon,
  ChevronRight,
  Edit2,
  Trash2,
  AlertTriangle,
  MoreVertical,
  Search,
  Filter,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

export function Sections() {
  const {
    sections,
    courses,
    addSection,
    updateSection,
    deleteSection,
    addCourse,
    students,
    addStudent,
    updateStudent,
    deleteStudent,
  } = useAppContext();
  const [selectedSection, setSelectedSection] = useState<Section | null>(null);

  // Search and Filter
  const [searchQuery, setSearchQuery] = useState("");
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
    course: "",
  });

  // Add Course Mode
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");

  // Delete Section Modal
  const [isDeleteSectionOpen, setIsDeleteSectionOpen] = useState(false);
  const [sectionToDelete, setSectionToDelete] = useState<Section | null>(null);

  // Student Modal
  const [isStudentDialogOpen, setIsStudentDialogOpen] = useState(false);
  const [studentModalMode, setStudentModalMode] = useState<"add" | "edit">(
    "add",
  );
  const [studentForm, setStudentForm] = useState({
    id: "",
    name: "",
    email: "",
  });

  // Delete Student Modal
  const [isDeleteStudentOpen, setIsDeleteStudentOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

  const openAddSection = () => {
    setSectionModalMode("add");
    setSectionForm({
      id: "",
      name: "",
      yearLevel: "1st Year",
      course: courses[0] || "",
    });
    setIsAddingCourse(courses.length === 0);
    setIsSectionDialogOpen(true);
  };

  const openEditSection = (section: Section, e: React.MouseEvent) => {
    e.stopPropagation();
    setSectionModalMode("edit");
    setSectionForm(section);
    setIsAddingCourse(false);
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

    if (isAddingCourse && newCourseName) {
      addCourse(newCourseName);
      finalCourse = newCourseName;
    }

    if (sectionForm.name && finalCourse) {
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
        if (selectedSection?.id === sectionForm.id) {
          setSelectedSection({
            ...selectedSection,
            name: sectionForm.name,
            yearLevel: sectionForm.yearLevel,
            course: finalCourse,
          });
        }
      }
      setIsSectionDialogOpen(false);
      setNewCourseName("");
    }
  };

  const handleDeleteSectionConfirm = () => {
    if (sectionToDelete) {
      deleteSection(sectionToDelete.id);
      if (selectedSection?.id === sectionToDelete.id) {
        setSelectedSection(null);
      }
      setIsDeleteSectionOpen(false);
    }
  };

  const openAddStudent = () => {
    setStudentModalMode("add");
    setStudentForm({ id: "", name: "", email: "" });
    setIsStudentDialogOpen(true);
  };

  const openEditStudent = (student: Student) => {
    setStudentModalMode("edit");
    setStudentForm(student);
    setIsStudentDialogOpen(true);
  };

  const openDeleteStudent = (student: Student) => {
    setStudentToDelete(student);
    setIsDeleteStudentOpen(true);
  };

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (studentForm.name && studentForm.email && selectedSection) {
      if (studentModalMode === "add") {
        addStudent({
          name: studentForm.name,
          email: studentForm.email,
          sectionId: selectedSection.id,
          preferencesFilled: false,
        });
      } else {
        updateStudent(studentForm.id, {
          name: studentForm.name,
          email: studentForm.email,
        });
      }
      setIsStudentDialogOpen(false);
    }
  };

  const handleDeleteStudentConfirm = () => {
    if (studentToDelete) {
      deleteStudent(studentToDelete.id);
      setIsDeleteStudentOpen(false);
    }
  };

  let filteredSections = sections;
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    filteredSections = filteredSections.filter((s) =>
      s.name.toLowerCase().includes(q),
    );
  }
  if (yearLevelFilter !== "All") {
    filteredSections = filteredSections.filter(
      (s) => s.yearLevel === yearLevelFilter,
    );
  }
  if (courseFilter !== "All") {
    filteredSections = filteredSections.filter(
      (s) => s.course === courseFilter,
    );
  }

  const sectionStudents = selectedSection
    ? students.filter((s) => s.sectionId === selectedSection.id)
    : [];

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sections</h1>
        </div>
        <Button onClick={openAddSection}>
          <Plus size={16} className="mr-2" /> Add Section
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            size={16}
          />
          <Input
            placeholder="Search sections..."
            className="pl-9 w-full max-w-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3 self-end md:self-auto w-full md:w-auto">
          <Filter className="text-neutral-400" size={16} />
          <select
            className="h-10 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none"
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
            className="h-10 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none"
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

      <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
        {/* Sections List */}
        <div className="w-full md:w-1/3 flex flex-col overflow-y-auto pr-2 gap-3 space-y-1">
          {filteredSections.map((section) => (
            <div
              key={section.id}
              className={`group p-4 rounded-lg border cursor-pointer transition-colors relative ${selectedSection?.id === section.id ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-sm" : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700"}`}
              onClick={() => setSelectedSection(section)}
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-semibold">{section.name}</h3>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    {section.course} • {section.yearLevel}
                  </p>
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
                          onClick={(e) => openEditSection(section, e as any)}
                        >
                          <Edit2 size={14} className="mr-2 text-neutral-500" />{" "}
                          Rename / Edit
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          className="flex items-center px-2 py-1.5 text-sm outline-none cursor-pointer rounded-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                          onClick={(e) => openDeleteSection(section, e as any)}
                        >
                          <Trash2 size={14} className="mr-2" /> Delete Section
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>

                  <ChevronRight
                    className={`text-neutral-400 ${selectedSection?.id === section.id ? "text-blue-500" : ""}`}
                    size={20}
                  />
                </div>
              </div>
            </div>
          ))}
          {filteredSections.length === 0 && (
            <div className="text-center py-8 text-neutral-500 border rounded-lg border-dashed">
              No sections found.
            </div>
          )}
        </div>

        {/* Students List */}
        <div className="w-full md:w-2/3 flex flex-col">
          {selectedSection ? (
            <Card className="flex-1 flex flex-col shadow-none border-neutral-200 dark:border-neutral-800">
              <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-200 dark:border-neutral-800">
                <div>
                  <CardTitle>{selectedSection.name} Students</CardTitle>
                  <p className="text-sm text-neutral-500 mt-1">
                    Manage regular students in this section.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={openAddStudent}>
                  <Plus size={16} className="mr-1" /> Add Student
                </Button>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 md:p-6">
                <div className="grid gap-3">
                  {sectionStudents.map((student) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between p-4 rounded-md bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-100 dark:border-neutral-800/50"
                    >
                      <div>
                        <div className="font-semibold text-sm">
                          {student.name}
                        </div>
                        <div className="text-xs text-neutral-500">
                          {student.email}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => openEditStudent(student)}
                        >
                          <Edit2 size={14} className="text-neutral-500" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                          onClick={() => openDeleteStudent(student)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {sectionStudents.length === 0 && (
                    <div className="text-center py-12 text-neutral-500">
                      <UsersIcon
                        className="mx-auto mb-3 opacity-20"
                        size={32}
                      />
                      No students added to this section.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex-1 border rounded-xl border-dashed border-neutral-300 dark:border-neutral-700 flex flex-col items-center justify-center text-neutral-500">
              <UsersIcon size={48} className="opacity-20 mb-4" />
              <p>Select a section to manage its students</p>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}

      {/* Section Form Modal */}
      <Dialog open={isSectionDialogOpen} onOpenChange={setIsSectionDialogOpen}>
        <DialogContent
          title={
            sectionModalMode === "add" ? "Add New Section" : "Edit Section"
          }
        >
          <form onSubmit={handleSectionSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="sectionName">Section Name</Label>
              <Input
                id="sectionName"
                placeholder="e.g., Section 1A"
                value={sectionForm.name}
                onChange={(e) =>
                  setSectionForm({ ...sectionForm, name: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="yearLevel">Year Level</Label>
              <select
                id="yearLevel"
                className="flex h-10 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none"
                value={sectionForm.yearLevel}
                onChange={(e) =>
                  setSectionForm({ ...sectionForm, yearLevel: e.target.value })
                }
              >
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="course">Course</Label>
              {isAddingCourse ? (
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Enter new course name"
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    required
                  />
                  {courses.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAddingCourse(false)}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <select
                    id="course"
                    className="flex h-10 flex-1 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none"
                    value={sectionForm.course}
                    onChange={(e) =>
                      setSectionForm({ ...sectionForm, course: e.target.value })
                    }
                    required
                  >
                    {courses.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsAddingCourse(true)}
                  >
                    <Plus size={16} /> Add
                  </Button>
                </div>
              )}
            </div>

            <Button type="submit" className="w-full">
              {sectionModalMode === "add" ? "Create Section" : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Section Confirm Modal */}
      <Dialog open={isDeleteSectionOpen} onOpenChange={setIsDeleteSectionOpen}>
        <DialogContent
          title="Delete Section"
          className="max-w-md border-red-200 dark:border-red-900/50"
        >
          <div className="flex items-center gap-4 text-amber-600 bg-amber-50 dark:bg-amber-900/20 p-4 rounded-md border border-amber-200 dark:border-amber-800/50">
            <AlertTriangle size={24} className="shrink-0" />
            <p className="text-sm font-medium">
              Are you sure you want to delete{" "}
              <strong>{sectionToDelete?.name}</strong>? This will also
              permanently delete all subjects and students under this section.
            </p>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button
              variant="secondary"
              onClick={() => setIsDeleteSectionOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteSectionConfirm}
            >
              Yes, Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Student Form Modal */}
      <Dialog open={isStudentDialogOpen} onOpenChange={setIsStudentDialogOpen}>
        <DialogContent
          title={
            studentModalMode === "add" ? "Add New Student" : "Edit Student"
          }
        >
          <form onSubmit={handleStudentSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="studentName">Full Name</Label>
              <Input
                id="studentName"
                placeholder="John Doe"
                value={studentForm.name}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, name: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="studentEmail">Email Address</Label>
              <Input
                id="studentEmail"
                type="email"
                placeholder="student@iacademy.edu.ph"
                value={studentForm.email}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, email: e.target.value })
                }
                required
              />
            </div>
            <Button type="submit" className="w-full">
              {studentModalMode === "add" ? "Add Student" : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Student Confirm Modal */}
      <Dialog open={isDeleteStudentOpen} onOpenChange={setIsDeleteStudentOpen}>
        <DialogContent
          title="Delete Student"
          className="max-w-md border-red-200 dark:border-red-900/50"
        >
          <div className="flex items-center gap-4 text-amber-600 bg-amber-50 dark:bg-amber-900/20 p-4 rounded-md border border-amber-200 dark:border-amber-800/50">
            <AlertTriangle size={24} className="shrink-0" />
            <p className="text-sm font-medium">
              Are you sure you want to delete{" "}
              <strong>{studentToDelete?.name}</strong>?
            </p>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button
              variant="secondary"
              onClick={() => setIsDeleteStudentOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteStudentConfirm}
            >
              Yes, Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
