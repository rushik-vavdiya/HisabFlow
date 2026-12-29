import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { Button } from "../../components/common/ui.jsx";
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
    <div className="grain flex min-h-screen flex-col items-center justify-center gap-10 p-6">
      <Logo />
      <div className="ruled relative w-full max-w-md animate-sheet rounded-3xl border border-stone-300 bg-surface p-10 text-center shadow-pop">
        <p className="eyebrow">You're invited</p>
        <h1 className="display mt-4 text-[48px] text-stone-900"><span className="split-line"><span>Join the <em>ledger.</em></span></span></h1>
        <p className="mx-auto mb-8 mt-3 max-w-xs text-[15px] text-stone-500">Someone has shared their workspace with you. Accept to start working in it.</p>
        <Button loading={busy} onClick={accept} className="h-11! px-7!">Accept invitation</Button>
        <div className="stamp absolute -right-5 -top-5 flex size-16 rotate-12 items-center justify-center rounded-full bg-coral font-mono text-[10px] uppercase tracking-wider text-white">Invite</div>
      </div>
    </div>
  );
};
