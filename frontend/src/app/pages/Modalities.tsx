import { useState } from "react";
import {
  Card,
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
} from "../components/ui";
import {
  PageHeader,
  EmptyState,
  ConfirmDialog,
} from "../components/PagePatterns";
import { Layers, Plus, Trash2 } from "lucide-react";
import { useAppContext, Modality } from "../context/AppContext";

export function Modalities() {
  const { modalities, addModality, deleteModality } = useAppContext();

  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Modality | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code) return;
    addModality({
      name,
      code: code.toUpperCase(),
      description,
    });
    setName("");
    setCode("");
    setDescription("");
    setShowModal(false);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await deleteModality(pendingDelete.id).catch(() => {});
    setPendingDelete(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delivery Modalities"
        stageLabel="Stage 1: Institutional Master Data"
        description="Configure teaching delivery types and room capability matching rules for the solver."
        actions={
          <Button
            onClick={() => setShowModal(true)}
            className="gap-2 text-sm shadow-sm"
          >
            <Plus size={16} />
            Add Modality
          </Button>
        }
      />

      {modalities.length === 0 ? (
        <EmptyState
          icon={<Layers size={20} />}
          title="No Modalities Configured"
          description="Add delivery modalities such as Lecture, Laboratory, or Physical Education to enforce room-to-subject compatibility."
          action={
            <Button size="sm" onClick={() => setShowModal(true)}>
              <Plus size={14} className="mr-1.5" />
              Add First Modality
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modalities.map((mod) => (
            <Card key={mod.id} className="rounded-2xl p-5 shadow-sm">
              <div className="flex justify-between items-start gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="p-2.5 bg-blue-50 dark:bg-[#0B1220] border border-blue-100 dark:border-[#1E2E4A] text-[#155DFC] dark:text-[#38BDF8] rounded-xl shrink-0">
                    <Layers size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3
                        className="font-bold text-base text-slate-900 dark:text-slate-100 truncate min-w-0 flex-1"
                        title={mod.name}
                      >
                        {mod.name}
                      </h3>
                      <span className="shrink-0 whitespace-nowrap px-2 py-0.5 text-xs font-extrabold bg-blue-50 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] rounded-md border border-blue-200/70 dark:border-blue-800/40">
                        {mod.code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 text-pretty">
                      {mod.description || "No description provided."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingDelete(mod)}
                  className="cursor-pointer text-slate-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#0B1220] transition-colors shrink-0"
                  title="Delete Modality"
                  aria-label={`Delete ${mod.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent
          title="Add Delivery Modality"
          description="Define a modality rule matched between rooms and subjects."
          className="max-w-md"
        >
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Modality Name</Label>
              <Input
                required
                placeholder="e.g. Studio Workshop"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Modality Code</Label>
              <Input
                required
                placeholder="e.g. STU"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={5}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Description</Label>
              <Input
                placeholder="Brief description of requirements"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2E4A]">
              <Button
                variant="outline"
                type="button"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Modality</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={`Delete Modality "${pendingDelete?.name || ""}"?`}
        description="Modalities currently assigned to rooms or subjects cannot be deleted until reassigned."
        confirmLabel="Delete Modality"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
