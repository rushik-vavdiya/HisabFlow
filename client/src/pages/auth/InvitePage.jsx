import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { Button, Card } from "../../components/common/ui.jsx";
import { Logo } from "../../components/layout/AppLayout.jsx";
import { fetchWorkspaces, selectWorkspace, workspaceApi } from "../../features/workspace/workspaceSlice.js";
import { setWorkspaceId } from "../../services/api.js";
import { runAction } from "../../hooks/useApp.js";

export const InvitePage = () => {
  const { token } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    setBusy(true);
    const workspace = await runAction(() => workspaceApi.acceptInvite(token), "You joined the workspace");
    setBusy(false);
    if (!workspace) return;
    setWorkspaceId(workspace.id);
    await dispatch(fetchWorkspaces());
    dispatch(selectWorkspace(workspace.id));
    navigate("/dashboard");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-4">
      <Logo />
      <Card className="w-full max-w-md text-center">
        <h1 className="text-lg font-semibold">Workspace invitation</h1>
        <p className="my-3 text-sm text-stone-500">Accept to join this workspace.</p>
        <Button loading={busy} onClick={accept}>Accept invitation</Button>
      </Card>
    </div>
  );
};
