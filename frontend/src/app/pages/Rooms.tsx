import { useState, Fragment } from "react";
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
  ChevronRight,
  Check,
  MoreVertical,
  Edit2,
  Trash2,
  AlertTriangle,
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

export function RoomsList() {
  const { rooms, addRoom, updateRoom, deleteRoom, toggleRoomAvailability } =
    useAppContext();
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);

  const [isRoomDialogOpen, setIsRoomDialogOpen] = useState(false);
  const [roomModalMode, setRoomModalMode] = useState<"add" | "edit">("add");
  const [roomForm, setRoomForm] = useState<{
    id: string;
    name: string;
    type: "Classroom" | "Laboratory";
  }>({
    id: "",
    name: "",
    type: "Classroom",
  });

  const [isDeleteRoomOpen, setIsDeleteRoomOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);

  const openAddRoom = () => {
    setRoomModalMode("add");
    setRoomForm({ id: "", name: "", type: "Classroom" });
    setIsRoomDialogOpen(true);
  };

  const openEditRoom = (room: Room, e: React.MouseEvent) => {
    e.stopPropagation();
    setRoomModalMode("edit");
    setRoomForm({ id: room.id, name: room.name, type: room.type });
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
        addRoom({ name: roomForm.name, type: roomForm.type, availability: {} });
      } else {
        updateRoom(roomForm.id, { name: roomForm.name, type: roomForm.type });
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
      setSelectedRoom((prev) =>
        prev
          ? {
              ...prev,
              availability: {
                ...prev.availability,
                [slotKey]: !prev.availability[slotKey],
              },
            }
          : null,
      );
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rooms</h1>
        </div>
        <Button onClick={openAddRoom}>
          <Plus size={16} className="mr-2" /> Add Room
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
        <div className="w-full md:w-1/3 flex flex-col overflow-y-auto pr-2 gap-3 space-y-1">
          {rooms.map((room) => (
            <div
              key={room.id}
              className={`p-4 rounded-lg border cursor-pointer transition-colors ${selectedRoom?.id === room.id ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-sm" : "border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700"}`}
              onClick={() => setSelectedRoom(room)}
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2 rounded-md ${selectedRoom?.id === room.id ? "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400" : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800"}`}
                  >
                    <MapPin size={18} />
                  </div>
                  <div>
                    <h3 className="font-semibold">{room.name}</h3>
                    <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded text-xs font-medium bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300">
                      {room.type}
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
                          onClick={(e) => openEditRoom(room, e as any)}
                        >
                          <Edit2 size={14} className="mr-2 text-neutral-500" />{" "}
                          Rename / Edit
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                          className="flex items-center px-2 py-1.5 text-sm outline-none cursor-pointer rounded-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                          onClick={(e) => openDeleteRoom(room, e as any)}
                        >
                          <Trash2 size={14} className="mr-2" /> Delete Room
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>

                  <ChevronRight
                    className={`text-neutral-400 ${selectedRoom?.id === room.id ? "text-blue-500" : ""}`}
                    size={20}
                  />
                </div>
              </div>
            </div>
          ))}
          {rooms.length === 0 && (
            <div className="text-center py-8 text-neutral-500 border rounded-lg border-dashed">
              No rooms added yet.
            </div>
          )}
        </div>

        <div className="w-full md:w-2/3 flex flex-col">
          {selectedRoom ? (
            <Card className="flex-1 flex flex-col shadow-none border-neutral-200 dark:border-neutral-800">
              <CardHeader className="border-b border-neutral-200 dark:border-neutral-800 pb-4">
                <CardTitle>{selectedRoom.name} Availability</CardTitle>
                <p className="text-sm text-neutral-500 mt-1">
                  Click cells to toggle availability for this room.
                </p>
              </CardHeader>
              <CardContent className="flex-1 overflow-x-auto p-0">
                <div className="min-w-[600px] p-4 md:p-6">
                  <div className="grid grid-cols-7 gap-1 text-sm font-medium">
                    <div className="p-3"></div>
                    {DAYS.map((day) => (
                      <div
                        key={day}
                        className="p-3 text-center border-b-2 border-neutral-200 dark:border-neutral-800"
                      >
                        {day}
                      </div>
                    ))}

                    {SLOTS.map((slot) => (
                      <Fragment key={slot.id}>
                        <div className="p-3 flex items-center justify-end text-right text-xs text-neutral-500">
                          {slot.label}
                        </div>
                        {DAYS.map((day) => {
                          const slotKey = `${day}-${slot.id}`;
                          const isAvailable =
                            selectedRoom.availability[slotKey];
                          return (
                            <div
                              key={slotKey}
                              onClick={() => handleToggleSlot(day, slot.id)}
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
                    <div className="p-3"></div>
                    {DAYS.map((day) => (
                      <div
                        key={`fill-${day}`}
                        className="p-2 text-center border-t border-neutral-200 dark:border-neutral-800"
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full text-xs h-7 px-1"
                          onClick={() => handleFillDay(day)}
                        >
                          {SLOTS.every(
                            (slot) =>
                              selectedRoom.availability[`${day}-${slot.id}`],
                          )
                            ? "Clear Day"
                            : "Fill Day"}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="flex-1 border rounded-xl border-dashed border-neutral-300 dark:border-neutral-700 flex flex-col items-center justify-center text-neutral-500">
              <MapPin size={48} className="opacity-20 mb-4" />
              <p>Select a room to manage its schedule</p>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <Dialog open={isRoomDialogOpen} onOpenChange={setIsRoomDialogOpen}>
        <DialogContent
          title={roomModalMode === "add" ? "Add New Room" : "Edit Room"}
          className="max-w-md"
        >
          <form onSubmit={handleRoomSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="roomName">Room Name/Number</Label>
              <Input
                id="roomName"
                placeholder="e.g., Room 801, 10th Floor Lab"
                value={roomForm.name}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, name: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="roomType">Room Type</Label>
              <select
                id="roomType"
                className="flex h-10 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-950"
                value={roomForm.type}
                onChange={(e) =>
                  setRoomForm({
                    ...roomForm,
                    type: e.target.value as "Classroom" | "Laboratory",
                  })
                }
              >
                <option value="Classroom">Classroom</option>
                <option value="Laboratory">Laboratory</option>
              </select>
            </div>
            <Button type="submit" className="w-full mt-2">
              {roomModalMode === "add" ? "Create Room" : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteRoomOpen} onOpenChange={setIsDeleteRoomOpen}>
        <DialogContent title="Delete Room" className="max-w-md">
          <div className="flex items-center gap-4 text-amber-600 bg-amber-50 dark:bg-amber-900/20 p-4 rounded-md border border-amber-200 dark:border-amber-800/50">
            <AlertTriangle size={24} className="shrink-0" />
            <p className="text-sm font-medium">
              Are you sure you want to remove{" "}
              <strong>{roomToDelete?.name}</strong>? This action cannot be
              undone.
            </p>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button
              variant="secondary"
              onClick={() => setIsDeleteRoomOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteRoomConfirm}
            >
              Yes, Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
