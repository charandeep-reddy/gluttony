"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldInput, FormError } from "@/components/admin/fields";
import { UsernamePicker } from "@/components/username-picker";
import {
  createGroup,
  deleteGroup,
  updateGroup,
  type InviteGroupSummary,
  type ProfileActionState,
} from "./actions";

const initial: ProfileActionState = {};

export function GroupsSection({
  groups,
  selfUsername,
}: {
  groups: InviteGroupSummary[];
  selfUsername: string;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletePending, startDelete] = useTransition();
  const [optimisticGroups, removeOptimistic] = useOptimistic(
    groups,
    (current, groupId: number) => current.filter((g) => g.id !== groupId),
  );

  const afterChange = () => {
    setCreating(false);
    setEditingId(null);
    router.refresh();
  };

  const onDelete = (groupId: number) => {
    startDelete(async () => {
      removeOptimistic(groupId);
      const fd = new FormData();
      fd.set("groupId", String(groupId));
      try {
        await deleteGroup(fd);
        router.refresh();
      } catch {
        // useOptimistic reverts when the transition ends and `groups` is unchanged
      }
    });
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Groups</h2>
          <p className="lede mt-2 max-w-md">
            Save crews so you can invite everyone to a room in one tap.
          </p>
        </div>
        {!creating && editingId === null && (
          <Button type="button" variant="outline" size="sm" onClick={() => setCreating(true)}>
            Add group
          </Button>
        )}
      </div>

      {creating && (
        <CreateGroupForm
          selfUsername={selfUsername}
          onDone={afterChange}
          onCancel={() => setCreating(false)}
        />
      )}

      {optimisticGroups.length === 0 && !creating ? (
        <p className="text-sm text-muted-foreground">No groups yet.</p>
      ) : (
        <ul className="space-y-3">
          {optimisticGroups.map((group) =>
            editingId === group.id ? (
              <li key={group.id}>
                <EditGroupForm
                  group={group}
                  selfUsername={selfUsername}
                  onDone={afterChange}
                  onCancel={() => setEditingId(null)}
                />
              </li>
            ) : (
              <li key={group.id} className="tile space-y-3 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-heading text-lg font-semibold">{group.name}</p>
                    <p className="meta mt-1">
                      {group.members.length}{" "}
                      {group.members.length === 1 ? "member" : "members"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        setCreating(false);
                        setEditingId(group.id);
                      }}
                      aria-label={`Edit ${group.name}`}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={deletePending}
                      onClick={() => onDelete(group.id)}
                      aria-label={`Delete ${group.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                {group.members.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {group.members.map((m) => (
                      <li key={m.username} className="chip font-mono">
                        @{m.username}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function CreateGroupForm({
  selfUsername,
  onDone,
  onCancel,
}: {
  selfUsername: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (prev: ProfileActionState, fd: FormData) => {
      const res = await createGroup(prev, fd);
      if (res.ok) onDone();
      return res;
    },
    initial,
  );

  return (
    <form action={action} className="tile flex flex-col gap-4 p-4 sm:p-5" aria-busy={pending}>
      <div className="flex items-center justify-between gap-2">
        <p className="meta">New group</p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onCancel}
          disabled={pending}
          aria-label="Cancel"
        >
          <X className="size-3.5" />
        </Button>
      </div>
      <fieldset
        disabled={pending}
        className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0 disabled:opacity-70"
      >
        <Field label="Name">
          <FieldInput name="name" required maxLength={40} placeholder="Friday crew" />
        </Field>
        <Field label="Members">
          <UsernamePicker
            name="members"
            mode="multi"
            exclude={[selfUsername]}
            placeholder="Search username…"
            disabled={pending}
          />
        </Field>
      </fieldset>
      <FormError message={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create group"}
      </Button>
    </form>
  );
}

function EditGroupForm({
  group,
  selfUsername,
  onDone,
  onCancel,
}: {
  group: InviteGroupSummary;
  selfUsername: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (prev: ProfileActionState, fd: FormData) => {
      const res = await updateGroup(prev, fd);
      if (res.ok) onDone();
      return res;
    },
    initial,
  );

  return (
    <form
      action={action}
      className="tile flex flex-col gap-4 p-4 sm:p-5 ring-2 ring-primary/40"
      aria-busy={pending}
    >
      <input type="hidden" name="groupId" value={group.id} />
      <div className="flex items-center justify-between gap-2">
        <p className="meta">Edit group</p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onCancel}
          disabled={pending}
          aria-label="Cancel"
        >
          <X className="size-3.5" />
        </Button>
      </div>
      <fieldset
        disabled={pending}
        className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0 disabled:opacity-70"
      >
        <Field label="Name">
          <FieldInput
            name="name"
            required
            maxLength={40}
            defaultValue={group.name}
          />
        </Field>
        <Field label="Members">
          <UsernamePicker
            name="members"
            mode="multi"
            exclude={[selfUsername]}
            defaultSelected={group.members.map((m) => m.username)}
            placeholder="Search username…"
            disabled={pending}
          />
        </Field>
      </fieldset>
      <FormError message={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save group"}
      </Button>
    </form>
  );
}
