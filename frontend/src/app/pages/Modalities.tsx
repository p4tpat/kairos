import { useState } from "react";
import { Card, Button, Input, Label } from "../components/ui";
import { Layers, Plus, X, Trash2 } from "lucide-react";

export type Modality = {
  id: string;
  name: string;
  code: string;
  description: string;
};

export function Modalities() {
  const [modalities, setModalities] = useState<Modality[]>([
    {
      id: "mod-1",
      name: "Lecture / Traditional",
      code: "LEC",
      description:
        "Standard classroom lecture setup with fixed seating capacity.",
    },
    {
      id: "mod-2",
      name: "Laboratory / Hands-on",
      code: "LAB",
      description:
        "Specialized computer or hardware laboratory with high-spec workstations.",
    },
    {
      id: "mod-3",
      name: "Online Synchronous",
      code: "ONL",
      description: "Virtual classroom session via video conference platform.",
    },
    {
      id: "mod-4",
      name: "Hybrid / Blended",
      code: "HYB",
      description: "Alternating in-person and remote learning sessions.",
    },
  ]);

  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code) return;
    const newMod: Modality = {
      id: `mod-${Date.now()}`,
      name,
      code: code.toUpperCase(),
      description,
    };
    setModalities([...modalities, newMod]);
    setName("");
    setCode("");
    setDescription("");
    setShowModal(false);
  };

  const handleDelete = (id: string) => {
    setModalities(modalities.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Delivery Modalities
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Configure institutional teaching modalities and room capability
            matching requirements.
          </p>
        </div>
        <Button
          onClick={() => setShowModal(true)}
          className="bg-[#155DFC] hover:bg-blue-600 text-white font-medium gap-2 text-sm shadow-md"
        >
          <Plus size={16} />
          Add Modality
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {modalities.map((mod) => (
          <Card
            key={mod.id}
            className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] shadow-md rounded-2xl p-5"
          >
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-50 dark:bg-[#0B1220] border border-blue-100 dark:border-[#1E2E4A] text-[#155DFC] dark:text-[#38BDF8] rounded-xl">
                  <Layers size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                      {mod.name}
                    </h3>
                    <span className="px-2 py-0.5 text-xs font-extrabold bg-blue-100 dark:bg-blue-950/60 text-[#155DFC] dark:text-[#38BDF8] rounded-md">
                      {mod.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {mod.description}
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleDelete(mod.id)}
                className="text-slate-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#0B1220] transition-colors"
                title="Delete Modality"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </Card>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#1E2E4A] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-200 dark:border-[#1E2E4A]">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Add Delivery Modality
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Modality Name
                </Label>
                <Input
                  required
                  placeholder="e.g. Studio Workshop"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Modality Code
                </Label>
                <Input
                  required
                  placeholder="e.g. STU"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={5}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </Label>
                <Input
                  placeholder="Brief description of requirements"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#1E2E4A]">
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
          </div>
        </div>
      )}
    </div>
  );
}
