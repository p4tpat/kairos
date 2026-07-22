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
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const SLOTS = [
  { id: "1", label: "8:00 AM - 11:00 AM" },
  { id: "2", label: "1:00 PM - 4:00 PM" },
  { id: "3", label: "5:00 PM - 8:00 PM" },
];

export function Rooms() {
  const { rooms, addRoom, updateRoom, deleteRoom, toggleRoomAvailability } =
    useAppContext();
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(
    rooms[0] || null,
  );

  // Room Modal State
  const [isRoomDialogOpen, setIsRoomDialogOpen] = useState(false);
  const [roomModalMode, setRoomModalMode] = useState<"add" | "edit">("add");
  const [roomForm, setRoomForm] = useState({
    id: "",
    name: "",
    type: "Classroom" as "Classroom" | "Laboratory",
    availability: {} as Record<string, boolean>,
  });

  // Delete Room Confirmation Modal State
  const [isDeleteRoomOpen, setIsDeleteRoomOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);

  const openAddRoom = () => {
    setRoomModalMode("add");
    setRoomForm({ id: "", name: "", type: "Classroom", availability: {} });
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
        });
        if (selectedRoom?.id === roomForm.id) {
          setSelectedRoom({
            ...selectedRoom,
            name: roomForm.name,
            type: roomForm.type,
          });
        }
      }
      setIsRoomDialogOpen(false);
    }
  };

  const handleDeleteRoomConfirm = () => {
    if (roomToDelete) {
      deleteRoom(roomToDelete.id);
      if (selectedRoom?.id === roomToDelete.id) {
        setSelectedRoom(null);
      }
      setIsDeleteRoomOpen(false);
    }
  };

  const handleToggleSlot = (day: string, slotId: string) => {
    if (selectedRoom) {
      const slotKey = `${day}-${slotId}`;
      toggleRoomAvailability(selectedRoom.id, slotKey);
      setSelectedRoom((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          availability: {
            ...prev.availability,
            [slotKey]: !prev.availability[slotKey],
          },
        };
      });
    }
  };

  const handleFillDay = (day: string) => {
    if (!selectedRoom) return;

    const allSelected = SLOTS.every(
      (slot) => selectedRoom.availability[`${day}-${slot.id}`],
    );
    const newState = !allSelected;

    SLOTS.forEach((slot) => {
      const slotKey = `${day}-${slot.id}`;
      if (!!selectedRoom.availability[slotKey] !== newState) {
        toggleRoomAvailability(selectedRoom.id, slotKey);
      }
    });

    setSelectedRoom((prev) => {
      if (!prev) return null;
      const newAvail = { ...prev.availability };
      SLOTS.forEach((slot) => {
        newAvail[`${day}-${slot.id}`] = newState;
      });
      return { ...prev, availability: newAvail };
    });
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center pb-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Rooms &amp; Spaces
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage classroom/laboratory physical spaces and availability
            schedules.
          </p>
        </div>
        <Button
          onClick={openAddRoom}
          className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium text-sm gap-2"
        >
          <Plus size={16} /> Add Room
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
        {/* Rooms List */}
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
                onClick={() => setSelectedRoom(room)}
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

                  <div className="flex items-center gap-1">
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1E2E4A] focus:outline-none transition-colors"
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
          {rooms.length === 0 && (
            <div className="text-center py-8 text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#1E2E4A] rounded-xl bg-white dark:bg-[#111A2E]">
              No rooms added yet.
            </div>
          )}
        </div>

        {/* Room Availability Grid */}
        <div className="w-full md:w-2/3 flex flex-col">
          {selectedRoom ? (
            <Card className="flex-1 flex flex-col bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-xl rounded-2xl overflow-hidden">
              <CardHeader className="border-b border-slate-200 dark:border-[#1E2E4A] p-6">
                <CardTitle className="text-slate-900 dark:text-slate-100 text-lg">
                  {selectedRoom.name} Availability Grid
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Toggle available timeslots for {selectedRoom.name} (
                  {selectedRoom.type}).
                </p>
              </CardHeader>
              <CardContent className="flex-1 overflow-x-auto p-6">
                <div className="min-w-[600px] grid grid-cols-6 gap-2 text-xs">
                  <div className="p-2 font-bold text-slate-400">Timeslot</div>
                  {DAYS.map((day) => (
                    <div
                      key={day}
                      className="p-2 text-center font-bold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-[#1E2E4A]"
                    >
                      {day}
                    </div>
                  ))}

                  {SLOTS.map((slot) => (
                    <Fragment key={slot.id}>
                      <div className="p-2 flex items-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {slot.label}
                      </div>
                      {DAYS.map((day) => {
                        const slotKey = `${day}-${slot.id}`;
                        const isAvailable = selectedRoom.availability[slotKey];
                        return (
                          <div
                            key={slotKey}
                            onClick={() => handleToggleSlot(day, slot.id)}
                            className={`h-10 rounded-xl border cursor-pointer transition-all flex items-center justify-center ${
                              isAvailable
                                ? "bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-400 shadow-sm"
                                : "bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E2E4A] hover:bg-slate-100 dark:hover:bg-[#1E2E4A]/60"
                            }`}
                          >
                            {isAvailable && <Check size={16} />}
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}

                  <div className="p-2"></div>
                  {DAYS.map((day) => (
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
                        {SLOTS.every(
                          (slot) =>
                            selectedRoom.availability[`${day}-${slot.id}`],
                        )
                          ? "Clear"
                          : "Fill"}
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex-1 border-2 border-dashed border-slate-200 dark:border-[#1E2E4A] bg-white/40 dark:bg-[#111A2E]/40 rounded-2xl flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500">
              <DoorOpen size={48} className="opacity-30 mb-3 text-[#155DFC]" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Select a Space
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
                Select a room from the left inventory to manage its weekly
                availability grid.
              </p>
            </div>
          )}
        </div>
      </div>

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
