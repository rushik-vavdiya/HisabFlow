import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { UserPlus } from "lucide-react";

import { Avatar, Badge, Button, Card, PageHeader } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";

const ROLE_INFO = [
  ["owner", "Full control, billing and workspace settings"],
  ["manager", "Manages finances and invites team members"],
  ["accountant", "Manages accounts, loans, budgets and reports"],
  ["staff", "Records income, expenses and payments"],
];
import { DataTable } from "../../components/tables/DataTable.jsx";
import { Select } from "../../components/forms/Field.jsx";
import { fetchTeam, selectCurrentWorkspace, workspaceApi } from "../../features/workspace/workspaceSlice.js";
import { runAction, useCan, useDataChanged } from "../../hooks/useApp.js";
import { ROLES } from "../../utils/constants.js";
import { formatDate, label } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const FormModal = dialog(() => import("../../components/forms/FormFields.jsx"), "FormModal");

export const TeamPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { members, invitations } = useSelector((state) => state.workspace.team);
  const workspace = useSelector(selectCurrentWorkspace);
  const user = useSelector((state) => state.auth.user);
  const [inviting, setInviting] = useState(false);
  const roles = workspace.role === "owner" ? ROLES : ROLES.filter((r) => r.value !== "manager");

  const load = useCallback(() => dispatch(fetchTeam()), [dispatch]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);
  const act = async (action, message) => { if (await runAction(action, message)) dispatch(fetchTeam()); };
  const editable = (m) => can("team") && m.role !== "owner" && m.id !== user.id && (workspace.role === "owner" || m.role !== "manager");

  return (
    <>
      <PageHeader title="Team" subtitle="Manage who can access this workspace">
        {can("team") && <Button icon={UserPlus} onClick={() => setInviting(true)}>Invite member</Button>}
      </PageHeader>
      <div className="ledger-strip mb-6 sm:grid-cols-2 xl:grid-cols-4">
        {ROLE_INFO.map(([role, text]) => (
          <div key={role} className="px-4 py-3"><Badge status={role} /><p className="mt-1 text-xs text-stone-500">{text}</p></div>
        ))}
      </div>
      <Card title="Members" className="mb-6">
        <DataTable rows={members} columns={[
          { key: "name", header: "Member", render: (m) => <div className="flex items-center gap-3"><Avatar name={m.name} /><div><p className="font-medium text-stone-900">{m.name}</p><p className="text-xs text-stone-500">{m.email}</p></div></div> },
          { key: "role", header: "Role", render: (m) => editable(m)
            ? <Select aria-label={`Role for ${m.name}`} className="w-40" options={roles} value={m.role} onChange={(e) => act(() => workspaceApi.updateMember(m.id, e.target.value), "Role updated")} />
            : <Badge status={m.role}>{label(m.role)}</Badge> },
          { key: "joinedAt", header: "Joined", render: (m) => formatDate(m.joinedAt) },
          { key: "remove", header: "", align: "right", render: (m) => editable(m) && <Button size="sm" variant="ghost" onClick={async () => (await confirmAction(`Remove ${m.name}?`)) && act(() => workspaceApi.removeMember(m.id), "Member removed")}>Remove</Button> },
        ]} />
      </Card>
      {can("team") && (
        <Card title="Pending invitations">
          <DataTable rows={invitations} empty="No pending invitations" columns={[
            { key: "email", header: "Email" },
            { key: "role", header: "Role", render: (i) => label(i.role) },
            { key: "expiresAt", header: "Expires", render: (i) => formatDate(i.expiresAt) },
            { key: "cancel", header: "", align: "right", render: (i) => <Button size="sm" variant="ghost" onClick={() => act(() => workspaceApi.cancelInvite(i.id), "Invitation cancelled")}>Cancel</Button> },
          ]} />
        </Card>
      )}
      <FormModal open={inviting} title="Invite member" onClose={() => setInviting(false)} success="Invitation sent" submitLabel="Send invite"
        fields={[{ name: "email", label: "Email", type: "email" }, { name: "role", label: "Role", type: "select", options: roles, default: "staff" }]}
        onSubmit={async (body) => { await workspaceApi.invite(body); dispatch(fetchTeam()); }} />
    </>
  );
};
