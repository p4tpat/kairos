import React, { useState } from "react";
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
  Switch,
} from "../components/ui";
import { useAppContext, Section, Subject } from "../context/AppContext";
import {
  Plus,
  BookOpen,
  ChevronRight,
  Edit2,
  Trash2,
  MoreVertical,
  Search,
  Filter,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

export function Subjects() {
  const { sections, subjects, addSubject, updateSubject, deleteSubject } =
    useAppContext();
  const [selectedSection, setSelectedSection] = useState<Section | null>(null);

  // Search and Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");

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
    setSubjectModalMode("add");
    setSubjectForm({
      id: "",
      code: "",
      name: "",
      isLab: false,
      units: 3,
      category: "General Education",
    });
    setIsSubjectDialogOpen(true);
  };

  const openEditSubject = (subject: Subject, e: React.MouseEvent) => {
    e.stopPropagation();
    setSubjectModalMode("edit");
    setSubjectForm(subject);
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

  const handleSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (subjectForm.name && subjectForm.code && selectedSection) {
      if (subjectModalMode === "add") {
        addSubject({
          name: subjectForm.name,
          code: subjectForm.code,
          sectionId: selectedSection.id,
          isLab: subjectForm.isLab,
          units: Number(subjectForm.units),
          category: subjectForm.category,
        });
      } else {
        updateSubject(subjectForm.id, {
          name: subjectForm.name,
          code: subjectForm.code,
          isLab: subjectForm.isLab,
          units: Number(subjectForm.units),
          category: subjectForm.category,
        });
        if (subjectToView?.id === subjectForm.id) {
          setSubjectToView({
            ...subjectToView,
            ...subjectForm,
            units: Number(subjectForm.units),
          });
        }
      }
      setIsSubjectDialogOpen(false);
    }
  };

  const handleDeleteSubjectConfirm = () => {
    if (subjectToDelete) {
      deleteSubject(subjectToDelete.id);
      setIsDeleteSubjectOpen(false);
      if (subjectToView?.id === subjectToDelete.id) setIsViewSubjectOpen(false);
    }
  };

  let sectionSubjects = selectedSection
    ? subjects.filter((s) => s.sectionId === selectedSection.id)
    : [];

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    sectionSubjects = sectionSubjects.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
    );
  }

  if (categoryFilter !== "All") {
    sectionSubjects = sectionSubjects.filter(
      (s) => s.category === categoryFilter,
    );
  }

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Subjects</h1>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
        {/* Sections List */}
        <div className="w-full md:w-1/3 flex flex-col overflow-y-auto pr-2 gap-3 space-y-1">
          {sections.map((section) => (
            <div
              key={section.id}
              className={`group p-4 rounded-lg border cursor-pointer transition-colors relative ${selectedSection?.id === section.id ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-sm" : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700"}`}
              onClick={() => setSelectedSection(section)}
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-semibold">{section.name}</h3>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    {section.yearLevel}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <ChevronRight
                    className={`text-neutral-400 ${selectedSection?.id === section.id ? "text-blue-500" : ""}`}
                    size={20}
                  />
                </div>
              </div>
            </div>
          ))}
          {sections.length === 0 && (
            <div className="text-center py-8 text-neutral-500 border rounded-lg border-dashed">
              No sections available. Please create sections in the Sections tab.
            </div>
          )}
        </div>

        {/* Subjects List */}
        <div className="w-full md:w-2/3 flex flex-col">
          {selectedSection ? (
            <Card className="flex-1 flex flex-col shadow-none border-neutral-200 dark:border-neutral-800">
              <CardHeader className="flex flex-col gap-4 border-b border-neutral-200 dark:border-neutral-800">
                <div className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>{selectedSection.name} Subjects</CardTitle>
                    <p className="text-sm text-neutral-500 mt-1">
                      Manage subjects mapped to this section.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={openAddSubject}
                  >
                    <Plus size={16} className="mr-1" /> Add Subject
                  </Button>
                </div>

                {/* Search and Filter */}
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <div className="relative flex-1">
                    <Search
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      size={16}
                    />
                    <Input
                      placeholder="Search subjects..."
                      className="pl-9"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Filter className="text-neutral-400" size={16} />
                    <select
                      className="h-10 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              <CardContent className="flex-1 overflow-y-auto p-4 md:p-6">
                <div className="grid gap-3">
                  {sectionSubjects.map((subject, index) => (
                    <div
                      key={subject.id}
                      className="flex items-center justify-between p-3 rounded-md bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-100 dark:border-neutral-800/50 cursor-pointer hover:border-blue-200 dark:hover:border-blue-800/50 transition-colors"
                      onClick={() => openViewSubject(subject)}
                    >
                      <div className="flex items-center gap-4">
                        <div className="h-8 w-8 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0">
                          {index + 1}
                        </div>
                        <div>
                          <div className="font-semibold text-sm flex items-center gap-2">
                            {subject.code}
                            <span className="px-2 py-0.5 rounded text-[10px] bg-neutral-200 dark:bg-neutral-800">
                              {subject.category}
                            </span>
                          </div>
                          <div className="text-xs text-neutral-500 line-clamp-1">
                            {subject.name}
                          </div>
                        </div>
                      </div>

                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger asChild>
                          <button
                            onClick={(e) => e.stopPropagation()}
                            className="p-2 rounded-md text-neutral-400 hover:text-neutral-600 hover:bg-neutral-200 dark:hover:bg-neutral-800 focus:outline-none"
                          >
                            <MoreVertical size={16} />
                          </button>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.Content
                            align="end"
                            className="min-w-[160px] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md shadow-md p-1 z-50"
                          >
                            <DropdownMenu.Item
                              className="flex items-center px-2 py-1.5 text-sm outline-none cursor-pointer rounded-sm hover:bg-neutral-100 dark:hover:bg-neutral-800"
                              onClick={(e) =>
                                openEditSubject(subject, e as any)
                              }
                            >
                              <Edit2
                                size={14}
                                className="mr-2 text-neutral-500"
                              />{" "}
                              Edit Subject
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              className="flex items-center px-2 py-1.5 text-sm outline-none cursor-pointer rounded-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={(e) =>
                                openDeleteSubject(subject, e as any)
                              }
                            >
                              <Trash2 size={14} className="mr-2" /> Delete
                              Subject
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                      </DropdownMenu.Root>
                    </div>
                  ))}
                  {sectionSubjects.length === 0 && (
                    <div className="text-center py-12 text-neutral-500">
                      <BookOpen className="mx-auto mb-3 opacity-20" size={32} />
                      No subjects found.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex-1 border rounded-xl border-dashed border-neutral-300 dark:border-neutral-700 flex flex-col items-center justify-center text-neutral-500">
              <BookOpen size={48} className="opacity-20 mb-4" />
              <p>Select a section to manage its subjects</p>
            </div>
          )}
        </div>
      </div>

      {/* Subject Form Modal */}
      <Dialog open={isSubjectDialogOpen} onOpenChange={setIsSubjectDialogOpen}>
        <DialogContent
          title={
            subjectModalMode === "add"
              ? `Add Subject to ${selectedSection?.name}`
              : "Edit Subject"
          }
          className="max-w-md"
        >
          <form onSubmit={handleSubjectSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="subjectCode">Subject Code</Label>
                <Input
                  id="subjectCode"
                  placeholder="e.g., CS101"
                  value={subjectForm.code}
                  onChange={(e) =>
                    setSubjectForm({ ...subjectForm, code: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="units">Units</Label>
                <Input
                  id="units"
                  type="number"
                  min={1}
                  max={6}
                  value={subjectForm.units}
                  onChange={(e) =>
                    setSubjectForm({
                      ...subjectForm,
                      units: Number(e.target.value),
                    })
                  }
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subjectName">Subject Full Name</Label>
              <Input
                id="subjectName"
                placeholder="e.g., Intro to Computing"
                value={subjectForm.name}
                onChange={(e) =>
                  setSubjectForm({ ...subjectForm, name: e.target.value })
                }
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <select
                id="category"
                className="flex h-10 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950 focus:outline-none"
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

            <div className="flex items-center justify-between border rounded-md p-3 border-neutral-200 dark:border-neutral-800">
              <div>
                <Label htmlFor="isLab" className="font-semibold">
                  Lab Subject
                </Label>
                <p className="text-xs text-neutral-500">
                  Check if this subject requires a laboratory.
                </p>
              </div>
              <Switch
                id="isLab"
                checked={subjectForm.isLab}
                onCheckedChange={(checked) =>
                  setSubjectForm({ ...subjectForm, isLab: checked })
                }
              />
            </div>

            <Button type="submit" className="w-full mt-2">
              {subjectModalMode === "add" ? "Add Subject" : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Subject Confirm Modal */}
      <Dialog open={isDeleteSubjectOpen} onOpenChange={setIsDeleteSubjectOpen}>
        <DialogContent title="Delete Subject" className="max-w-md">
          <div className="text-neutral-600 dark:text-neutral-400">
            Are you sure you want to delete{" "}
            <strong>
              {subjectToDelete?.code} - {subjectToDelete?.name}
            </strong>
            ?
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button
              variant="secondary"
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
        <DialogContent title="Subject Details">
          {subjectToView && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-y-4">
                <div>
                  <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">
                    Subject Code
                  </div>
                  <div className="font-semibold">{subjectToView.code}</div>
                </div>
                <div>
                  <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">
                    Units
                  </div>
                  <div className="font-semibold">{subjectToView.units}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">
                    Subject Full Name
                  </div>
                  <div className="font-semibold">{subjectToView.name}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">
                    Category
                  </div>
                  <div className="font-semibold">{subjectToView.category}</div>
                </div>
                <div>
                  <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">
                    Lecture Value
                  </div>
                  <div className="font-semibold">
                    {subjectToView.isLab ? "2" : "3"}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">
                    Lab Value
                  </div>
                  <div className="font-semibold">
                    {subjectToView.isLab ? "1" : "0"}
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsViewSubjectOpen(false);
                    openEditSubject(subjectToView, {
                      stopPropagation: () => {},
                    } as any);
                  }}
                >
                  <Edit2 size={14} className="mr-2" /> Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-600 border-red-200 hover:bg-red-50 dark:border-red-900/30 dark:hover:bg-red-900/20"
                  onClick={() => {
                    setIsViewSubjectOpen(false);
                    openDeleteSubject(subjectToView, {
                      stopPropagation: () => {},
                    } as any);
                  }}
                >
                  <Trash2 size={14} className="mr-2" /> Delete
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
