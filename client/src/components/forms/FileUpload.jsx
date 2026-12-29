import { useState } from "react";
import { Paperclip } from "lucide-react";

import toast from "react-hot-toast";
import { transactionApi } from "../../features/transactions/transactionSlice.js";
import { getErrorMessage } from "../../services/api.js";

// Uploads a receipt or document and reports its id
export const FileUpload = ({ label = "Attachment", onUploaded, className = "" }) => {
  const [status, setStatus] = useState("");

  const handleChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setStatus("Uploading…");
    try {
      const uploaded = await transactionApi.upload(file);
      onUploaded(uploaded.id);
      setStatus(uploaded.originalName);
    } catch (error) {
      setStatus("");
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className={className}>
      <span className="mb-1.5 block text-[13px] font-medium text-stone-700">{label}</span>
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 px-4 py-4 text-sm text-stone-600 transition-all hover:border-brand-400 hover:bg-stone-100">
        <Paperclip className="size-4" />
        <span className="truncate">{status || "Choose an image or PDF (max 5 MB)"}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={handleChange} />
      </label>
    </div>
  );
};

export const AttachmentLink = ({ file }) =>
  file?.fileName ? (
    <button type="button" className="link inline-flex items-center gap-1 text-sm"
      onClick={() => transactionApi.downloadAttachment(file).catch((error) => toast.error(getErrorMessage(error)))}>
      <Paperclip className="size-3.5" /> {file.originalName}
    </button>
  ) : null;
