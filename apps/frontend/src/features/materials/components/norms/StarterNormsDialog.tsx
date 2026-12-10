'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@sitepilot/ui';
import { useMaterials } from '@/hooks/api/use-materials';
import { useSaveConsumptionNorm } from '@/hooks/api/use-reconciliation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ConsumptionNormInput } from '@/features/billing/reconciliation-types';
import { STARTER_NORMS, STARTER_ROLES, type StarterMaterialRole, type StarterNorm } from '../../norms/starter-norms';
import { convertQuantity } from '../../norms/units';

const NONE = 'none';

interface StarterNormsDialogProps {
  open: boolean;
  /** Names already in the library; those norms are skipped. */
  existingNames: string[];
  onOpenChange: (open: boolean) => void;
}

interface MaterialOption { id: string; name: string; unit: string }

/** Turns a starter norm into one for this organization's materials, converting units where it can. */
function toInput(norm: StarterNorm, chosen: Record<StarterMaterialRole, string>, materials: MaterialOption[]): ConsumptionNormInput | null {
  const components = norm.components.flatMap((component) => {
    const material = materials.find((option) => option.id === chosen[component.role]);
    const quantity = material ? convertQuantity(component.quantity, component.unit, material.unit) : null;
    return material && quantity ? [{ materialId: material.id, quantityPerUnit: quantity, wastagePercent: component.wastagePercent }] : [];
  });
  return components.length > 0 ? { name: norm.name, workUnit: norm.workUnit, notes: norm.notes, components } : null;
}

export function StarterNormsDialog({ open, existingNames, onOpenChange }: StarterNormsDialogProps): React.ReactElement {
  const save = useSaveConsumptionNorm();
  const { data } = useMaterials({ limit: 100, sort: 'name', order: 'asc' });
  const materials = useMemo<MaterialOption[]>(() => data?.items ?? [], [data]);
  const available = STARTER_NORMS.filter((norm) => !existingNames.some((name) => name.toLowerCase() === norm.name.toLowerCase()));
  const [selected, setSelected] = useState<string[]>([]);
  const [chosen, setChosen] = useState<Record<StarterMaterialRole, string>>({ cement: NONE, sand: NONE, aggregate: NONE, steel: NONE, bricks: NONE });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelected(available.map((norm) => norm.name));
    setChosen(Object.fromEntries(STARTER_ROLES.map(({ role, match }) => [role, materials.find((material) => match.test(material.name))?.id ?? NONE])) as Record<StarterMaterialRole, string>);
    // Only on opening: later material loads shouldn't reset the user's choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, materials.length]);

  const roles = STARTER_ROLES.filter(({ role }) => available.some((norm) => selected.includes(norm.name) && norm.components.some((component) => component.role === role)));
  const unconvertible = roles.filter(({ role }) => {
    const material = materials.find((option) => option.id === chosen[role]);
    const sample = STARTER_NORMS.flatMap((norm) => norm.components).find((component) => component.role === role);
    return material && sample && convertQuantity(1, sample.unit, material.unit) === null;
  });

  async function addNorms(): Promise<void> {
    const inputs = available.filter((norm) => selected.includes(norm.name)).flatMap((norm) => {
      const input = toInput(norm, chosen, materials);
      return input ? [input] : [];
    });
    if (inputs.length === 0) {
      toast.error('Match at least one material so the norms have something to count.');
      return;
    }
    setSaving(true);
    try {
      for (const input of inputs) await save.mutateAsync({ input });
      toast.success(`Added ${inputs.length} ${inputs.length === 1 ? 'norm' : 'norms'}. Check the figures against your mix designs.`);
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't add the norms. Try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add norms from the starter library</DialogTitle>
          <DialogDescription>Typical figures for nominal mixes, masonry and plaster. Edit them afterwards to match your contracts.</DialogDescription>
        </DialogHeader>
        {available.length === 0 ? (
          <p className="text-sm text-muted-foreground">Every starter norm is already in your library.</p>
        ) : (
          <div className="space-y-5">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Norms</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {available.map((norm) => (
                  <label key={norm.name} className="flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 transition-colors hover:bg-muted/40">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-primary"
                      checked={selected.includes(norm.name)}
                      onChange={(event) => {
                        const { checked } = event.target;
                        setSelected((current) => (checked ? [...current, norm.name] : current.filter((name) => name !== norm.name)));
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{norm.name}</span>
                      <span className="block text-xs text-muted-foreground">per {norm.workUnit} · {norm.components.map((component) => `${component.quantity} ${component.unit} ${component.role}`).join(', ')}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {roles.length > 0 && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Your materials</legend>
                <p className="text-xs text-muted-foreground">Quantities are converted to each material&apos;s stock unit. Leave one out to skip it.</p>
                {roles.map(({ role, label }) => (
                  <div key={role} className="grid grid-cols-[120px_1fr] items-center gap-3 sm:grid-cols-[180px_1fr]">
                    <span className="text-sm">{label}</span>
                    <Select value={chosen[role]} onValueChange={(value) => setChosen((current) => ({ ...current, [role]: value }))}>
                      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Leave out</SelectItem>
                        {materials.map((material) => <SelectItem key={material.id} value={material.id}>{material.name} ({material.unit})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
                {unconvertible.length > 0 && (
                  <p role="alert" className="text-xs text-destructive">
                    {unconvertible.map(({ label }) => label).join(', ')}: the stock unit can&apos;t be converted, so it will be left out. Add it by editing the norm.
                  </p>
                )}
              </fieldset>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { void addNorms(); }} disabled={saving || selected.length === 0 || available.length === 0}>
            {saving ? 'Adding…' : `Add ${selected.length} ${selected.length === 1 ? 'norm' : 'norms'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
