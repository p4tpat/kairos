import React, { useState, useMemo, useDeferredValue, Fragment } from "react";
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
import {
  PageHeader,
  EmptyState,
  DismissibleTip,
} from "../components/PagePatterns";
import { useAppContext, Room } from "../context/AppContext";
import {
  Plus,
  MapPin,
  Check,
  ChevronRight,
  Edit2,
  Trash2,
  MoreVertical,
  DoorOpen,
  Ban,
  Search,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useSearchParams } from "react-router";

const DEFAULT_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const ALL_DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const DEFAULT_SLOTS = [
  { id: "1", label: "8:00 AM - 11:00 AM" },
  { id: "2", label: "1:00 PM - 4:00 PM" },
  { id: "3", label: "5:00 PM - 8:00 PM" },
];

export function Rooms() {
  const {
    activeTerm,
    rooms,
    modalities,
    timeslots,
    addRoom,
    updateRoom,
    deleteRoom,
    toggleRoomAvailability,
    setRoomBlockedSlots,
  } = useAppContext();
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "rooms";
  const termName =
    activeTerm?.name || searchParams.get("term") || "No Term Selected";
  const isPerTermMode = currentTab === "room-blocked";

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [modalityFilter, setModalityFilter] = useState<string>("All");

  const filteredRooms = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (q) {
        const modStr = (r.modalityLabel || r.type).toLowerCase();
        if (!r.name.toLowerCase().includes(q) && !modStr.includes(q)) {
          return false;
        }
      }
      if (modalityFilter !== "All") {
        if (r.modalityId && r.modalityId === modalityFilter) return true;
        return (r.modalityLabel || r.type) === modalityFilter;
      }
      return true;
    });
  }, [rooms, deferredSearchQuery, modalityFilter]);

  const selectedRoom =
    filteredRooms.find((r) => r.id === selectedRoomId) ||
    rooms.find((r) => r.id === selectedRoomId) ||
    filteredRooms[0] ||
    rooms[0] ||
    null;

  const activeDays =
    timeslots.length > 0
      ? Array.from(new Set(timeslots.map((t) => t.dayOfWeek)))
          .sort((a, b) => a - b)
          .map((d) => ALL_DAY_NAMES[d] || `Day ${d}`)
      : DEFAULT_DAYS;

  const activeSlots =
    timeslots.length > 0
      ? Array.from(new Set(timeslots.map((t) => t.slotIndex)))
          .sort((a, b) => a - b)
          .map((idx) => {
            const sample = timeslots.find((t) => t.slotIndex === idx);
            const fallbackLabel = DEFAULT_SLOTS[idx]?.label || `Slot ${idx + 1}`;
            return {
              id: String(idx + 1),
              label:
                sample?.startTime && sample?.endTime
                  ? `${sample.startTime} - ${sample.endTime}`
                  : fallbackLabel,
            };
          })
      : DEFAULT_SLOTS;

  // Room Modal State
  const [isRoomDialogOpen, setIsRoomDialogOpen] = useState(false);
  const [roomModalMode, setRoomModalMode] = useState<"add" | "edit">("add");
  const [roomForm, setRoomForm] = useState({
    id: "",
    name: "",
    type: "Classroom",
    modalityId: "",
    modalityLabel: "Lecture",
    availability: {} as Record<string, boolean>,
  });

  // Delete Modal State
  const [isDeleteRoomOpen, setIsDeleteRoomOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);

  const openAddRoom = () => {
    const defaultMod =
      modalities.find((m) => m.name.toLowerCase() === "lecture") ||
      modalities[0];
    setRoomModalMode("add");
    setRoomForm({
      id: "",
      name: "",
      type: defaultMod?.name.toLowerCase() === "lecture" ? "Classroom" : defaultMod?.name || "Classroom",
      modalityId: defaultMod?.id || "",
      modalityLabel: defaultMod?.name || "Lecture",
      availability: {},
    });
    setIsRoomDialogOpen(true);
  };

  const openEditRoom = (room: Room, e: React.MouseEvent) => {
    e.stopPropagation();
    setRoomModalMode("edit");
    setRoomForm({
      id: room.id,
      name: room.name,
      type: room.type,
      modalityId: room.modalityId || "",
      modalityLabel: room.modalityLabel || room.type,
      availability: room.availability,
    });
    setIsRoomDialogOpen(true);
  };

  const openDeleteRoom = (room: Room, e: React.MouseEvent) => {
    e.stopPropagation();
    setRoomToDelete(room);
    setIsDeleteRoomOpen(true);
  };

  const handleRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (roomForm.name) {
      const selectedMod = modalities.find((m) => m.id === roomForm.modalityId);
      const nextLabel = selectedMod?.name || roomForm.modalityLabel || roomForm.type;
      const nextType =
        nextLabel.toLowerCase() === "lecture" ? "Classroom" : nextLabel;
      if (roomModalMode === "add") {
        addRoom({
          name: roomForm.name,
          type: nextType,
          ...(roomForm.modalityId ? { modalityId: roomForm.modalityId } : {}),
          modalityLabel: nextLabel,
          availability: roomForm.availability,
        });
      } else {
        updateRoom(roomForm.id, {
          name: roomForm.name,
          type: nextType,
          ...(roomForm.modalityId ? { modalityId: roomForm.modalityId } : {}),
          modalityLabel: nextLabel,
          availability: roomForm.availability,
        });
      }
      setIsRoomDialogOpen(false);
    }
  };

  const handleDeleteRoomConfirm = () => {
    if (roomToDelete) {
      deleteRoom(roomToDelete.id);
      setIsDeleteRoomOpen(false);
      setRoomToDelete(null);
    }
  };

  const handleToggleSlot = (day: string, slotId: string) => {
    if (selectedRoom) {
      const slotKey = `${day}-${slotId}`;
      toggleRoomAvailability(selectedRoom.id, slotKey);
    }
  };

  const handleFillDay = (day: string) => {
    if (!selectedRoom) return;

    const allActive = activeSlots.every(
      (slot) => selectedRoom.availability[`${day}-${slot.id}`],
    );
    const newState = !allActive;
    const newAvail = { ...selectedRoom.availability };
    activeSlots.forEach((slot) => {
      newAvail[`${day}-${slot.id}`] = newState;
    });
    setRoomBlockedSlots(selectedRoom.id, newAvail);
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <PageHeader
        title={isPerTermMode ? "Room Blocked Slots" : "Rooms & Spaces Inventory"}
        stageLabel={
          isPerTermMode
            ? `Stage 2: ${termName}`
            : "Stage 1: Institutional Master Data"
        }
        description={
          isPerTermMode
            ? `Manage maintenance blackouts and blocked room timeslots for active term ${termName}.`
            : "Master room inventory listing classrooms, laboratories, and compatible solver capabilities."
        }
        actions={
          !isPerTermMode ? (
            <Button onClick={openAddRoom} className="text-sm gap-2 shadow-sm">
              <Plus size={16} /> Add Room
            </Button>
          ) : undefined
        }
      />

      {isPerTermMode ? (
        /* STAGE 2: PER-TERM ROOM BLOCKED SLOTS GRID */
        <>
          <DismissibleTip storageKey="stage2_room_blocked">
            Click individual schedule cells below to mark room maintenance or event blackouts for <strong>{termName}</strong>. Unmarked slots stay open for the AI solver.
          </DismissibleTip>

          <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
            {/* Rooms Selection List */}
            <div className="w-full lg:w-1/3 min-w-0 flex flex-col overflow-y-auto kairos-scroll pr-1 gap-2.5 max-h-[540px] lg:max-h-none">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Spaces Inventory ({filteredRooms.length})
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={14}
                  />
                  <Input
                    placeholder="Filter rooms..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 h-9 text-xs"
                  />
                </div>
                <select
                  aria-label="Filter rooms by modality"
                  value={modalityFilter}
                  onChange={(e) => setModalityFilter(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                >
                  <option value="All">All Modalities</option>
                  {modalities.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              {filteredRooms.length === 0 ? (
                <EmptyState
                  icon={<DoorOpen size={20} />}
                  title={rooms.length === 0 ? "No Rooms Registered" : "No Matching Rooms"}
                  description={
                    rooms.length === 0
                      ? "Add rooms in Stage 1 (Rooms & Spaces) before configuring per-term blocked slots."
                      : "Adjust your search query or modality filter."
                  }
                />
              ) : (
                filteredRooms.map((room) => {
                  const isSelected = selectedRoom?.id === room.id;
                  const blockedCount = Object.values(room.availability).filter(
                    Boolean,
                  ).length;
                  return (
                    <button
                      type="button"
                      key={room.id}
                      className={`w-full text-left p-4 rounded-xl border cursor-pointer transition-colors ${
                        isSelected
                          ? "border-2 border-[#155DFC] bg-blue-50/70 dark:bg-[#0B1220] shadow-sm"
                          : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                      }`}
                      onClick={() => setSelectedRoomId(room.id)}
                    >
                      <div className="flex justify-between items-center gap-2">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={`p-2 rounded-lg shrink-0 ${
                              isSelected
                                ? "bg-blue-100 text-[#155DFC] dark:bg-blue-950/60 dark:text-[#38BDF8]"
                                : "bg-slate-100 text-slate-500 dark:bg-[#0B1220] dark:text-slate-400"
                            }`}
                          >
                            <MapPin size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3
                              className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate"
                              title={room.name}
                            >
                              {room.name}
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {room.modalityLabel || room.type}
                              </span>
                              <span
                                className={`inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  blockedCount > 0
                                    ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                                    : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400"
                                }`}
                              >
                                {blockedCount > 0
                                  ? `${blockedCount} blocked`
                                  : "All open"}
                              </span>
                            </div>
                          </div>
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

            {/* Room Blocked Grid */}
            <div className="w-full lg:w-2/3 min-w-0 flex flex-col">
              {selectedRoom ? (
                <Card className="flex-1 flex flex-col shadow-md rounded-2xl overflow-hidden">
                  <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-slate-900 dark:text-slate-100 text-lg text-balance">
                          {selectedRoom.name} Blocked Slots ({termName})
                        </CardTitle>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800/50 whitespace-nowrap shrink-0">
                          Term Overrides
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        Click timeslots to mark maintenance blackouts for{" "}
                        {selectedRoom.name} in {termName}.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs shrink-0 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium text-[11px]">
                        <Check size={12} /> Available
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-medium text-[11px]">
                        <Ban size={12} /> Blocked
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-x-auto p-6">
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
                              selectedRoom.availability[slotKey];
                            return (
                              <button
                                type="button"
                                key={slotKey}
                                onClick={() => handleToggleSlot(day, slot.id)}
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
                            onClick={() => handleFillDay(day)}
                          >
                            {activeSlots.every(
                              (slot) =>
                                selectedRoom.availability[`${day}-${slot.id}`],
                            )
                              ? "Unblock All"
                              : "Block All"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <EmptyState
                  icon={<DoorOpen size={24} />}
                  title="Select a Space"
                  description="Choose a room from the left inventory to inspect and configure its blocked timeslots."
                  className="flex-1"
                />
              )}
            </div>
          </div>
        </>
      ) : (
        /* STAGE 1: MASTER ROOM INVENTORY VIEW */
        <Card className="flex-1 flex flex-col shadow-md rounded-2xl overflow-hidden">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E4A] p-6">
            <div>
              <CardTitle className="text-slate-900 dark:text-slate-100 text-lg">
                Master Facilities &amp; Room Inventory ({filteredRooms.length} Spaces)
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Institutional master listing of classrooms, studios, PE spaces, and laboratory facilities.
              </p>
            </div>
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-52">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={15}
                />
                <Input
                  placeholder="Search rooms..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs"
                />
              </div>
              <select
                aria-label="Filter master rooms by modality"
                value={modalityFilter}
                onChange={(e) => setModalityFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#155DFC]"
              >
                <option value="All">All Modalities</option>
                {modalities.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto kairos-scroll p-6">
            {filteredRooms.length === 0 ? (
              <EmptyState
                icon={<DoorOpen size={22} />}
                title={rooms.length === 0 ? "No Rooms Registered" : "No Matching Rooms"}
                description={
                  rooms.length === 0
                    ? "Add classrooms, laboratories, studios, or PE facilities so the solver can allocate subjects."
                    : "Try adjusting your search query or modality filter."
                }
                action={
                  rooms.length === 0 ? (
                    <Button size="sm" onClick={openAddRoom}>
                      <Plus size={14} className="mr-1.5" />
                      Add First Room
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredRooms.map((room) => (
                <div
                  key={room.id}
                  className="kairos-offscreen-row p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] flex items-center justify-between gap-3 hover:border-[#155DFC] dark:hover:border-[#38BDF8] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] font-bold shrink-0">
                      <MapPin size={22} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        className="font-bold text-slate-900 dark:text-slate-100 text-base truncate"
                        title={room.name}
                      >
                        {room.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-[#1E2E4A] text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                          {room.modalityLabel || room.type}
                        </span>
                      </div>
                    </div>
                  </div>

                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        onClick={(e) => e.stopPropagation()}
                        className="p-2 shrink-0 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1E2E4A] focus:outline-none transition-colors"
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
                          onClick={(e) => openEditRoom(room, e as any)}
                        >
                          <Edit2 size={14} className="mr-2 text-slate-400" />{" "}
                          Edit Room
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          className="flex items-center px-3 py-2 outline-none cursor-pointer rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          onClick={(e) => openDeleteRoom(room, e as any)}
                        >
                          <Trash2 size={14} className="mr-2" /> Delete Room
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

      {/* Add / Edit Room Modal */}
      <Dialog open={isRoomDialogOpen} onOpenChange={setIsRoomDialogOpen}>
        <DialogContent
          title={roomModalMode === "add" ? "Add Room Space" : "Edit Room"}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <form onSubmit={handleRoomSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Room Name / Code
              </Label>
              <Input
                required
                maxLength={32}
                placeholder="e.g. Room 801 or Lab 1004"
                value={roomForm.name}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, name: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Room Modality
              </Label>
              <select
                className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                value={roomForm.modalityId}
                onChange={(e) => {
                  const mod = modalities.find((m) => m.id === e.target.value);
                  const modName = mod?.name || "Lecture";
                  setRoomForm({
                    ...roomForm,
                    modalityId: e.target.value,
                    modalityLabel: modName,
                    type:
                      modName.toLowerCase() === "lecture"
                        ? "Classroom"
                        : modName,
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
                onClick={() => setIsRoomDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {roomModalMode === "add" ? "Save Space" : "Update Space"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Room Confirmation Modal */}
      <Dialog open={isDeleteRoomOpen} onOpenChange={setIsDeleteRoomOpen}>
        <DialogContent
          title="Delete Room"
          description={`Are you sure you want to delete ${roomToDelete?.name}? This action cannot be undone.`}
          className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A]"
        >
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
            <Button
              variant="outline"
              onClick={() => setIsDeleteRoomOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteRoomConfirm}
            >
              Delete Room
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
