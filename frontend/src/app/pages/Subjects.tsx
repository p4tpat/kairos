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
  ChevronRight,
  Edit2,
  Trash2,
  MoreVertical,
  Search,
  Filter,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useSearchParams } from "react-router";

export function Subjects() {
  const {
    activeTerm,
    sections,
    subjects,
    addSubject,
    updateSubject,
    deleteSubject,
  } = useAppContext();
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "subjects";
  const termName =
    activeTerm?.name || searchParams.get("term") || "No Term Selected";

  // Stage 1 vs Stage 2 Mode
  const isPerTermMode = currentTab === "subject-adjustments";

  const [selectedSection, setSelectedSection] = useState<Section | null>(
    sections[0] || null,
  );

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
    if (subjectForm.name && subjectForm.code) {
      const activeSection = selectedSection || sections[0];
      if (subjectModalMode === "add") {
        addSubject({
          name: subjectForm.name,
          code: subjectForm.code,
          sectionId: activeSection?.id || "sec1",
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
      }
      setIsSubjectDialogOpen(false);
    }
  };

  const handleDeleteSubjectConfirm = () => {
    if (subjectToDelete) {
      deleteSubject(subjectToDelete.id);
      setIsDeleteSubjectOpen(false);
      setSubjectToDelete(null);
    }
  };

  const activeSection = selectedSection || sections[0] || null;

  let displaySubjects = subjects;
  if (isPerTermMode && activeSection) {
    const matched = subjects.filter((s) => {
      if (s.cohortIds && s.cohortIds.length > 0) {
        return s.cohortIds.includes(activeSection.id);
      }
      return s.sectionId === activeSection.id;
    });
    if (matched.length > 0) {
      displaySubjects = matched;
    }
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    displaySubjects = displaySubjects.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
    );
  }

  if (categoryFilter !== "All") {
    displaySubjects = displaySubjects.filter(
      (s) => s.category === categoryFilter,
    );
  }

  return (
    <div className="space-y-6 h-full flex flex-col">
      {/* Page Header Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-[#1E2E4A]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isPerTermMode
                ? "Per-Term Subject Adjustments"
                : "Curriculum & Master Subjects Catalog"}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] border border-blue-200 dark:border-blue-800/40">
              {isPerTermMode
                ? `Stage 2: ${termName}`
                : "Stage 1: Institutional Master Data"}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isPerTermMode
              ? `Review and adjust enrolled subject offerings per student cohort for term ${termName}.`
              : "Institutional Level: Master course catalog listing all degree program subjects, unit credits, and modalities."}
          </p>
        </div>

        {!isPerTermMode && (
          <Button
            variant="primary"
            onClick={openAddSubject}
            className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium text-xs gap-1.5 shadow-md"
          >
            <Plus size={15} /> Add Master Subject
          </Button>
        )}
      </div>

      {isPerTermMode ? (
        /* STAGE 2: PER-TERM COHORT SUBJECT ADJUSTMENTS VIEW */
        <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
          {/* Cohorts Selection List */}
          <div className="w-full md:w-1/3 flex flex-col overflow-y-auto pr-2 gap-3 space-y-1">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
              Student Cohorts
            </div>
            {sections.map((section) => {
              const isSelected = activeSection?.id === section.id;
              return (
                <div
                  key={section.id}
                  className={`group p-4 rounded-xl border cursor-pointer transition-all relative ${
                    isSelected
                      ? "border-2 border-[#155DFC] bg-blue-50/60 dark:bg-[#0B1220] shadow-md"
                      : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                  }`}
                  onClick={() => setSelectedSection(section)}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        {section.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {section.yearLevel}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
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
          </div>

          {/* Per-Term Subjects List for Selected Cohort */}
          <div className="w-full md:w-2/3 flex flex-col">
            {activeSection && (
              <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                <CardHeader className="flex flex-col gap-4 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                  <div className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-slate-900 dark:text-slate-100 text-lg">
                        {activeSection.name} Subjects ({termName})
                      </CardTitle>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Active term subject offerings mapped to{" "}
                        {activeSection.name}.
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openAddSubject}
                      className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium text-xs gap-1.5"
                    >
                      <Plus size={15} /> Add Subject Adjustment
                    </Button>
                  </div>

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
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <Filter className="text-slate-400" size={16} />
                      <select
                        className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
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
                        className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E2E4A] cursor-pointer hover:border-[#155DFC] dark:hover:border-[#38BDF8] transition-all"
                        onClick={() => openViewSubject(subject)}
                      >
                        <div className="flex items-center gap-4">
                          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] font-bold text-xs">
                            {index + 1}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                {subject.code}
                              </span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200 dark:bg-[#1E2E4A] text-slate-700 dark:text-slate-300">
                                {subject.category}
                              </span>
                              {subject.isLab && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
                                  Laboratory
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {subject.name} • {subject.units} Units
                            </p>
                          </div>
                        </div>

                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger asChild>
                            <button
                              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-[#1E2E4A] transition-colors"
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
                                onClick={(e) => openDeleteSubject(subject, e)}
                              >
                                <Trash2 size={14} /> Remove
                              </DropdownMenu.Item>
                            </DropdownMenu.Content>
                          </DropdownMenu.Portal>
                        </DropdownMenu.Root>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      ) : (
        /* STAGE 1: INSTITUTIONAL MASTER SUBJECT CATALOG VIEW */
        <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
          <CardHeader className="flex flex-col gap-4 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <CardTitle className="text-slate-900 dark:text-slate-100 text-lg">
                  Master Curriculum Catalog ({displaySubjects.length} Courses)
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Institutional Master Subject List used across all degree
                  programs and terms.
                </p>
              </div>
              {/* Search and Category Filter */}
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    size={16}
                  />
                  <Input
                    placeholder="Search master catalog..."
                    className="pl-9 bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] text-sm text-slate-900 dark:text-slate-100"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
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

          <CardContent className="flex-1 overflow-y-auto p-6 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displaySubjects.map((subject) => (
                <div
                  key={subject.id}
                  className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E2E4A] cursor-pointer hover:border-[#155DFC] dark:hover:border-[#38BDF8] transition-all"
                  onClick={() => openViewSubject(subject)}
                >
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] font-bold text-xs">
                      {subject.code}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                          {subject.name}
                        </span>
                        {subject.isLab && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
                            Laboratory
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {subject.units} Unit Credits • {subject.category}
                      </p>
                    </div>
                  </div>

                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-[#1E2E4A] transition-colors"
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
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Subject Modal */}
      <Dialog open={isSubjectDialogOpen} onOpenChange={setIsSubjectDialogOpen}>
        <DialogContent
          title={
            subjectModalMode === "add" ? "Add New Subject" : "Edit Subject"
          }
          description="Enter subject details mapped to the selected section."
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <form onSubmit={handleSubjectSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject Code
              </Label>
              <Input
                required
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

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2E4A]">
              <div>
                <Label className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Laboratory Requirement
                </Label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Requires specialized laboratory room capability.
                </p>
              </div>
              <Switch
                checked={subjectForm.isLab}
                onCheckedChange={(checked) =>
                  setSubjectForm({ ...subjectForm, isLab: checked })
                }
              />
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
                    {subjectToView.isLab ? "Laboratory" : "Lecture"}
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
