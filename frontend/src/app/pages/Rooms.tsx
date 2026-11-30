import React, { useState, Fragment } from "react";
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
  const selectedRoom =
    rooms.find((r) => r.id === selectedRoomId) || rooms[0] || null;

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
    type: "Classroom" as "Classroom" | "Laboratory",
    availability: {} as Record<string, boolean>,
  });

  // Delete Modal State
  const [isDeleteRoomOpen, setIsDeleteRoomOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);

  const openAddRoom = () => {
    setRoomModalMode("add");
    setRoomForm({
      id: "",
      name: "",
      type: "Classroom",
      availability: {},
    });
    setIsRoomDialogOpen(true);
  };

  const openEditRoom = (room: Room, e: React.MouseEvent) => {
    e.stopPropagation();
    setRoomModalMode("edit");
    setRoomForm(room);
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
      if (roomModalMode === "add") {
        addRoom({
          name: roomForm.name,
          type: roomForm.type,
          availability: roomForm.availability,
        });
      } else {
        updateRoom(roomForm.id, {
          name: roomForm.name,
          type: roomForm.type,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-[#1E2E4A]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isPerTermMode
                ? "Room Blocked Slots"
                : "Rooms & Spaces Inventory"}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] border border-blue-200 dark:border-blue-800/40">
              {isPerTermMode
                ? `Stage 2: ${termName}`
                : "Stage 1: Institutional Master Data"}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isPerTermMode
              ? `Manage maintenance blackouts and blocked room timeslots for active term ${termName}.`
              : "Institutional Level: Master room inventory listing classroom/laboratory capacity and modality settings."}
          </p>
        </div>
        {!isPerTermMode && (
          <Button
            onClick={openAddRoom}
            className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium text-sm gap-2"
          >
            <Plus size={16} /> Add Room
          </Button>
        )}
      </div>

      {isPerTermMode ? (
        /* STAGE 2: PER-TERM ROOM BLOCKED SLOTS GRID */
        <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
          {/* Rooms Selection List */}
          <div className="w-full md:w-1/3 flex flex-col overflow-y-auto pr-2 gap-3 space-y-1">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
              Spaces Inventory
            </div>
            {rooms.map((room) => {
              const isSelected = selectedRoom?.id === room.id;
              return (
                <div
                  key={room.id}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? "border-2 border-[#155DFC] bg-blue-50/60 dark:bg-[#0B1220] shadow-md"
                      : "border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#0B1220]/70"
                  }`}
                  onClick={() => setSelectedRoomId(room.id)}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2 rounded-lg ${
                          isSelected
                            ? "bg-blue-100 text-[#155DFC] dark:bg-blue-950/60 dark:text-[#38BDF8]"
                            : "bg-slate-100 text-slate-500 dark:bg-[#0B1220] dark:text-slate-400"
                        }`}
                      >
                        <MapPin size={18} />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                          {room.name}
                        </h3>
                        <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {room.type}
                        </span>
                      </div>
                    </div>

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
              );
            })}
          </div>

          {/* Room Blocked Grid */}
          <div className="w-full md:w-2/3 flex flex-col">
            {selectedRoom ? (
              <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-slate-900 dark:text-slate-100 text-lg">
                        {selectedRoom.name} Blocked Slots ({termName})
                      </CardTitle>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800/50">
                        Term Overrides
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Click timeslots to mark maintenance blackouts for{" "}
                      {selectedRoom.name} in term {termName}.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium text-[11px]">
                      <Check size={12} /> Available (Default)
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
                    <div className="p-2 font-bold text-slate-400">Timeslot</div>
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
                          const isBlocked = selectedRoom.availability[slotKey];
                          return (
                            <div
                              key={slotKey}
                              onClick={() => handleToggleSlot(day, slot.id)}
                              className={`h-10 rounded-xl border cursor-pointer transition-all flex items-center justify-center gap-1 text-[11px] font-medium ${
                                isBlocked
                                  ? "bg-rose-500/15 dark:bg-rose-950/70 border-rose-500/50 text-rose-700 dark:text-rose-400 font-bold shadow-sm"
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
                            </div>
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
              <div className="flex-1 border-2 border-dashed border-slate-200 dark:border-[#1E2E4A] bg-white/40 dark:bg-[#111A2E]/40 rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500">
                <DoorOpen
                  size={48}
                  className="opacity-30 mb-3 text-[#155DFC]"
                />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Select a Space
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
                  Select a room from the left inventory to manage its
                  maintenance blackouts.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* STAGE 1: MASTER ROOM INVENTORY VIEW */
        <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-200 dark:border-[#1E2E4A] p-6">
            <div>
              <CardTitle className="text-slate-900 dark:text-slate-100 text-lg">
                Master Facilities &amp; Room Inventory ({rooms.length} Spaces)
              </CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Institutional Level: Master listing of classrooms and
                specialized laboratory facilities.
              </p>
            </div>
            <Button
              onClick={openAddRoom}
              className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium text-xs gap-1.5"
            >
              <Plus size={15} /> Add Master Space
            </Button>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#0B1220] flex items-center justify-between hover:border-[#155DFC] dark:hover:border-[#38BDF8] transition-all"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] font-bold">
                      <MapPin size={22} />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                        {room.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-[#1E2E4A] text-slate-700 dark:text-slate-300">
                          {room.type}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Capacity: 45 Students
                        </span>
                      </div>
                    </div>
                  </div>

                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        onClick={(e) => e.stopPropagation()}
                        className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1E2E4A] focus:outline-none transition-colors"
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
                placeholder="e.g. Room 801 or Lab 1004"
                value={roomForm.name}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, name: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Space Type
              </Label>
              <select
                className="w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 focus:outline-none"
                value={roomForm.type}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, type: e.target.value as any })
                }
              >
                <option value="Classroom">Classroom</option>
                <option value="Laboratory">Laboratory</option>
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
